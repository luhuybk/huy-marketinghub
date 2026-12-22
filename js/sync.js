/* ============================================================
   sync.js — đồng bộ với máy chủ của bạn (thư mục api/)

   Mô hình: mỗi bản ghi là một dòng, trộn theo updatedAt, ai mới hơn
   thì thắng. Máy chủ giữ bản chính; localStorage chỉ là bản chép để
   app mở được ngay cả khi mạng chập chờn.
   ============================================================ */
"use strict";

const Sync = (() => {
  let timer = null, pushTimer = null;
  let state = 'off';           // off | idle | syncing | error
  let lastError = '';
  const listeners = [];

  const on = () => !!(window.Server && Server.authed());

  function setState(s, err){
    state = s; lastError = err || '';
    listeners.forEach(f => { try { f(state, lastError); } catch(e){} });
  }
  function onChange(f){ listeners.push(f); }
  function status(){ return {state, lastError, on:on()}; }

  /* ---- gom bản ghi local thành dòng ---- */
  /* Bản ghi vừa kéo từ máy chủ về mà chưa ai sửa trên máy này thì khỏi đẩy ngược
     lên (rec → updatedAt lúc kéo về). Không có cái này thì sau mỗi lượt số quảng
     cáo tự động, máy nào cũng gửi lại y nguyên hàng trăm dòng, và gói gửi vội lúc
     đóng tab (sendBeacon, trần 64KB) bị đống đó chiếm chỗ. */
  const tuXa = new WeakMap();
  function localRows(sinceISO){
    const rows = [];
    COLLECTIONS.forEach(kind => {
      db[kind].forEach(rec => {
        if (sinceISO && (rec.updatedAt <= sinceISO || tuXa.get(rec) === rec.updatedAt)) return;
        rows.push({kind, item_id:rec.id, data:rec, updated_at:rec.updatedAt, deleted:!!rec.deleted});
      });
    });
    return rows;
  }
  /* ---- đổi tên bộ dữ liệu giữa các phiên bản ----
     Máy chủ giữ bản ghi theo tên bộ lúc nó được đẩy lên. Đổi tên bộ ở phía
     app mà không dịch ở đây thì mọi bản ghi cũ sẽ bị lặng lẽ vứt đi — mất
     dữ liệu mà không báo một tiếng nào. */
  const KIND_ALIAS = {adweeks: 'adperiods'};
  const UPGRADE = {
    /* tuần khoá cứng → khoảng ngày bất kỳ */
    adweeks(d){
      const from = mondayOf(d.week || today());
      return Object.assign({}, d, {from, to: addDays(from, 6), actionId:'', label:''});
    }
  };

  /* ---- nhận một trang từ xa vào kho local ----
     Tra vị trí bằng bảng dựng một lần cho cả trang, không dò từng dòng: kho số
     quảng cáo hàng nghìn dòng mà dò tuần tự thì một lượt kéo dài đứng máy vài giây.
     Dòng ĐÃ XOÁ của hai bộ số quảng cáo (GOI_KINDS) thì bỏ hẳn khỏi máy thay vì giữ
     lại dấu xoá — số cũ hơn 45 ngày bị dọn mỗi sáng, giữ dấu là kho phình mãi. Máy
     chủ vẫn giữ đủ dấu xoá. */
  function absorbAll(rows){
    const vt = {}, bo = {};
    let n = 0;
    rows.forEach(row => {
      const kind = KIND_ALIAS[row.kind] || row.kind;
      if (!COLLECTIONS.includes(kind)) return;
      const data = UPGRADE[row.kind] ? UPGRADE[row.kind](row.data || {}) : row.data;
      const arr = db[kind];
      const tra = vt[kind] || (vt[kind] = new Map(arr.map((x, i) => [x.id, i])));
      const i = tra.has(row.item_id) ? tra.get(row.item_id) : -1;
      const remote = Object.assign({}, data, {
        id: row.item_id, updatedAt: row.updated_at, deleted: !!row.deleted
      });
      const rac = remote.deleted && GOI_KINDS.includes(kind);
      if (i < 0){
        if (rac) return;
        tra.set(remote.id, arr.length); arr.push(remote);
      } else if ((arr[i].updatedAt || '') < remote.updatedAt){
        arr[i] = remote;
        if (rac) (bo[kind] = bo[kind] || new Set()).add(remote);
      } else return;
      /* đổi tên bộ (KIND_ALIAS) thì vẫn phải đẩy lại, để máy chủ có bản mang tên mới */
      if (row.kind === kind) tuXa.set(remote, remote.updatedAt);
      n++;
    });
    Object.keys(bo).forEach(k => { db[k] = db[k].filter(x => !bo[k].has(x)); });
    return n;
  }
  /* Dòng số quảng cáo xoá NGAY TRÊN MÁY NÀY (dọn số cũ lúc nạp file tay): đẩy lên
     xong rồi thì cũng bỏ hẳn. */
  function boRac(){
    const m = db.meta.srvPush || '';
    if (!m) return;
    GOI_KINDS.forEach(k => {
      if (db[k].some(x => x.deleted && (x.updatedAt || '') <= m))
        db[k] = db[k].filter(x => !(x.deleted && (x.updatedAt || '') <= m));
    });
  }

  /* Mốc đẩy không được vượt quá giờ của CHÍNH máy này lúc bắt đầu đẩy.
     Trong đống vừa đẩy có cả bản ghi kéo từ nơi khác về, mang giờ của nơi đó
     — máy khác hay máy chủ (số quảng cáo tự động) chạy nhanh hơn vài giây là
     mốc nhảy lên trước giờ của máy này, và việc mình sửa ngay sau đó mang giờ
     "cũ hơn mốc", không bao giờ được đẩy lên. Chặn trần ở giờ bắt đầu thì
     cùng lắm đẩy thừa vài bản mà máy chủ bỏ qua. (Cùng cách với Life Hub.) */
  const capAt = (rows, since, started) => {
    const max = rows.reduce((m,r) => r.updated_at > m ? r.updated_at : m, since);
    return max > started ? started : max;
  };
  async function doPush(){
    /* Lần đầu chạy bản có capAt: đẩy lại toàn bộ một lần. Máy chủ bỏ qua bản
       nào không mới hơn bản nó giữ, nên chỉ những bản sửa từng bị kẹt lại trên
       máy này mới thật sự được ghi. Máy chủ báo vừa được khôi phục (pull
       trả reset) cũng đặt lại cờ này để đẩy bù những gì máy chủ vừa mất. */
    const since = db.meta.srvHealed ? (db.meta.srvPush || '') : '';
    const started = now();
    const rows = localRows(since);
    if (rows.length){
      /* chia lô để không vượt giới hạn kích thước yêu cầu */
      let blocked = [];
      for (let i = 0; i < rows.length; i += 400){
        const r = await Server.push(rows.slice(i, i + 400));
        if (r && Array.isArray(r.blocked) && r.blocked.length) blocked = blocked.concat(r.blocked);
      }
      db.meta.srvPush = capAt(rows, since, started);
      if (blocked.length) undoBlocked(blocked);
    }
    db.meta.srvHealed = true;
    return rows.length;
  }

  /* Máy chủ từ chối vài lệnh xoá (tài khoản nhân viên). Bản ghi vẫn còn ở
     máy chủ, nên bản đã đánh dấu xoá trên máy này là SAI — phải bỏ nó đi và
     kéo lại bản thật. Không làm bước này thì mốc srvPush đã trôi qua rồi,
     lệnh xoá không đẩy lại nữa, mà bản ghi thì mất hẳn trên máy này. */
  function undoBlocked(blocked){
    let n = 0;
    blocked.forEach(({kind, item_id}) => {
      const arr = db[kind];
      if (!arr) return;
      const i = arr.findIndex(x => x.id === item_id);
      if (i >= 0){ arr.splice(i, 1); n++; }
    });
    if (!n) return;
    db.meta.srvPull = ''; db.meta.srvSeq = 0;      // kéo lại từ đầu để lấy về bản thật
    persist();
    if (window.toast) toast('Tài khoản nhân viên không xoá được — đã lấy lại ' + n + ' bản ghi.');
  }
  /* Kéo theo số thứ tự máy chủ cấp cho mỗi lần ghi (xem itemsSeq trong
     api/lib.php), không theo updated_at. Theo mốc giờ thì: bản sửa lúc mất
     sóng đẩy lên muộn mang giờ cũ hơn mốc và bị lọt mất; hơn 500 dòng trùng
     một mốc giờ là đứng yên mãi; nhân viên gặp 500 dòng không có quyền xem
     liền nhau thì không có mốc mới để đi tiếp. Lần đầu (chưa có số) kéo lại
     từ đầu — cũng là lúc nhặt lại những bản đã lọt theo cách cũ. */
  async function doPull(){
    let after = typeof db.meta.srvSeq === 'number' ? db.meta.srvSeq : 0;
    let changed = 0, guard = 0;
    /* Kéo từ đầu: bộ nào trên máy đang trống thì khỏi nhận những dòng đã xoá của nó */
    const trong = after ? [] : COLLECTIONS.filter(k => !db[k].length);
    /* Máy vừa đăng nhập, chưa có gì ngoài bộ mặc định: kéo xong thì mọi thứ trên máy
       đều từ máy chủ mà ra → đặt luôn mốc đẩy, đừng gửi ngược cả kho lên lại. Lùi một
       mili giây để bản sửa đầu tiên không trùng đúng mốc. */
    const moiTinh = !after && COLLECTIONS.every(k => db[k].every(r => (r.updatedAt || '') <= MOC_MAC_DINH));
    const batDau = new Date(Date.now() - 1).toISOString();
    while (guard++ < 400){
      const d = await Server.pull(db.meta.srvPull || '', after, trong);
      if (typeof d.cursor !== 'number') return doPullOld();      /* máy chủ còn bản cũ */
      Server.notePerms(d);
      /* 🚨 bot QC hỏng → popup che mọi trang (botAlertPop trong app.js). Máy chủ cũ không gửi khoá này thì thôi. */
      if ('botAlert' in d && typeof window.botAlertPop === 'function') window.botAlertPop(d.botAlert);
      if (typeof window.banMoi === 'function') window.banMoi(d.ban);
      if (Server.takeWhoChanged()) return 'reset';
      /* máy chủ vừa dựng lại / khôi phục từ sao lưu: lượt sau đẩy lại toàn bộ */
      if (d.reset) db.meta.srvHealed = false;
      changed += absorbAll(d.rows);
      /* Con trỏ đi theo dòng máy chủ ĐÃ ĐỌC, kể cả dòng bị lọc vì quyền,
         nên một trang rỗng vẫn tiến. Không tiến được nữa thì dừng, đừng gọi
         lại mãi một chỗ. */
      const tien = d.cursor > after || d.reset;
      after = d.cursor;
      if (!d.more || !tien) break;
    }
    if (moiTinh && !db.meta.srvPush) db.meta.srvPush = batDau;
    db.meta.srvSeq = after;
    db.meta.lastPull = now();
    return changed;
  }
  /* Đường cũ theo mốc giờ — chỉ dùng khi api/ trên máy chủ còn là bản cũ */
  async function doPullOld(){
    let cursor = db.meta.srvPull || '';
    let changed = 0, guard = 0;
    while (guard++ < 200){
      const d = await Server.pull(cursor);
      /* Câu trả lời mang theo quyền hiện tại. Quyền vừa bị gỡ thì bỏ dở lượt
         này, dọn sạch bản sao dưới máy rồi kéo lại từ đầu — phần dữ liệu cũ
         nằm trong máy sẽ không tự biến mất chỉ vì máy chủ thôi gửi nó. */
      Server.notePerms(d);
      if (Server.takeWhoChanged()) return 'reset';
      changed += absorbAll(d.rows);
      if (d.rows.length){
        const max = d.rows.reduce((m,r) => r.updated_at > m ? r.updated_at : m, cursor);
        if (max === cursor && !d.more) break;      // không tiến thêm được nữa
        cursor = max;
      }
      if (!d.more) break;
    }
    db.meta.srvPull = cursor;
    db.meta.lastPull = now();
    return changed;
  }

  /* ---- danh sách việc cần nhắc ----
     Máy chủ cần bản mới nhất để cron sáng mai còn gửi được khi app đang
     đóng. Gửi lại mỗi lần đồng bộ thì phí, nên chỉ gửi khi nội dung khác
     lần trước. */
  let lastTasks = null;
  async function pushReminders(){
    /* CHỈ tài khoản thấy đủ dữ liệu mới được đẩy danh sách này.

       Danh sách trên máy chủ là MỘT bản duy nhất, ai đẩy sau thì đè lên. Hồi
       chỉ có một mật khẩu nhân viên và họ thấy mọi thứ thì đè cũng không sao
       — hai bên soạn ra cùng một danh sách. Từ khi mỗi người một bộ quyền
       thì khác hẳn: bạn đăng bài TikTok mở app một cái là danh sách trên máy
       chủ chỉ còn mấy việc reup của riêng họ, và sáng mai Telegram thôi nhắc
       toàn bộ booking. Chặn ở đây, và chặn lại lần nữa ở máy chủ. */
    if (window.Server && Server.state() !== 'none' && !Server.isOwner()) return;
    let list;
    try { list = reminderTasks(); } catch(e){ return; }
    let dir = [];
    try { dir = productDirectory(); } catch(e){}
    const json = JSON.stringify([list, dir]);
    if (json === lastTasks) return;
    await Server.remind(list, dir);
    lastTasks = json;
  }

  /* Đang đồng bộ dở mà có người sửa tiếp: lượt này đã gom dữ liệu xong nên không
     mang bản sửa đó theo. Ghi nhớ để chạy thêm một lượt ngay sau khi xong, thay vì
     để nó nằm chờ tới nhịp 45 giây kế tiếp. */
  let lamLai = false;
  async function run(silent){
    if (!on()) return;
    if (state === 'syncing'){ if (dirty) lamLai = true; return; }
    setState('syncing');
    /* Hạ cờ TRƯỚC khi gom dữ liệu: bản sửa chen vào lúc đang gửi sẽ tự dựng cờ lại.
       Hạ sau khi gửi xong thì cờ của nó bị xoá mất, đóng tab ngay lúc đó là flush()
       tưởng không còn gì để gửi. */
    dirty = false;
    try {
      try { await doPush(); } catch(e){ dirty = true; throw e; }
      boRac();
      let changed = await doPull();
      /* Quyền đổi giữa chừng: xoá hết rồi kéo lại đúng một lần nữa. Chỉ một
         lần — nếu lượt thứ hai lại báo đổi nữa thì có gì đó sai, và lặp vô
         hạn ở đây sẽ nghiền máy chủ. */
      if (changed === 'reset'){
        wipeLocal();
        changed = await doPull();
        if (changed === 'reset') changed = 0;
        if (window.toast) toast('Quyền của bạn vừa được cập nhật — đã tải lại dữ liệu');
        ensure(); persist();
        setState('idle');
        if (window.render) render();
        return;
      }
      if (changed) ensure();
      /* Dữ liệu mới kéo về có thể là bằng chứng cho một ô ở Hàng mới về
         (file Ads ai đó vừa nạp, giá vốn vừa nhập) — ghi dấu rồi hẹn đẩy lên */
      try { if (launchAutoMarks()) markDirty(); } catch(e){ console.error(e); }
      persist();
      try { await pushReminders(); } catch(e){}   /* nhắc lỗi thì cũng đừng làm hỏng đồng bộ */
      setState('idle');
      if (changed && window.renderNen) renderNen();
      if (!silent) toast(changed ? 'Đã đồng bộ · ' + changed + ' thay đổi' : 'Đã đồng bộ');
      if (lamLai){ lamLai = false; if (dirty){ clearTimeout(pushTimer); pushTimer = setTimeout(() => run(true), 300); } }
    } catch(e){
      lamLai = false;
      setState('error', e.message || String(e));
      if (!silent) toast('Lỗi đồng bộ: ' + (e.message || e));
    }
  }

  /* save() gọi vào đây → đẩy sau 2.5s để gom nhiều thay đổi liên tiếp.
     dirty = có thay đổi chưa kịp đẩy, cần cho lúc trang sắp bị đóng. */
  let dirty = false;
  function markDirty(){
    if (!on()) return;
    dirty = true;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => run(true), 2500);
  }

  /* ---- trang sắp biến mất thì đừng chờ hết 2.5 giây ----
     Khoá màn hình, chuyển sang app khác, vuốt đóng tab — trình duyệt đóng
     băng hoặc giết trang, hẹn giờ chưa kịp chạy là mất thay đổi. Hai mức:

       tab bị ẩn   → trang còn sống, đẩy ngay bằng đường bình thường
       trang đóng  → fetch bị huỷ giữa chừng, phải dùng sendBeacon
                     (trình duyệt cầm gói tin đi gửi hộ sau khi trang chết) */
  function flush(closing){
    if (!on() || !dirty) return;
    clearTimeout(pushTimer);
    if (!closing){ run(true); return; }
    const rows = localRows(db.meta.srvPush || '');
    if (rows.length && Server.pushBeacon(rows)){
      /* Beacon không báo lại kết quả, nên KHÔNG dời mốc srvPush. Lỡ nó
         không tới nơi thì lần mở sau vẫn đẩy lại — đẩy thừa một lần thì
         vô hại, mất thay đổi mới là hỏng. */
      dirty = false;
    }
  }

  let hooked = false;
  function start(){
    clearInterval(timer);
    if (!on()){ setState('off'); return; }
    setState('idle');
    run(true);
    timer = setInterval(() => run(true), 45000);
    if (!hooked){
      hooked = true;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) flush(false);
        else if (on()) run(true);
      });
      /* pagehide bắn cả khi vuốt lui trên iOS, chỗ mà beforeunload im lặng */
      window.addEventListener('pagehide', () => flush(true));
      window.addEventListener('beforeunload', () => flush(true));
      window.addEventListener('online', () => { if (on()) run(true); });
    }
  }

  /* Máy này vừa đăng nhập lần đầu: quên mốc cũ để kéo lại từ đầu */
  function resetCursor(){
    db.meta.srvPull = ''; db.meta.srvPush = ''; db.meta.srvSeq = null; db.meta.srvHealed = false;
    db.meta.lastPull = null; db.meta.lastPush = null;
  }

  return {start, run, markDirty, status, onChange, on, resetCursor};
})();
window.Sync = Sync;

;(window.__KH_BUILD = window.__KH_BUILD || []).push(["js/sync.js", "9507aea2"]);
