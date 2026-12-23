/* ============================================================
   app.js — điều hướng, biểu mẫu, và mọi thao tác của người dùng

   Toàn bộ sự kiện đi qua một trình xử lý duy nhất gắn ở document.
   Vẽ lại trang chỉ là thay innerHTML — không bao giờ phải gỡ sự kiện,
   nên cũng không bao giờ có sự kiện gắn hai lần.
   ============================================================ */
"use strict";

/* `perm` là quyền cần có để thấy mục này. Không khai perm = ai cũng thấy.
   `g` là nhóm trên thanh bên (NAV_NHOM). `tk` là những chữ khác người ta hay gõ khi
   tìm trang đó bằng 🔍 Tìm. */
const NAV_NHOM = [
  {id:'ngay', label:'Hằng ngày'},
  {id:'qc',   label:'Quảng cáo Shopee'},
  {id:'sp',   label:'Sản phẩm & giá'},
  {id:'koc',  label:'KOC & bài đăng'},
  {id:'ql',   label:'Quản lý'}
];
const NAV = [
  {id:'today',    g:'ngay', icon:'✓', label:'Hôm nay', tk:'việc tới hạn nhắc'},
  {id:'dash',     g:'ngay', icon:'◈', label:'Tổng quan',    perm:'dash', tk:'kết quả tháng doanh thu'},
  {id:'chat',     g:'ngay', icon:'💬',label:'Tin khách',    perm:'chat', tk:'sapo tin nhắn cskh trả lời khách'},
  {id:'launch',   g:'ngay', icon:'🚀',label:'Hàng mới về',  perm:'launch', tk:'đợt hàng nhập'},
  {id:'adtong',   g:'qc', icon:'📈',label:'Tổng quan QC', perm:'adtong', tk:'quảng cáo roas doanh thu biểu đồ'},
  {id:'botgio',   g:'qc', icon:'🤖',label:'Bot ROAS giờ', perm:'botgio', tk:'quảng cáo ngân sách khám chuyên sâu'},
  {id:'fsale',    g:'qc', icon:'⚡',label:'Flash Sale',   perm:'botgio', tk:'giảm giá chớp nhoáng khung giờ'},
  {id:'adreport', g:'qc', icon:'📊',label:'Báo cáo Ads',  perm:'adreport', tk:'radar chiến dịch quảng cáo'},
  {id:'ads',      g:'qc', icon:'◎', label:'Shopee Ads',   perm:'ads', tk:'quảng cáo thử nghiệm'},
  {id:'keywords', g:'qc', icon:'🔎',label:'Đánh từ khoá',  perm:'keywords', tk:'top thứ hạng'},
  {id:'rival',    g:'qc', icon:'🎯',label:'Theo dõi đối thủ', perm:'rival', tk:'metric quét từ khoá gian hàng lịch quét'},
  {id:'build',    g:'sp', icon:'🛠',label:'Xây dựng SP',  perm:'build', tk:'bảng ảnh việc sản phẩm'},
  {id:'newprod',  g:'sp', icon:'💡',label:'Sản phẩm mới', perm:'newprod', tk:'ý tưởng mẫu'},
  {id:'improve',  g:'sp', icon:'🔻',label:'Cải thiện SP', perm:'improve', tk:'sức khoẻ số liệu tuần'},
  {id:'cost',     g:'sp', icon:'🧮',label:'Tính chi phí',  perm:'cost', tk:'giá vốn lãi lỗ hoà vốn phí sàn'},
  /* Chủ / người có quyền Tính chi phí: sửa giá (có giá vốn). Nhân viên có quyền
     Xem giá sỉ: chỉ xem, không có giá vốn — xem viewGiaSi() */
  {id:'giasi',    g:'sp', icon:'🏷',label:'Giá sỉ',        perm:['cost','giasi'], tk:'bảng giá bán buôn'},
  {id:'pipeline', g:'koc', icon:'▤', label:'Booking',      perm:'pipeline', tk:'koc deal'},
  {id:'kols',     g:'koc', icon:'☺', label:'KOL / KOC',    perm:'kols', tk:'hồ sơ'},
  {id:'clips',    g:'koc', icon:'▶', label:'Clip',         perm:'clips', tk:'video'},
  {id:'postfb',   g:'koc', icon:'📘',label:'Bài Facebook', perm:'postfb', tk:'fb reup đăng bài'},
  {id:'posttt',   g:'koc', icon:'🎬',label:'Bài TikTok',   perm:'posttt', tk:'tt reup đăng bài'},
  {id:'compare',  g:'koc', icon:'⇄', label:'So sánh kênh', perm:'compare'},
  {id:'resources',g:'ql', icon:'▤', label:'Tài nguyên',   perm:'resources', tk:'link file mẫu tin'},
  {id:'review',   g:'ql', icon:'⚑', label:'Cần bạn duyệt', ownerOnly:true, tk:'nhân viên nhập'},
  {id:'settings', g:'ql', icon:'⚙', label:'Cài đặt', ownerOnly:true, tk:'người dùng mật khẩu quyền telegram sao lưu gian hàng phí thay đổi của nhân viên'}
];
const TITLES = {today:'Hôm nay', dash:'Tổng quan', pipeline:'Booking', kols:'KOL / KOC',
                clips:'Clip', postfb:'Bài Facebook', posttt:'Bài TikTok',
                ads:'Shopee Ads', improve:'Cải thiện sản phẩm',
                newprod:'Xây dựng sản phẩm mới', compare:'So sánh kênh', resources:'Tài nguyên',
                review:'Cần bạn duyệt', settings:'Cài đặt', kol:'Hồ sơ KOC', product:'Sản phẩm',
                sp:'Sức khoẻ trên Shopee', adreport:'Báo cáo quảng cáo', botgio:'Bot ROAS theo giờ', fsale:'Flash Sale của Shop', adtong:'Tổng quan quảng cáo',
                adcamp:'Chiến dịch', keywords:'Đánh top từ khoá', kw:'Dự án từ khoá',
                cost:'Tính chi phí', costsp:'Chi phí sản phẩm', pj:'Dự án',
                launch:'Hàng mới về', rival:'Theo dõi đối thủ', build:'Bảng xây dựng sản phẩm', giasi:'Bảng giá sỉ',
                chat:'Tin khách cần xử lý'};
/* Trang chỉ chủ mở được. Nhân viên gõ thẳng đường dẫn cũng bị đưa về Hôm nay. */
const OWNER_PAGES = ['settings', 'review'];
/* Trang con mở từ một trang chính — quyền đi theo trang cha. Mảng = có MỘT
   trong số đó là vào được (chiến dịch mở từ cả Shopee Ads lẫn Báo cáo Ads). */
const PAGE_PERM = {kol:'kols', product:'ads', sp:'improve', adcamp:['ads','adreport'], kw:'keywords',
                   costsp:'cost', pj:'cost'};
const NAV_PERM  = Object.fromEntries(NAV.filter(n => n.perm).map(n => [n.id, n.perm]));
const mayPage = id => {
  if (OWNER_PAGES.includes(id)) return isOwner();
  const p = NAV_PERM[id] || PAGE_PERM[id];
  return !p || [].concat(p).some(may);
};
/* Trang đầu tiên người này vào được — dùng khi họ gõ thẳng một đường dẫn
   không có quyền, và khi mở app lần đầu. Luôn có 'today' để rơi về. */
function homePage(){
  const n = NAV.find(x => (!x.ownerOnly || isOwner()) && mayPage(x.id));
  return n ? n.id : 'today';
}

let route = {page:'dash', id:''};

/* Nhân viên: vào được mọi phần dữ liệu, nhưng không thấy Cài đặt và không
   xoá được gì. Đây chỉ là phần NHÌN THẤY — máy chủ mới là chỗ chặn thật
   (xem requireOwner() trong api/index.php). Ẩn nút mà không chặn máy chủ
   thì chỉ cần mở bảng điều khiển trình duyệt là qua mặt được. */
const isOwner = () => !window.Server || Server.isOwner();

/* ---------------- đường dẫn ---------------- */
function parseHash(){
  const raw = (location.hash || '#dash').slice(1);
  const [page, id] = raw.split('/');
  let page2 = TITLES[page] ? page : homePage();
  if (!mayPage(page2)){
    page2 = homePage();
    /* Sửa luôn đường dẫn cho khớp, nếu không thanh địa chỉ cứ đứng ở
       #settings trong khi màn hình là trang khác. replaceState không bắn
       hashchange nên không thành vòng lặp. */
    /* Chỉ sửa khi đã biết mình là ai: lúc mới tải trang, chưa hỏi máy chủ
       xong thì quyền còn trống — sửa lúc đó là mọi đường dẫn lưu sẵn (vd
       #botgio) đều bị đẩy về Hôm nay sau mỗi lần tải lại. */
    if (!window.Server || Server.authed())
      try { history.replaceState(null, '', '#today'); } catch(e){}
  }
  return {page: page2, id: id || ''};
}
function go(page, id){
  const h = '#' + page + (id ? '/' + id : '');
  /* Đi tới đúng trang đang đứng thì trình duyệt KHÔNG bắn hashchange, nên
     không có gì vẽ lại. Trước đây chỉ là chuyện vô hại vì mọi lời gọi go()
     đều đổi trang; từ lúc có nút nạp file ngay trên trang chiến dịch thì nạp
     xong màn hình vẫn nằm ở "chưa nạp tháng nào" trong khi dữ liệu đã vào. */
  if (location.hash === h){ route = parseHash(); render(); window.scrollTo(0,0); return; }
  location.hash = h;
}
window.addEventListener('hashchange', () => { route = parseHash(); render(); window.scrollTo(0,0); });

/* ---------------- vẽ lại vì DỮ LIỆU MỚI VỀ, không phải vì vừa bấm gì ----------------
   Đồng bộ 45 giây một lần: người khác vừa sửa gì đó là trang đang mở được vẽ lại, mà
   vẽ lại là thay cả #view. Đang gõ dở một ghi chú thì chữ mất, con trỏ mất, danh sách
   đang cuộn nhảy về đầu, mục đang mở khép lại. Nên những lần vẽ kiểu này đi qua đây:
     · đang gõ, hoặc ô đang sửa là loại chỉ lưu lúc rời ô (phí sàn, trọng số…) → đợi;
     · còn lại thì vẽ rồi trả chữ, con trỏ, chỗ cuộn và mục đang mở về như cũ. */
let goLuc = 0, nenHen = 0;
document.addEventListener('input', () => { goLuc = Date.now(); }, true);
document.addEventListener('compositionupdate', () => { goLuc = Date.now(); }, true);
/* Xoay ngang điện thoại / kéo cửa sổ qua mốc 600px: hình vẽ theo khung khác, phải vẽ lại */
if (typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').addEventListener)
  matchMedia('(max-width: 600px)').addEventListener('change', () => { if (document.querySelector('#view svg.chart')) renderNen(); });
const laOGo = el => !!(el && el.matches && el.matches('textarea, input:not([type]), input[type=text], input[type=search], input[type=number], input[type=url], input[type=tel], input[type=date], input[type=month], input[type=time]'));
/* Cách tìm lại đúng ô đó sau khi vẽ. '' = ô chỉ lưu lúc rời ô, không trả chữ lại được */
const khoaO = el => el.id ? '#' + CSS.escape(el.id)
  : ['inp', 'cx', 'cxd'].filter(k => el.dataset[k]).map(k => `[data-${k}="${CSS.escape(el.dataset[k])}"]`)[0] || '';
const duongToi = (el, goc) => { const d = []; for (let x = el; x && x !== goc; x = x.parentElement) d.unshift([...x.parentElement.children].indexOf(x)); return d; };
const theoDuong = (d, goc) => d.reduce((x, i) => x && x.children[i], goc);
function renderNen(){
  clearTimeout(nenHen);
  const view = $('#view'), a = document.activeElement;
  if (!view) return;
  const dang = view.contains(a) && laOGo(a);
  if (dang && (Date.now() - goLuc < 2500 || (!khoaO(a) && a.value !== a.defaultValue))){ nenHen = setTimeout(renderNen, 1500); return; }
  const o = [...view.querySelectorAll('textarea, input')].filter(el => laOGo(el) && khoaO(el) && (el === a || el.value !== el.defaultValue))
    .map(el => { let s = null, e = null; try { s = el.selectionStart; e = el.selectionEnd; } catch(x){} return {k:khoaO(el), v:el.value, doi:el.value !== el.defaultValue, ngam:el === a, s, e, t:el.scrollTop}; });
  const cuon = [...view.querySelectorAll('*')].filter(el => el.scrollTop > 0 || el.scrollLeft > 0).map(el => ({d:duongToi(el, view), c:el.className, t:el.scrollTop, l:el.scrollLeft}));
  const mo = [...view.querySelectorAll('details')].map(el => ({d:duongToi(el, view), t:(el.querySelector('summary') || {}).textContent, mo:el.open}));
  const trang = location.hash;
  render();
  if (location.hash !== trang) return;
  mo.forEach(x => { const el = theoDuong(x.d, view); if (el && el.tagName === 'DETAILS' && (el.querySelector('summary') || {}).textContent === x.t) el.open = x.mo; });
  cuon.forEach(x => { const el = theoDuong(x.d, view); if (el && el.className === x.c){ el.scrollTop = x.t; el.scrollLeft = x.l; } });
  o.forEach(x => {
    const el = view.querySelector(x.k); if (!el) return;
    if (x.doi && el.value !== x.v) el.value = x.v;
    if (x.ngam){ el.focus({preventScroll:true}); try { if (x.s != null) el.setSelectionRange(x.s, x.e); } catch(e){} el.scrollTop = x.t; }
  });
}
window.renderNen = renderNen;

/* ---------------- vẽ ---------------- */
function render(){
  route = parseHash();
  /* Trang không có gì để "thêm" thì giấu nút + — để nó rơi xuống mặc định là
     mở biểu mẫu booking cho người không có quyền booking */
  document.body.classList.toggle('nofab', route.page === 'giasi' || route.page === 'adtong' || route.page === 'chat');
  const view = $('#view');
  if (!view) return;
  ensureAdTg();
  ensureRvNhac();
  ensureRev();

  let html = '';
  try {
    switch (route.page){
      case 'today':    ensureTt(); html = viewToday(); break;
      case 'dash':     ensureAdn(); html = viewDash(); break;
      case 'pipeline': html = viewPipeline(); break;
      case 'kols':     html = viewKols(); break;
      case 'kol':      html = viewKol(route.id); break;
      case 'clips':    html = viewClips(); break;
      case 'postfb':   html = viewPosts('fb'); break;
      case 'posttt':   html = viewPosts('tt'); break;
      case 'ads':      html = viewAds(); break;
      case 'improve':  html = viewImprove(); break;
      case 'newprod':  html = viewNewProd(); break;
      case 'build':    html = viewBuild(route.id); break;
      case 'launch':   html = viewLaunch(route.id); break;
      case 'sp':       html = viewSp(route.id); break;
      case 'compare':  html = viewCompare(); break;
      case 'product':  html = viewProduct(route.id); break;
      case 'resources':html = viewResources(); break;
      case 'review':   html = viewReview(); break;
      case 'adreport': ensureBot(); html = viewAdReport(); break;
      case 'botgio':   ensureBot(); html = viewBotPage(); break;
      case 'adtong':   ensureAdTong(); ensureAdn(); html = viewAdTong(); break;
      case 'fsale':    ensureFs(); html = viewFsale(); break;
      case 'adcamp':   html = viewAdcamp(route.id); break;
      case 'keywords': html = viewKeywords(); break;
      case 'rival':    ensureRival(); html = viewRival(); break;
      case 'kw':       html = viewKw(route.id); break;
      case 'cost':     html = viewCost(); break;
      case 'giasi':    html = viewGiaSi(); break;
      case 'chat':     ensureChat(); html = viewChat(); break;   // trang này không có nút + (xem nofab)
      case 'costsp':   html = viewCostSp(route.id); break;
      case 'pj':       html = viewPj(route.id); break;
      case 'settings': ensureSettingsCfg(); html = viewSettings(); break;
    }
  } catch(e){
    html = `<div class="card"><b class="bad">Trang này gặp lỗi khi vẽ.</b>
      <div class="dim" style="margin-top:8px">${esc(e.message)}</div>
      <div class="btns" style="margin-top:12px">
        <button class="btn sm" data-act="export">Xuất sao lưu ngay</button></div></div>`;
    console.error(e);
  }
  view.innerHTML = html;
  try { radarBox(); } catch(e){ console.error(e); }
  /* Thanh bên và thanh trên nằm NGOÀI try ở trên. Một lỗi ở đây từng làm
     thanh bên trống trơn, nút bánh răng không bị ẩn, và mọi lần vẽ sau đó
     đều chết giữa đường — nhìn y như app treo. Bắt riêng từng cái, và nói
     ra, để lần sau còn biết hỏng ở đâu. */
  try { renderSide(); } catch(e){ shellError('thanh bên', e); }
  try { renderBar(); }  catch(e){ shellError('thanh trên', e); }
}

/* Khung chứa trang Radar (radar.html) của Báo cáo Ads.

   Vì sao nằm NGOÀI #view: render() thay toàn bộ #view mỗi lần vẽ — sau mỗi
   lần đồng bộ, mỗi cú bấm. Iframe nằm trong đó thì cứ vẽ lại là tải lại
   trang, mất kỳ đang chọn, mất ngăn chi tiết đang mở, và lại kéo cả trăm
   nghìn con số về. Đặt nó cạnh #view và chỉ ẩn/hiện thì nó sống suốt phiên.
   Ẩn bằng `hidden` (display:none) không làm iframe tải lại; gỡ khỏi trang
   rồi gắn lại thì có — nên không bao giờ gỡ.

   Chiều cao: lấp đầy phần màn hình còn lại dưới thanh tab, trang Radar tự
   cuộn bên trong — ngăn chi tiết của nó (position:fixed) mới nằm đúng chỗ. */
const RADAR_CU_PHUT = 30;      // khung Radar bị ẩn lâu hơn chừng này thì tải lại khi mở
function radarBox(){
  const show = route.page === 'adreport' && adReportTab() === 'radar' && may('adreport');
  let box = document.getElementById('radarbox');
  document.getElementById('view').classList.toggle('radaron', show);
  if (!show){ if (box) box.hidden = true; return; }
  if (!box){
    box = document.createElement('div');
    box.id = 'radarbox';
    box.className = 'radarbox';
    const v = (window.__KH_BUILD && window.__KH_BUILD[0] && window.__KH_BUILD[0][1]) || '';
    box.innerHTML = `<iframe src="radar.html${v ? '?v=' + v : ''}" title="Radar quảng cáo Shopee"></iframe>`;
    document.getElementById('view').after(box);
    window.addEventListener('resize', radarFit);
  } else if (box.hidden){
    box.hidden = false;
    /* Quay lại sau lâu: số đã cũ (tác vụ chạy mỗi sáng) — tải lại trang Radar */
    try { const w = box.firstElementChild.contentWindow;
          if (w.radarLuc && Date.now() - w.radarLuc > RADAR_CU_PHUT * 6e4) w.location.reload(); } catch(e){}
  }
  box.hidden = false;
  radarTheme();
  radarFit();
}
function radarFit(){
  const box = document.getElementById('radarbox');
  if (!box || box.hidden) return;
  const top = box.getBoundingClientRect().top + window.scrollY;
  box.style.height = Math.max(420, window.innerHeight - top) + 'px';
}
function radarTheme(){
  const f = document.querySelector('#radarbox iframe');
  try { if (f && f.contentDocument) f.contentDocument.documentElement.dataset.theme = document.documentElement.dataset.theme; } catch(e){}
}

/* Upload nhầm thư mục nguồn: app chạy được nhưng lần cập nhật sau sẽ hỏng,
   nên phải nói bây giờ chứ không phải để tuần sau mới phát hiện. */
function srcUploadWarning(){
  if (document.getElementById('srcwarn')) return;
  const el = document.createElement('div');
  el.id = 'srcwarn';
  el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:200;padding:12px 14px;' +
    'border-radius:12px;background:#ffb84d;color:#241a00;font:13px/1.55 -apple-system,sans-serif;' +
    'box-shadow:0 10px 30px rgba(0,0,0,.3);display:flex;gap:10px;align-items:flex-start';
  el.innerHTML = `<div style="flex:1">
      <b>Máy chủ đang chạy thư mục nguồn, không phải bản dựng.</b><br>
      css/js thiếu mã <code>?v=</code> nên lần cập nhật sau trình duyệt sẽ giữ bản cũ và app hỏng.
      Chạy <code>node build.js</code> rồi upload <b>toàn bộ nội dung dist/</b>, và xoá
      <code>build.js</code>, <code>serve.js</code>, <code>README.md</code> khỏi máy chủ.
    </div>
    <button style="background:rgba(0,0,0,.15);border:0;border-radius:8px;padding:5px 9px;
                   font-weight:700;cursor:pointer;color:inherit">Ẩn</button>`;
  el.querySelector('button').addEventListener('click', () => el.remove());
  document.body.appendChild(el);
}

/* Hỏng khung thì báo một lần, đừng đổ hàng trăm dòng ra bảng điều khiển */
let shellErrShown = false;
function shellError(cho, e){
  console.error('Lỗi khi vẽ ' + cho, e);
  if (shellErrShown) return;
  shellErrShown = true;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:200;padding:10px 14px;' +
    'background:#ff6b6b;color:#fff;font:13px/1.5 -apple-system,sans-serif';
  el.textContent = 'Lỗi khi vẽ ' + cho + ': ' + (e && e.message) +
    ' — thử tải lại trang. Nếu vẫn vậy, upload lại toàn bộ dist/.';
  document.body.appendChild(el);
}

/* ---- thanh bên: nhóm nào gập, trang nào ghim, trang nào ẩn — nhớ trên từng máy ---- */
const MENU_KEY = 'kolhub.menu';
let menuCfg = null, sideHtml = '', sideTrang = '';
function menuDoc(){
  if (!menuCfg){
    let o = {}; try { o = JSON.parse(localStorage.getItem(MENU_KEY) || '{}') || {}; } catch(e){}
    const m = k => (Array.isArray(o[k]) ? o[k] : []).filter(x => typeof x === 'string');
    menuCfg = {dong:m('dong'), ghim:m('ghim'), an:m('an')};
  }
  return menuCfg;
}
const menuGhi = () => { try { localStorage.setItem(MENU_KEY, JSON.stringify(menuDoc())); } catch(e){} };
const menuDoi = (k, id) => { const c = menuDoc(); c[k] = c[k].includes(id) ? c[k].filter(x => x !== id) : c[k].concat(id); menuGhi(); };
const navDuoc = () => NAV.filter(n => (!n.ownerOnly || isOwner()) && mayPage(n.id));
const MENU_PHANG = 9;                 // ít trang hơn chừng này thì chia nhóm chỉ thêm rối

function renderSide(){
  const badge = {
    pipeline: bookings().filter(b => LIVE_STAGES.includes(b.stage) && b.stage !== 'done').length,
    kols: kols().length,
    clips: clips().length,
    postfb: postsDueReup().filter(p => p.flow === 'fb').length,
    posttt: postsDueReup().filter(p => p.flow === 'tt').length,
    ads: products().filter(p => ['due','overdue'].includes(trackState(p.id).key)).length,
    improve: openImpacts().filter(im => dayDiff(im.reviewAt) <= 0).length,
    newprod: dueIdeas().length,
    build: myBtasks().filter(t => t.due && t.due <= today()).length,
    launch: reminderTasks().filter(t => t.id.startsWith('ln_') && t.due <= today()).length,
    dash: alerts().filter(a => a.level === 'bad').length,
    today: todayCount(),
    review: reviewCount()
  };
  const hot = {dash:1, ads:1, today:1, improve:1, postfb:1, posttt:1, launch:1, build:1};
  const active = route.page === 'kol' ? 'kols' : route.page === 'product' ? 'ads'
               : route.page === 'sp' ? 'improve' : route.page === 'kw' ? 'keywords'
               : route.page === 'costsp' || route.page === 'pj' ? 'cost' : route.page;
  const st = Sync.status();
  const dot = st.state === 'syncing' ? 'sync' : st.state === 'error' ? 'bad' : st.state === 'idle' ? 'ok' : '';

  const cf = menuDoc(), duoc = navDuoc();
  const hien = n => !cf.an.includes(n.id) || n.id === active;      // trang ẩn mà đang đứng ở đó thì vẫn hiện
  const nut = n => `<button class="navi ${active === n.id ? 'on' : ''}" data-act="nav" data-id="${n.id}">
        <span class="i">${n.icon}</span>${esc(n.label)}
        ${badge[n.id] ? `<span class="b ${hot[n.id] ? 'hot' : ''}">${badge[n.id]}</span>` : ''}
      </button>`;
  let ds = '';
  if (duoc.length < MENU_PHANG) ds = duoc.filter(hien).map(nut).join('');
  else {
    const ghim = cf.ghim.map(id => duoc.find(n => n.id === id)).filter(Boolean);
    if (ghim.length) ds += `<div class="navg">⭐ Hay dùng</div>` + ghim.map(nut).join('');
    NAV_NHOM.forEach(g => {
      const trong = duoc.filter(n => n.g === g.id && hien(n) && !ghim.includes(n));
      if (!trong.length) return;
      const dong = cf.dong.includes(g.id);
      /* gập lại thì con số đỏ bên trong vẫn phải thấy được ở đầu nhóm */
      const tong = dong ? trong.filter(n => hot[n.id] && n.id !== active).reduce((s, n) => s + (badge[n.id] || 0), 0) : 0;
      ds += `<button class="navg" data-act="navg" data-id="${g.id}" aria-expanded="${!dong}">${esc(g.label)}
        ${tong ? `<span class="b hot">${tong}</span>` : ''}<i>${dong ? '▸' : '▾'}</i></button>` +
        trong.filter(n => !dong || n.id === active).map(nut).join('');
    });
  }

  const html = `
    <div class="side-hd">
      <div class="logo">MH</div>
      <div class="grow"><div class="nm">Marketing Hub</div>
        <div class="st"><span class="dot ${dot}"></span>${
          st.state === 'idle' ? 'đã đồng bộ' : st.state === 'syncing' ? 'đang đồng bộ' :
          st.state === 'error' ? 'lỗi đồng bộ' : 'chỉ lưu trên máy'}</div></div>
    </div>
    <div class="side-scroll">${ds}</div>
    <div class="side-ft">
      <button data-act="search" title="Tìm trang, sản phẩm, từ khoá… (Ctrl+K hoặc ⌘K)">🔍 Tìm</button>
      ${duoc.length < MENU_PHANG ? '' : '<button class="vuong" data-act="menusua" title="Sắp lại menu: ghim trang hay dùng, ẩn trang không dùng">✎</button>'}
      <button class="vuong" data-act="theme" title="Nền sáng / tối">${db.settings.theme === 'light' ? '☀︎' : '☾'}</button>
    </div>`;
  /* Mỗi lần đồng bộ đổi trạng thái là hàm này chạy — giống hệt lần trước thì đừng đụng,
     có khác thì giữ nguyên chỗ đang cuộn. */
  const el = $('#side'), cu = el.querySelector('.side-scroll'), top = cu ? cu.scrollTop : 0;
  if (html !== sideHtml || !cu){ sideHtml = html; el.innerHTML = html; }
  const cuon = el.querySelector('.side-scroll');
  if (cuon !== cu) cuon.scrollTop = top;
  /* vừa sang trang khác: mục đang mở phải nằm trong tầm nhìn */
  if (active !== sideTrang){
    sideTrang = active;
    if (!window.Server || Server.authed()) ganGhi(active);
    const on = cuon.querySelector('.navi.on');
    if (on){
      const y = on.offsetTop - cuon.offsetTop;
      if (y < cuon.scrollTop || y + on.offsetHeight > cuon.scrollTop + cuon.clientHeight)
        cuon.scrollTop = Math.max(0, y - cuon.clientHeight / 2);
    }
  }
}
/* 🔕 Thôi nhắc nạp số liệu tuần: chọn sản phẩm nào không theo số tuần nữa */
function napThoiModal(){
  const ds = spDueImport().filter(x => x.due <= today()); if (!ds.length) return;
  const el = openModal('Thôi nhắc nạp số liệu tuần', `<div class="explain">Bỏ tích sản phẩm nào vẫn muốn được nhắc. Sau này nạp thêm số liệu cho sản phẩm nào thì sản phẩm đó tự được nhắc lại.</div>
    <div class="nap-ds">${ds.map(x => `<label class="chk"><input type="checkbox" data-np="${x.product.id}" checked> <span class="grow">${esc(x.product.name)}</span> <span class="dim">nạp lần cuối ${x.since} ngày trước</span></label>`).join('')}</div>`,
    `<div class="btns end"><div class="grow"></div><button class="btn sm" data-act="closem">Huỷ</button><button class="btn pri" data-k="ok">🔕 Thôi nhắc</button></div>`);
  el.querySelector('[data-k="ok"]').addEventListener('click', () => {
    const chon = [...el.querySelectorAll('[data-np]:checked')].map(i => ds.find(x => x.product.id === i.dataset.np)).filter(Boolean);
    if (!chon.length){ toast('Chưa tích sản phẩm nào'); return; }
    chon.forEach(x => { const p = productOf(x.product.id); p.spThoiNhac = x.lastWeek.to; stamp(p); });
    save(); closeModal(); render(); toast('Đã thôi nhắc ' + chon.length + ' sản phẩm');
  });
}
/* ✎ Sắp lại menu */
function menuModal(){
  const c = menuDoc(), ds = navDuoc();
  const than = () => NAV_NHOM.map(g => {
    const t = ds.filter(n => n.g === g.id);
    return !t.length ? '' : `<div class="fsec">${esc(g.label)}<span class="ln"></span></div>` + t.map(n => {
      const gh = c.ghim.includes(n.id), an = c.an.includes(n.id);
      return `<div class="mn-d ${an ? 'an' : ''}"><span class="i">${n.icon}</span><b class="grow">${esc(n.label)}</b>
        <button class="btn sm ${gh ? 'pri' : ''}" data-mn="ghim" data-id="${n.id}">${gh ? '⭐ Đang ghim' : '☆ Ghim'}</button>
        ${n.id === 'today' || n.id === 'settings' ? '<span class="mn-kg"></span>' : `<button class="btn sm" data-mn="an" data-id="${n.id}">${an ? 'Hiện lại' : 'Ẩn'}</button>`}</div>`;
    }).join('');
  }).join('');
  const el = openModal('Sắp lại menu', `<div class="explain">Ghim trang hay dùng lên đầu, ẩn trang không dùng tới. Trang ẩn vẫn mở được bằng 🔍 Tìm, và dữ liệu không mất gì. Chỉ đổi trên máy này.</div><div id="mnds">${than()}</div>`,
    `<div class="btns end"><button class="btn sm" data-mn="goc">Về mặc định</button><div class="grow"></div><button class="btn pri" data-act="closem">Xong</button></div>`);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-mn]'); if (!b) return;
    if (b.dataset.mn === 'goc'){ menuCfg = {dong:[], ghim:[], an:[]}; Object.assign(c, menuCfg); menuCfg = c; menuGhi(); }
    else {
      menuDoi(b.dataset.mn, b.dataset.id);
      /* vừa ghim vừa ẩn thì vô nghĩa — cái bấm sau thắng */
      const kia = b.dataset.mn === 'ghim' ? 'an' : 'ghim';
      if (c[b.dataset.mn].includes(b.dataset.id) && c[kia].includes(b.dataset.id)) menuDoi(kia, b.dataset.id);
    }
    el.querySelector('#mnds').innerHTML = than();
    renderSide();
  });
}

function renderBar(){
  const t = $('#ttl'), s = $('#sub');
  /* nút bánh răng nằm sẵn trong index.html nên phải giấu bằng tay */
  const gear = $('.bar [data-act="nav"][data-id="settings"]');
  if (gear) gear.style.display = isOwner() ? '' : 'none';
  if (route.page === 'kol'){
    const k = kolOf(route.id);
    t.textContent = k ? k.name : 'Hồ sơ KOC';
    s.textContent = k ? tierOf(k).label + ' · ' + num(followers(k)) + ' người theo dõi' : '';
  } else if (route.page === 'costsp'){
    const pr = productOf(route.id);
    /* Con có size thì costCalc(pr) trơn đọc bản ghi gốc — giá 0, nên dòng
       phụ báo "chưa có giá bán" trong khi cả ba size đều đã điền đủ. Lấy
       đúng đơn vị đang mở, không có thì lấy cái đầu tiên. */
    const dv = pr ? costUnits(pr) : [];
    const x  = pr ? (costCalc(pr, selParse(ui.costSel)) ||
                     (dv[0] ? dv[0].x : null)) : null;
    t.textContent = pr ? pr.name : 'Chi phí sản phẩm';
    s.textContent = !x ? 'chưa có giá bán'
      : (x.sz ? (x.sz.name || 'size') + ' · ' : x.cb ? (x.cb.name || 'combo') + ' · ' : '') +
        (x.lo ? 'đang lỗ ' + money(-x.lai) + ' mỗi đơn'
              : 'ROAS min ' + xText(x.roas) + ' · lãi ' + money(x.lai) + '/đơn');
  } else if (route.page === 'pj'){
    const pj = projOf(route.id);
    const cd = pj ? projCard(pj) : null;
    t.textContent = pj ? (pj.name || 'Dự án so giá') : 'Dự án so giá';
    s.textContent = !cd ? ''
      : !cd.n ? 'chưa có sản phẩm nào bên trong'
      : cd.n + ' sản phẩm' + (cd.nSize ? ' · ' + cd.nSize + ' size' : '') +
        (cd.nCombo ? ' · ' + cd.nCombo + ' combo' : '') +
        (cd.nLo ? ' · ' + cd.nLo + ' lỗ sẵn'
                : cd.roasMin ? ' · ROAS min từ ' + xText(cd.roasMin) : '');
  } else if (route.page === 'kw'){
    const k = keywordOf(route.id);
    t.textContent = k ? k.name : 'Dự án từ khoá';
    s.textContent = k ? KW_STAGE[k.stage].label +
      (k.volume ? ' · ' + dem(k.volume) + ' lượt tìm/tháng' : '') : '';
  } else if (route.page === 'product' || route.page === 'sp'){
    const p = productOf(route.id);
    t.textContent = p ? p.name : 'Sản phẩm';
    s.textContent = route.page === 'sp'
      ? 'Sức khoẻ trên Shopee' + (p && spWeeksOf(p.id).length ? ' · ' + spWeeksOf(p.id).length + ' tuần' : '')
      : (p && p.brand ? p.brand : '');
  } else {
    t.textContent = TITLES[route.page] || 'Marketing Hub';
    s.textContent = route.page === 'dash' ? new Date().toLocaleDateString('vi-VN',
      {weekday:'long', day:'numeric', month:'numeric'}) : '';
  }
}

/* ============================================================
   HỘP THOẠI
   ============================================================ */
function openModal(title, body, foot, wide){
  const el = document.createElement('div');
  el.className = 'modal';
  el.innerHTML = `<div class="mbox ${wide ? 'wide' : ''}">
    <div class="mhd"><b>${esc(title)}</b><button class="x" data-act="closem">×</button></div>
    <div class="mbody">${body}</div>
    ${foot ? `<div class="mft">${foot}</div>` : ''}
  </div>`;
  el.addEventListener('mousedown', e => { if (e.target === el) closeModal(); });
  $('#modals').appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  /* data-nofocus: hộp chủ yếu để xem — đừng bật bàn phím điện thoại khi vừa mở */
  const f = el.querySelector('input:not([data-nofocus]),select:not([data-nofocus]),textarea:not([data-nofocus])');
  if (f) setTimeout(() => f.focus(), 60);
  return el;
}
function closeModal(){
  const all = $$('#modals .modal');
  const el = all[all.length-1];
  if (!el) return;
  el.classList.remove('on');
  setTimeout(() => el.remove(), 160);
}
/* Hộp hỏi Đồng ý / Huỷ của Hub, trả Promise<boolean>. Dùng thay confirm() cho thao tác hay bấm liên tiếp:
   Chrome cho người dùng tick "Ngăn trang này tạo thêm hộp thoại" (hoặc tự chặn) — từ đó confirm() trả false
   ngay mà không hiện gì, nút bấm trông như chết. */
function hoiOk(title, text, ok = 'Đồng ý', nguy = false){
  return new Promise(res => {
    const body = `<div class="hoi-txt">${esc(String(text)).replace(/\n/g, '<br>')}</div>`;
    const m = openModal(title, body, `<button class="btn" data-k="0">Huỷ</button><button class="btn ${nguy ? 'dngr' : 'pri'}" data-k="1">${esc(ok)}</button>`);
    let xong = false;
    const tra = v => { if (xong) return; xong = true; res(v); };
    m.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { tra(b.dataset.k === '1'); closeModal(); }));
    m.querySelector('[data-act="closem"]').addEventListener('click', () => tra(false));
    m.addEventListener('mousedown', e => { if (e.target === m) tra(false); });
    new MutationObserver((_, o) => { if (!m.isConnected){ tra(false); o.disconnect(); } }).observe($('#modals'), {childList:true});
    setTimeout(() => { const b = m.querySelector('[data-k="1"]'); if (b) b.focus(); }, 60);
  });
}
function closeAllModals(){ $$('#modals .modal').forEach(m => m.remove()); }

/* 🚨 Báo động bot QC (10/12/2026). 8/12 Shopee trên VPS bị đăng xuất, bot đứng im gần 2 ngày mà chỉ có
   dải đỏ trong trang Bot giờ. Giờ mỗi lần đồng bộ (pull, ~45 giây/lần) máy chủ gửi kèm `botAlert`
   (botAlertFor trong api/lib.php, chỉ người có quyền Bot giờ) → hộp che MỌI trang, phải bấm mới dùng tiếp.
   Bấm "Đã biết" thì nhớ theo id đợt hỏng; bot vẫn hỏng thì BA_LAI giờ sau hiện lại. Hết hỏng → tự gỡ. */
const BA_KEY = 'kolhub.botAlertAck', BA_LAI = 2;
function botAlertPop(a){
  let el = document.getElementById('botAlert');
  let ack = {}; try { ack = JSON.parse(localStorage.getItem(BA_KEY) || '{}') || {}; } catch(e){}
  const lai = a && a.loai === 'han' ? 24 : BA_LAI;      // hạn VPS: mỗi ngày nhắc một lần là đủ
  if (!a || (ack.id === a.id && Date.now() - (ack.at || 0) < lai * 36e5)){ if (el) el.remove(); return; }
  const ten = {dangxuat:'Shopee trên VPS bị ĐĂNG XUẤT', hong:'Bot QC chạy lỗi liên tục', im:'Bot QC im lặng, không gửi số về Hub', may:'Máy chủ của bot QC sắp hết bộ nhớ', han:'VPS của bot QC sắp hết hạn'}[a.loai] || 'Bot QC hỏng';
  const may_ = a.loai === 'may' || a.loai === 'han', han_ = a.loai === 'han';
  const cach = {dangxuat:'Mở màn hình VPS (noVNC) rồi đăng nhập lại tài khoản phụ Shopee.',
                hong:'Kiểm tra nhật ký bot (bot.log) trên VPS.',
                im:'VPS hoặc trình duyệt của bot có thể đã tắt hay bị treo. Kiểm tra VPS.',
                may:'Đóng bớt tab thừa hoặc khởi động lại trình duyệt của bot trên VPS.',
                han:'Thanh toán hoá đơn gia hạn VPS, xong thì cập nhật ngày hết hạn mới cho bot.'}[a.loai] || '';
  const t = Date.parse(a.tu) || Date.now(), p = Math.max(0, Math.round((Date.now() - t) / 6e4));
  const lau = p >= 1440 ? Math.floor(p / 1440) + ' ngày ' + Math.floor(p % 1440 / 60) + ' giờ'
            : p >= 60 ? Math.floor(p / 60) + ' giờ ' + (p % 60) + ' phút' : p + ' phút';
  const d = new Date(t), z = n => String(n).padStart(2, '0');
  const html = `<div class="ba-box" role="alertdialog" aria-modal="true" aria-labelledby="baTen">
      <div class="ba-ic">${may_ ? '⚠️' : '🚨'}</div>
      <div class="ba-ten" id="baTen">${esc(ten)}</div>
      <div class="ba-sub">${han_ ? 'Bot QC <b>vẫn đang chạy</b>. Hết hạn mà chưa gia hạn thì VPS bị tắt: bot QC, bot chat và Flash Sale tự động đều dừng.'
        : may_ ? 'Bot QC <b>vẫn đang chạy</b>. Nhưng máy cạn hẳn thì trình duyệt của bot sập và bot dừng.'
        : 'Bot QC đã dừng. Mục tiêu ROAS và ngân sách đang <b>đứng yên</b>, không được chỉnh theo giờ.'}</div>
      ${han_ ? '' : `<div class="ba-kv"><span>Từ</span><b>${z(d.getHours())}:${z(d.getMinutes())} ${z(d.getDate())}/${z(d.getMonth() + 1)}</b><span class="dim">· đã ${esc(lau)}${a.lan && !may_ ? ' · ' + a.lan + ' lượt hỏng' : ''}</span></div>`}
      ${a.ly ? `<div class="ba-ly">${esc(a.ly)}</div>` : ''}
      <div class="ba-cach">👉 ${esc(cach)}</div>
      <div class="ba-nut">
        ${may('botgio') ? '<button class="btn" data-ba="xem">Xem Bot giờ</button>' : ''}
        <button class="btn ba-ok" data-ba="ok">Đã biết, dùng tiếp</button>
      </div>
      <div class="ba-ghi dim">${a.tgErr === '' ? 'Đã gửi Telegram. ' : a.tgErr ? 'Chưa báo được qua Telegram (' + esc(a.tgErr) + '), bạn chỉ thấy ở đây. ' : ''}Chưa sửa xong thì ${lai} giờ sau hộp này hiện lại.</div>
    </div>`;
  if (!el){
    el = document.createElement('div'); el.id = 'botAlert'; el.className = 'ba-wrap';
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-ba]'); if (!b) return;
      try { localStorage.setItem(BA_KEY, JSON.stringify({id:el.dataset.id, at:Date.now()})); } catch(_){}
      el.remove();
      if (b.dataset.ba === 'xem') go('botgio');
    });
  }
  /* vẽ lại chỉ khi nội dung đổi — đừng cướp tiêu điểm mỗi 45 giây */
  if (el.dataset.html !== html){ el.dataset.html = html; el.innerHTML = html; setTimeout(() => { const b = el.querySelector('[data-ba="ok"]'); if (b) b.focus(); }, 60); }
  el.dataset.id = a.id;
}
window.botAlertPop = botAlertPop;

/* ---------------- biểu mẫu ----------------
   Khai báo trường là xong; đọc/ghi giá trị theo đường dẫn có dấu chấm
   ("cost.fee") nên biểu mẫu phẳng vẫn ghi được vào bản ghi lồng nhau. */
function getPath(o, p){ return p.split('.').reduce((x,k) => (x == null ? x : x[k]), o); }
function setPath(o, p, v){
  const ks = p.split('.');
  let cur = o;
  ks.slice(0,-1).forEach(k => { if (typeof cur[k] !== 'object' || cur[k] == null) cur[k] = {}; cur = cur[k]; });
  cur[ks[ks.length-1]] = v;
}

function fieldHTML(f, val){
  /* Vạch chia trong biểu mẫu dài. Không phải một ô nhập nên thoát ra sớm,
     đừng bọc vào .fld — bọc vào là nó ăn nửa hàng của ô kế tiếp. */
  if (f.t === 'sec')
    return `<div class="fsec">${esc(f.l)}<span class="ln"></span></div>`;

  const id = 'f_' + f.k.replace(/\./g,'_');
  const common = `id="${id}" data-f="${f.k}" class="inp ${f.cls||''}"`;
  let inner;
  switch (f.t){
    case 'checks':
      inner = `<div class="chklist" data-f="${f.k}">` + (f.opts || []).map(c =>
        `<label class="chk"><input type="checkbox" data-chk="${esc(c.id)}"
           ${val && val[c.id] ? 'checked' : ''}> ${esc(c.label)}</label>`).join('') + `</div>`;
      break;
    case 'pick': {
      /* Chọn NHIỀU từ một danh sách, có ô gõ để lọc và thêm cái chưa có.
         Cái đã chọn đứng đầu danh sách, để mở lại một bài thấy ngay nó đang
         gắn gì mà không phải cuộn tìm. Xem bindPick() cho phần bấm. */
      const chon = new Set(Array.isArray(val) ? val : []);
      const opts = (f.opts || []).slice()
        .sort((a, b) => (chon.has(b.id) ? 1 : 0) - (chon.has(a.id) ? 1 : 0));
      inner = `<div class="pick" data-f="${f.k}">
        <div class="pk-hd">
          <input type="text" class="inp sm pk-q" placeholder="${esc(f.ph || 'Gõ để tìm…')}" autocomplete="off">${
          f.brands && f.brands.length ? `<select class="inp sm pk-b" title="thương hiệu cho ${esc(f.newLabel || 'mục')} mới">
            <option value="">— thương hiệu —</option>${
            f.brands.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('')}</select>` : ''}
          <button type="button" class="btn sm pk-add" hidden></button>
        </div>
        <div class="pk-ls">${opts.map(o => `<button type="button" class="pk-o ${chon.has(o.id) ? 'on' : ''}"
            data-pk="${esc(o.id)}" data-name="${esc(o.name || o.label)}" data-lb="${esc(o.label)}"
            data-brand="${esc(o.brand || '')}" data-s="${esc(norm(o.label + ' ' + (o.sub || '')))}">${esc(o.label)}${
            o.sub ? ` <span class="dim">${esc(o.sub)}</span>` : ''}</button>`).join('')}</div>
        <div class="pk-ft dim"></div>
      </div>`;
      break;
    }
    case 'textarea':
      inner = `<textarea ${common} rows="${f.rows||3}" placeholder="${esc(f.ph||'')}">${esc(val||'')}</textarea>`;
      break;
    case 'select':
      inner = `<select ${common}>${(f.opts||[]).map(o =>
        `<option value="${esc(o[0])}" ${String(val ?? '') === String(o[0]) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
      break;
    case 'date':
      inner = `<input ${common} type="date" value="${esc(val||'')}">`;
      break;
    case 'check':
      inner = `<label class="chk"><input ${common} type="checkbox" ${val ? 'checked' : ''}> ${esc(f.ph||'Có')}</label>`;
      break;
    case 'stars':
      inner = `<div class="stars" data-f="${f.k}" data-v="${val||0}">` +
        [1,2,3,4,5].map(n => `<button type="button" class="st ${n <= (val||0) ? 'on' : ''}" data-star="${n}">★</button>`).join('') +
        `<button type="button" class="st clr" data-star="0">×</button></div>`;
      break;
    case 'money':
    case 'count':
      /* data-sep = tự chen dấu chấm hàng nghìn khi gõ, xem groupDigits bên dưới */
      inner = `<input ${common} type="text" inputmode="numeric" data-sep="${f.t}"
                 value="${esc(val == null || val === 0 || val === '' ? '' : (+val).toLocaleString('vi-VN'))}"
                 placeholder="${esc(f.ph || (f.t === 'money' ? 'vd 500k, 1tr2' : '0'))}">`;
      break;
    case 'number':
      inner = `<input ${common} type="text" inputmode="numeric" value="${esc(val == null || val === 0 ? '' : val)}"
                 placeholder="${esc(f.ph || '0')}">`;
      break;
    default:
      inner = `<input ${common} type="${f.t === 'url' ? 'url' : f.t === 'tel' ? 'tel' :
                 f.t === 'password' ? 'password' : 'text'}"
                 ${f.t === 'password' ? 'autocomplete="new-password"' : ''}
                 value="${esc(val||'')}" placeholder="${esc(f.ph||'')}"
                 ${f.list ? `list="dl_${id}"` : ''} ${f.req ? 'required' : ''}>` +
        (f.list ? `<datalist id="dl_${id}">${f.list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : '');
  }
  return `<div class="fld ${f.half ? 'half' : ''} ${f.t === 'check' ? 'nolbl' : ''}">
    ${f.t === 'check' ? '' : `<label for="${id}">${esc(f.l)}${f.req ? ' <i>*</i>' : ''}</label>`}
    ${inner}${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`;
}

/* Trường khai bằng khoá có dấu chấm ("score.demand") đọc ra thành khoá phẳng.
   Hàm này rải chúng về đúng chỗ lồng nhau rồi dọn khoá phẳng đi. Không dọn
   thì bản ghi mang cả hai bản — "score.demand" và score.demand — và lần đọc
   sau không biết tin bản nào. */
function nestForm(rec, v){
  Object.assign(rec, v);
  Object.keys(v).forEach(k => {
    if (!k.includes('.')) return;
    setPath(rec, k, v[k]);
    delete rec[k];
  });
  return rec;
}

/* Một dãy 8 chữ số liền nhau thì không ai đếm nổi — 29400000 và 2940000 nhìn
   như nhau. Chen dấu chấm ngay lúc gõ, nhưng chỉ khi ô đang là số thuần:
   người quen viết "500k" hay "1tr2" vẫn gõ được bình thường, tới lúc rời ô
   mới đổi thành số đầy đủ để họ thấy app hiểu đúng ý. */
function groupDigits(s){
  if (!/^\d[\d.]*$/.test(s)) return null;
  const d = s.replace(/\./g, '');
  if (d.length > 15) return null;          // quá to thì Number bắt đầu làm tròn sai
  return d ? (+d).toLocaleString('vi-VN') : '';
}

function readForm(el, fields){
  const out = {};
  fields.forEach(f => {
    if (f.t === 'sec') return;
    if (f.t === 'stars'){
      const d = el.querySelector(`.stars[data-f="${f.k}"]`);
      out[f.k] = d ? +d.dataset.v || 0 : 0;
      return;
    }
    if (f.t === 'pick'){
      /* ids = cái đã có sẵn; moi = cái vừa gõ thêm, CHƯA tạo. Tạo là việc của
         onSave, sau khi mọi điều kiện đã qua — bấm Huỷ thì không để lại một
         sản phẩm rác nào. */
      const box = el.querySelector(`.pick[data-f="${f.k}"]`);
      /* theo THỨ TỰ BẤM CHỌN (data-ord), không theo thứ tự trên màn hình —
         cái gõ thêm được chèn lên đầu danh sách, đọc theo DOM là ngược */
      const on = box ? [...box.querySelectorAll('.pk-o.on')]
                         .sort((a, b) => (+a.dataset.ord || 0) - (+b.dataset.ord || 0)) : [];
      out[f.k] = {ids: on.filter(b => !b.dataset.new).map(b => b.dataset.pk),
                  moi: on.filter(b => b.dataset.new).map(b => ({name: b.dataset.name, brand: b.dataset.brand || ''}))};
      return;
    }
    if (f.t === 'checks'){
      const box = el.querySelector(`.chklist[data-f="${f.k}"]`);
      const o = {};
      if (box) box.querySelectorAll('[data-chk]').forEach(c => { if (c.checked) o[c.dataset.chk] = true; });
      out[f.k] = o;
      return;
    }
    const i = el.querySelector(`[data-f="${f.k}"]`);
    if (!i) return;
    let v = f.t === 'check' ? i.checked : i.value;
    if (f.t === 'money') v = parseMoney(v);
    else if (f.t === 'count') v = parseCount(v);
    else if (f.t === 'number') v = +String(v).replace(',','.') || 0;
    else if (typeof v === 'string') v = v.trim();
    out[f.k] = v;
  });
  return out;
}

/* Phần bấm của ô chọn nhiều (t:'pick').
   Không đi qua data-act / ACTIONS: đây là trạng thái tạm của một ô trong
   biểu mẫu đang mở, chưa phải dữ liệu, và readForm() đọc thẳng từ DOM. */
function bindPick(el, f){
  const box = el.querySelector(`.pick[data-f="${f.k}"]`);
  if (!box) return;
  const q = box.querySelector('.pk-q'), add = box.querySelector('.pk-add'),
        ls = box.querySelector('.pk-ls'), ft = box.querySelector('.pk-ft'),
        br = box.querySelector('.pk-b');
  const tenGo = () => q.value.trim().replace(/\s+/g, ' ');
  let thu = 0;
  const bat = b => { b.classList.add('on'); b.dataset.ord = ++thu; };
  /* Đã có chưa: trùng tên (hoặc trùng nguyên nhãn "Roug · Trắng"), và nếu
     đang chọn thương hiệu thì phải cùng thương hiệu. Có rồi thì KHÔNG cho
     thêm — danh sách đang lọc đúng những con trùng tên, chọn lấy một. */
  const khop  = k => [...ls.querySelectorAll('.pk-o')].find(b =>
                  (norm(b.dataset.name) === k || norm(b.dataset.lb || '') === k) &&
                  (!br || !br.value || !b.dataset.brand || b.dataset.brand === br.value));
  const ve = () => {
    const k = norm(tenGo());
    let thay = 0;
    ls.querySelectorAll('.pk-o').forEach(b => {
      /* cái đã chọn luôn hiện, kể cả khi không khớp chữ đang gõ — giấu nó đi
         là người ta tưởng nó đã bị bỏ chọn */
      const hien = !k || b.classList.contains('on') || b.dataset.s.includes(k);
      b.hidden = !hien; if (hien) thay++;
    });
    const coRoi = k && khop(k);
    add.hidden = !(f.allowNew && k && !coRoi);
    if (!add.hidden) add.textContent = '+ Thêm “' + tenGo() + '”';
    const on = [...ls.querySelectorAll('.pk-o.on')];
    ft.innerHTML = on.length
      ? 'Đã chọn ' + on.length + ': <b>' + on.map(b => esc(b.dataset.lb || b.dataset.name)).join(', ') + '</b>'
      : esc(f.emptyHint || 'Chưa chọn gì');
    ls.classList.toggle('empty', !thay);
  };
  const themMoi = () => {
    const ten = tenGo();
    if (!ten) return;
    const cu = khop(norm(ten));
    if (cu){ bat(cu); cu.hidden = false; }
    else {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pk-o'; bat(b);
      b.dataset.new = '1'; b.dataset.name = ten; b.dataset.pk = '';
      b.dataset.brand = br ? br.value : '';
      b.dataset.lb = (b.dataset.brand ? b.dataset.brand + ' · ' : '') + ten;
      b.dataset.s = norm(ten);
      b.innerHTML = esc(ten) + (b.dataset.brand ? ' <span class="dim">' + esc(b.dataset.brand) + '</span>' : '') +
                    ' <span class="chip acc">mới</span>';
      ls.prepend(b);
    }
    q.value = ''; ve(); q.focus();
  };
  ls.addEventListener('click', e => {
    const b = e.target.closest('.pk-o');
    if (!b) return;
    /* bỏ chọn một cái vừa gõ thêm thì xoá hẳn nó — nó chưa từng tồn tại */
    if (b.dataset.new && b.classList.contains('on')) b.remove();
    else if (b.classList.contains('on')) b.classList.remove('on');
    else bat(b);
    ve();
  });
  add.addEventListener('click', themMoi);
  q.addEventListener('input', ve);
  if (br) br.addEventListener('change', ve);
  /* Enter trong ô gõ: thêm cái đang gõ, hoặc chọn cái duy nhất khớp. Không
     chặn thì Enter nộp cả biểu mẫu khi người ta mới gõ xong một tên. */
  q.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!add.hidden) return themMoi();
    const k = norm(tenGo());
    const hien = [...ls.querySelectorAll('.pk-o:not([hidden]):not(.on)')].filter(b => b.dataset.s.includes(k));
    if (k && hien.length === 1){ bat(hien[0]); q.value = ''; ve(); }
  });
  ve();
}

/* onSave(values) — trả về false để giữ hộp thoại mở (khi thiếu dữ liệu) */
function formModal(o){
  const fields = o.fields.filter(Boolean);
  /* Vạch chia (t:'sec') không có khoá `k`. Gọi getPath với khoá rỗng thì nó
     làm undefined.split() và cả biểu mẫu sập trước khi vẽ được ô nào — hỏng
     ở chỗ dựng chuỗi nên không có gì trong trang để lần ra nguyên nhân. */
  const body = `<form class="form" id="theform">${
    fields.map(f => fieldHTML(f, f.k ? getPath(o.values || {}, f.k) : null)).join('')}</form>`
    + (o.extra || '');
  const foot = `<div class="btns end">
    ${o.onDelete && isOwner() ? `<button class="btn dngr sm" data-act="formdel">Xoá</button>` : ''}
    <div class="grow"></div>
    <button class="btn sm" data-act="closem">Huỷ</button>
    <button class="btn pri" data-act="formsave">${esc(o.saveLabel || 'Lưu')}</button></div>`;

  const el = openModal(o.title, body, foot, o.wide);
  el._spec = {fields, onSave:o.onSave, onDelete:o.onDelete};
  fields.filter(f => f.t === 'pick').forEach(f => bindPick(el, f));
  el.querySelector('#theform').addEventListener('submit', e => {
    e.preventDefault(); doFormSave(el);
  });
  return el;
}
/* onSave có thể là hàm bất đồng bộ (biểu mẫu tài khoản phải chờ máy chủ trả
   lời). Không await thì một Promise đang chờ cũng "!== false", nên hộp thoại
   đóng ngay cả khi máy chủ từ chối — người dùng tưởng đã lưu xong. */
async function doFormSave(el){
  const sp = el._spec;
  const btn = el.querySelector('[data-act="formsave"]');
  const nhan = btn ? btn.textContent : '';
  if (btn){ btn.disabled = true; btn.textContent = 'Đang lưu…'; }
  const v = readForm(el, sp.fields);
  let ok;
  try { ok = await sp.onSave(v); }
  catch(e){ toast(e.message || 'Lưu không được'); ok = false; }
  if (btn){ btn.disabled = false; btn.textContent = nhan; }
  if (ok !== false){ el.classList.remove('on'); setTimeout(() => el.remove(), 160); render(); }
}

/* ============================================================
   CÁC BIỂU MẪU CỤ THỂ
   ============================================================ */
function kolForm(k){
  const isNew = !k;
  k = k || {name:'', channels:[], niches:[], quote:{}, rate:{}, flag:''};
  const el = formModal({
    title: isNew ? 'Thêm KOL / KOC' : 'Sửa hồ sơ',
    values: Object.assign({}, k, {niches: (k.niches||[]).join(', ')}),
    wide: true,
    fields: [
      {k:'name',   l:'Tên / nghệ danh', t:'text', req:true, ph:'vd Linh Chi'},
      {k:'handle', l:'Tên hiển thị trên mạng', t:'text', half:true, ph:'@linhchi.beauty'},
      {k:'city',   l:'Ở đâu', t:'text', half:true, ph:'TP.HCM'},
      {k:'phone',  l:'Số điện thoại', t:'tel', half:true},
      {k:'zalo',   l:'Zalo (nếu khác số trên)', t:'tel', half:true},
      {k:'email',  l:'Email', t:'text', half:true},
      {k:'source', l:'Tìm ra từ đâu', t:'text', half:true, ph:'TikTok, bạn giới thiệu, agency…'},
      {k:'address',l:'Địa chỉ nhận hàng', t:'textarea', rows:2},
      {k:'niches', l:'Ngành hàng', t:'text', ph:'mỹ phẩm, mẹ và bé', hint:'Ngăn cách bằng dấu phẩy', list:allNiches()},
      {k:'quote.video', l:'Báo giá video', t:'money', half:true},
      {k:'quote.live',  l:'Báo giá livestream', t:'money', half:true},
      {k:'quote.photo', l:'Báo giá ảnh / bài viết', t:'money', half:true},
      {k:'flag', l:'Đánh dấu', t:'select', half:true,
        opts: Object.keys(FLAGS).map(x => [x, FLAGS[x].label])},
      {k:'rate.attitude', l:'Thái độ', t:'stars', half:true},
      {k:'rate.quality',  l:'Chất lượng clip', t:'stars', half:true},
      {k:'rate.speed',    l:'Đúng hẹn', t:'stars', half:true},
      {k:'note', l:'Ghi chú', t:'textarea', rows:3,
        ph:'Hay đòi thêm tiền phút chót · chịu sửa brief · tự lên ý tưởng tốt…'}
    ],
    onSave(v){
      if (!v.name){ toast('Chưa nhập tên'); return false; }
      const rec = isNew ? stamp({channels:[]}) : db.kols.find(x => x.id === k.id);
      Object.assign(rec, v);
      rec.niches = String(v.niches||'').split(',').map(s => s.trim()).filter(Boolean);
      rec.quote  = {video:v['quote.video'], live:v['quote.live'], photo:v['quote.photo']};
      rec.rate   = {attitude:v['rate.attitude'], quality:v['rate.quality'], speed:v['rate.speed']};
      ['quote.video','quote.live','quote.photo','rate.attitude','rate.quality','rate.speed']
        .forEach(p => delete rec[p]);
      stamp(rec);
      if (isNew) db.kols.push(rec);
      ensure(); save();
      toast(isNew ? 'Đã thêm ' + rec.name : 'Đã lưu');
      if (isNew) setTimeout(() => go('kol', rec.id), 80);
    },
    onDelete: isNew ? null : () => delKol(k.id)
  });

  /* ---- kênh truyền thông: sửa ngay trong hộp thoại ---- */
  if (!isNew){
    const box = document.createElement('div');
    box.className = 'chanbox';
    box.innerHTML = channelsHTML(k);
    el.querySelector('.mbody').appendChild(box);
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-ch]');
      if (!b) return;
      const rec = db.kols.find(x => x.id === k.id);
      if (b.dataset.ch === 'add') rec.channels.push({platform:'tiktok', handle:'', url:'', followers:0, log:[]});
      else rec.channels.splice(+b.dataset.i, 1);
      stamp(rec); save();
      box.innerHTML = channelsHTML(rec);
    });
    box.addEventListener('change', e => {
      const i = e.target.closest('[data-ci]');
      if (!i) return;
      const rec = db.kols.find(x => x.id === k.id);
      const c = rec.channels[+i.dataset.ci];
      if (!c) return;
      const f = i.dataset.cf;
      if (f === 'followers'){
        const v = parseCount(i.value);
        /* ghi lại mốc theo dõi để sau này thấy kênh nào đang lên */
        if (v !== c.followers){
          c.log = (c.log || []).filter(x => x.date !== today());
          c.log.push({date: today(), value: v});
          if (c.log.length > 60) c.log = c.log.slice(-60);
        }
        c.followers = v;
        i.value = v ? num(v) : '';
      } else c[f] = i.value.trim();
      stamp(rec); save();
    });
  }
}
function channelsHTML(k){
  return `<div class="sec sm">Kênh truyền thông<span class="ln"></span>
      <button data-ch="add" type="button">+ Thêm kênh</button></div>` +
    (k.channels.length ? k.channels.map((c,i) => `
      <div class="chrow">
        <select class="inp sm" data-ci="${i}" data-cf="platform">
          ${PLATFORM_IDS.map(p => `<option value="${p}" ${c.platform===p?'selected':''}>${PLATFORMS[p].label}</option>`).join('')}
        </select>
        <input class="inp sm" data-ci="${i}" data-cf="handle" placeholder="@tên kênh" value="${esc(c.handle||'')}">
        <input class="inp sm grow" data-ci="${i}" data-cf="url" placeholder="dán link kênh" value="${esc(c.url||'')}">
        <input class="inp sm nar" data-ci="${i}" data-cf="followers" placeholder="follow" value="${c.followers ? esc(num(c.followers)) : ''}">
        <button class="x" data-ch="del" data-i="${i}" type="button">×</button>
      </div>`).join('')
      : `<div class="dim">Chưa có kênh nào. Bấm “Thêm kênh” ở trên.</div>`);
}

/* ---------------- booking ---------------- */
function bookingForm(b, presetKol){
  const isNew = !b;
  const ks = kols().slice().sort((a,c) => a.name.localeCompare(c.name,'vi'));
  if (!ks.length){ toast('Thêm KOC trước đã'); kolForm(null); return; }

  b = b || {kolId: presetKol || ks[0].id, stage:'contact', dates:{contact:today()},
            cost:{}, form:'video', qty:1};

  formModal({
    title: isNew ? 'Booking mới' : 'Booking · ' + kolName(b.kolId),
    values: b, wide: true,
    fields: [
      {k:'kolId', l:'KOC', t:'select', opts: ks.map(k => [k.id, k.name + (k.flag === 'blacklist' ? ' ⛔' : '')])},
      {k:'stage', l:'Đang ở chặng', t:'select', half:true, opts: STAGES.map(s => [s.id, s.icon + ' ' + s.label])},
      {k:'form',  l:'Hình thức', t:'select', half:true, opts: Object.keys(FORMS).map(f => [f, FORMS[f]])},
      {k:'productId', l:'Sản phẩm', t:'select', half:true,
        opts: [['','— chưa gắn sản phẩm —']].concat(products().map(p => [p.id, p.name])),
        hint:'Chọn ở đây thì trang sản phẩm gom được đủ KOC và clip'},
      {k:'brand',   l:'Thương hiệu', t:'select', half:true,
        opts: [['','— chưa gắn —']].concat(allBrands().map(b => [b, b]))},
      {k:'campaign',l:'Chiến dịch', t:'text', half:true, ph:'vd Tết 2026'},
      {k:'qty',     l:'Số clip cam kết', t:'number', half:true},

      {k:'dates.contact', l:'Ngày liên hệ', t:'date', half:true},
      {k:'dates.deal',    l:'Ngày chốt deal', t:'date', half:true},
      {k:'dates.shipped', l:'Ngày gửi sản phẩm', t:'date', half:true},
      {k:'dates.due',     l:'Hẹn lên clip trước ngày', t:'date', half:true,
        hint:'Có ngày này thì app mới nhắc được khi trễ'},
      {k:'dates.posted',  l:'Ngày lên clip', t:'date', half:true},
      {k:'dates.done',    l:'Ngày nghiệm thu xong', t:'date', half:true},
      {k:'tracking', l:'Mã vận đơn', t:'text', half:true},

      {k:'cost.fee',     l:'Phí booking', t:'money', half:true},
      {k:'cost.product', l:'Giá vốn sản phẩm tặng', t:'money', half:true,
        hint:'Hàng tặng cũng là tiền — không tính vào thì ROAS ảo'},
      {k:'cost.ship',    l:'Phí ship', t:'money', half:true},

      {k:'code',       l:'Mã giảm giá riêng của KOC', t:'text', half:true, ph:'LINHCHI10',
        hint:'Cấp mã riêng cho từng người là cách duy nhất đo được đơn thật'},
      {k:'codeOrders', l:'Số đơn theo mã', t:'count', half:true},
      {k:'codeGmv',    l:'Doanh thu theo mã', t:'money', half:true},

      {k:'lostReason', l:'Lý do không chốt / bỏ chạy', t:'text',
        ph:'báo giá cao · không hợp ngành hàng · nhận hàng rồi im luôn'},
      {k:'note', l:'Ghi chú', t:'textarea', rows:2}
    ],
    onSave(v){
      const rec = isNew ? stamp({history:[]}) : db.bookings.find(x => x.id === b.id);
      const oldStage = rec.stage;
      Object.assign(rec, v);
      rec.dates = {contact:v['dates.contact'], deal:v['dates.deal'], shipped:v['dates.shipped'],
                   due:v['dates.due'], posted:v['dates.posted'], done:v['dates.done']};
      rec.cost  = {fee:v['cost.fee'], product:v['cost.product'], ship:v['cost.ship']};
      Object.keys(v).forEach(kk => { if (kk.includes('.')) delete rec[kk]; });
      if (rec.stage !== oldStage) pushHistory(rec, oldStage);
      autoDate(rec);
      /* giữ tên sản phẩm dạng chữ đồng bộ với bản ghi được chọn, để dữ liệu
         cũ gõ tay và dữ liệu mới chọn từ danh sách không đá nhau */
      if (rec.productId) rec.product = productName(rec.productId);
      /* chưa gắn thương hiệu thì lấy theo sản phẩm cho đỡ phải chọn hai lần */
      if (!rec.brand && rec.productId){
        const p = productOf(rec.productId);
        if (p && p.brand) rec.brand = p.brand;
      }
      stamp(rec);
      if (isNew) db.bookings.push(rec);
      ensure(); save();
      toast(isNew ? 'Đã tạo booking' : 'Đã lưu');
      if (rec.stage === 'posted' && !clipsOfBooking(rec.id).length)
        setTimeout(() => askAddClip(rec), 200);
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá booking này? Clip đã gắn với nó vẫn giữ nguyên.')) return false;
      const rec = db.bookings.find(x => x.id === b.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
}
function pushHistory(rec, from){
  rec.history = (rec.history || []).concat([{at: now(), from, to: rec.stage}]).slice(-30);
}
/* Kéo thẻ sang chặng mới thì tự điền ngày của chặng đó nếu còn trống —
   đỡ phải mở biểu mẫu ra chỉ để gõ một ngày. */
function autoDate(rec){
  const f = STAGE_DATE[rec.stage];
  if (f && !rec.dates[f]) rec.dates[f] = today();
}
function setStage(id, stage){
  const b = db.bookings.find(x => x.id === id);
  if (!b || b.stage === stage) return;
  const from = b.stage;
  b.stage = stage;
  pushHistory(b, from);
  autoDate(b);
  stamp(b); save(); render();
  toast(kolName(b.kolId) + ' → ' + STAGE[stage].label);
  if (stage === 'posted' && !clipsOfBooking(b.id).length) setTimeout(() => askAddClip(b), 250);
}
/* Kéo thả chỉ chạy trên máy tính — HTML5 drag-and-drop không có trên
   màn hình cảm ứng. Nút này là đường đi dùng được ở mọi nơi. */
function stagePicker(id){
  const b = bookingOf(id);
  if (!b) return;
  openModal('Chuyển chặng · ' + kolName(b.kolId),
    `<div class="stagepick">` + STAGES.map(s => `
      <button class="sp-i ${s.id === b.stage ? 'on' : ''}" data-act="setstage" data-id="${id}|${s.id}">
        <span class="sp-ic" style="color:${s.color}">${s.icon}</span>
        <span class="grow">${esc(s.label)}</span>
        ${s.id === b.stage ? '<span class="dim">đang ở đây</span>' : ''}
      </button>`).join('') + `</div>
    <div class="dim" style="margin-top:10px">Chuyển sang chặng nào thì ngày của chặng đó
      được điền là hôm nay, nếu bạn chưa ghi ngày.</div>`);
}

function askAddClip(b){
  const el = openModal('Đã lên clip rồi — ghi luôn nhé?',
    `<div class="askbox">Ghi link clip ngay lúc này thì sau đỡ phải đi tìm.
      Lượt xem có thể để trống, cập nhật sau.</div>`,
    `<div class="btns end"><div class="grow"></div>
      <button class="btn sm" data-act="closem">Để sau</button>
      <button class="btn pri" data-act="addclipfor" data-id="${b.id}">Thêm clip</button></div>`);
  return el;
}

/* ============================================================
   BÀI ĐĂNG NỘI BỘ
   ============================================================ */
/* Hỏi luồng trước rồi mới mở biểu mẫu. Vì sao không nhét cái select vào
   trong biểu mẫu rồi thôi: nhãn của hai ô link và việc có ô sản phẩm hay
   không đều phụ thuộc luồng, mà biểu mẫu ở đây vẽ một lần chứ không vẽ lại
   khi bạn đổi select. Hỏi trước thì mọi nhãn đều đúng ngay từ đầu. */
function askPostFlow(){
  openModal('Ghi bài đăng — luồng nào?',
    `<div class="askbox">Chọn luồng thì các ô link sẽ hiện đúng tên kênh,
      đỡ phải đọc để đoán ô nào dán cái gì.</div>
     <div class="flowpick">` + myFlows().map(f => {
       const F = POST_FLOWS[f];
       return `<button class="fpick" data-act="newpostflow" data-id="${f}">
         <span class="fp-ic">${F.icon}</span>
         <div><b>${esc(F.label)}</b>
           <div class="dim">đăng ${esc(F.short)} rồi đăng lại sang ${esc(F.reupShort)}${
             F.needProduct ? ' · có gắn sản phẩm' : ''}</div></div></button>`;
     }).join('') + `</div>`,
    `<div class="btns end"><div class="grow"></div>
      <button class="btn sm" data-act="closem">Huỷ</button></div>`);
}

function postForm(p, presetFlow, presetPids){
  const isNew = !p;
  const flow  = POST_FLOWS[isNew ? presetFlow : p.flow] ? (isNew ? presetFlow : p.flow) : 'fb';
  const F     = POST_FLOWS[flow];
  p = p || {flow, date: today(), poster:'', title:'', url:'', reupUrl:'', reupAt:'',
            productIds: presetPids || [], channels:[], note:''};

  const ps  = products().filter(x => !x.archived || (p.productIds || []).includes(x.id))
    .sort((a,b) => norm((a.brand || '~') + a.name).localeCompare(norm((b.brand || '~') + b.name), 'vi'));
  /* Kênh đang gắn mà không còn trong gợi ý (bài cũ, kênh hiếm) vẫn phải có
     mặt trong danh sách — không thì mở ra lưu lại là mất kênh đó. */
  const kn  = postChannels(flow);
  (p.channels || []).forEach(c => { if (!kn.some(x => norm(x) === norm(c))) kn.push(c); });
  const ten = postPeople();

  formModal({
    title: (isNew ? 'Ghi bài ' : 'Sửa bài ') + F.short,
    values: p,
    saveLabel: isNew ? 'Lưu bài' : 'Lưu',
    extra: `<div class="explain">Ô <b>${esc(F.reup.label)}</b> để trống nghĩa là
      <b>chưa đăng lại</b> — app sẽ nhắc cho tới khi có link. Dán link vào là việc tự khép,
      không cần bấm gì thêm.</div>`,
    fields: [
      /* Chỉ hiện ô đổi luồng khi người này vào được cả hai — có một luồng thì
         cái ô đó chỉ có đúng một lựa chọn, chẳng để làm gì. */
      myFlows().length > 1
        ? {k:'flow', l:'Luồng', t:'select', opts: myFlows().map(f => [f, POST_FLOWS[f].label]),
           hint:'Đổi luồng thì lưu lại rồi mở lại — nhãn các ô link và ô sản phẩm đổi theo luồng'}
        : null,
      {k:'date', l:'Ngày đăng bài gốc', t:'date', half:true, req:true},
      {k:'poster', l:'Người đăng', half:true, list: ten,
       ph: ten[0] || 'tên bạn phụ trách', hint: ten.length ? 'gõ đúng tên cũ để đếm gộp được' : ''},
      {k:'title', l:'Tên bài / nội dung chính',
       ph:'vd: review serum B5 · so sánh 3 loại kem chống nắng',
       hint:'để trống cũng được, nhưng có tên thì lúc dò lại đỡ phải mở từng link'},
      {k:'channels', l:'Kênh đăng', t:'pick', allowNew:true, newLabel:'kênh',
       opts: kn.map(c => ({id:c, label:c})),
       ph: kn.length ? 'Gõ để tìm, hoặc gõ tên kênh mới' : 'vd @waxshop.men — gõ rồi bấm Enter',
       emptyHint: 'Chưa chọn kênh — bài vẫn lưu được, nhưng không đếm được theo kênh',
       hint:'một bài lên nhiều kênh thì chọn hết · gõ đúng tên cũ để đếm gộp'},
      F.needProduct
        ? {k:'productIds', l:'Sản phẩm gắn trong bài', t:'pick', allowNew:true, newLabel:'sản phẩm',
           brands: allBrands(),
           opts: ps.map(x => ({id:x.id, name:x.name, brand:x.brand || '',
                               label:(x.brand ? x.brand + ' · ' : '') + x.name,
                               sub: x.sku || x.shopeeSku || ''})),
           ph:'Gõ tên sản phẩm để tìm — chưa có thì gõ tên rồi bấm Enter',
           emptyHint:'Chưa gắn sản phẩm nào',
           hint:'chọn được nhiều con · bài hiện luôn trong trang từng sản phẩm đã chọn'}
        : null,
      {t:'sec', l:'Link bài'},
      {k:'url',     l:F.main.label, t:'url', ph:F.main.ph},
      {k:'reupUrl', l:F.reup.label, t:'url', ph:F.reup.ph},
      {k:'reupAt',  l:'Ngày đăng lại', t:'date', half:true,
       hint:'bỏ trống thì app tự điền ngày hôm nay lúc bạn dán link vào'},
      {k:'note', l:'Ghi chú', t:'textarea', rows:2, ph:'bài chạy tốt · bị hạn chế hiển thị…'}
    ],
    onSave(v){
      /* Người chỉ có một luồng thì biểu mẫu không hiện ô Luồng, nên readForm()
         cũng không trả về nó — lấy lại từ luồng đã biết lúc mở. Thiếu dòng
         này thì bài của bạn TikTok bị ghi thành bài Facebook, rồi chính họ
         không đọc lại được nó nữa. */
      if (!v.flow) v.flow = flow;
      if (!v.date){ toast('Chọn ngày đăng'); return false; }
      if (!v.url && !v.reupUrl){ toast('Dán ít nhất một link vào'); return false; }
      /* Trùng link = đếm hai lần. Mà đếm là toàn bộ lý do trang này tồn tại,
         nên hỏi thẳng chứ không lặng lẽ ghi thêm một dòng. */
      const trung = posts().find(x => x.id !== (isNew ? '' : p.id) && v.url &&
                                      (x.url === v.url || x.reupUrl === v.url));
      if (trung && !confirm('Link này đã có trong bài "' +
            (trung.title || fmtDate(trung.date)) + '" ngày ' + fmtDate(trung.date) +
            '.\n\nGhi tiếp thì tháng này bị đếm thành hai bài.\nVẫn ghi?')) return false;
      /* Có link đăng lại mà chưa ghi ngày → lấy hôm nay. Làm ở đây chứ không
         ở ensure(): ensure() chạy mỗi lần mở app, đóng dấu hôm nay lên cả
         những bài reup từ đời nào. */
      if (v.reupUrl && !v.reupAt) v.reupAt = today();
      if (!v.reupUrl) v.reupAt = '';

      /* Sản phẩm gõ thêm: tạo lúc này, sau khi mọi điều kiện đã qua. Trùng
         tên (và thương hiệu, nếu có chọn) với một con đã có thì dùng con đó —
         hai người cùng gõ "Sáp Trắng" không được ra hai sản phẩm. */
      const sp = v.productIds || {ids:[], moi:[]};
      const spMoi = [];
      sp.moi.forEach(m => {
        const cu = products().find(x => norm(x.name) === norm(m.name) && (!m.brand || x.brand === m.brand));
        if (cu){ sp.ids.push(cu.id); return; }
        const pr = stamp({name: m.name, brand: m.brand, archived:false});
        db.products.push(pr); sp.ids.push(pr.id); spMoi.push(pr.name);
      });
      if (spMoi.length) linkProducts();
      v.productIds = [...new Set(sp.ids)];
      v.productId  = v.productIds[0] || '';
      const kv = v.channels || {ids:[], moi:[]};
      v.channels = kv.ids.concat(kv.moi.map(m => m.name));

      const rec = isNew ? stamp({}) : db.posts.find(x => x.id === p.id);
      Object.assign(rec, v);
      stamp(rec);
      if (isNew) db.posts.push(rec);
      ensure(); save();
      toast((isNew ? 'Đã ghi bài' : 'Đã lưu') +
            (spMoi.length ? ' · thêm sản phẩm mới: ' + spMoi.join(', ') : ''));
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá bài này khỏi danh sách?')) return false;
      const rec = db.posts.find(x => x.id === p.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
}

/* ---------------- clip ---------------- */
function clipForm(c, presetBooking){
  const isNew = !c;
  const bs = bookings().filter(b => ['deal','shipped','posted','done','ghost'].includes(b.stage));
  const pre = presetBooking ? bookingOf(presetBooking) : null;
  c = c || {bookingId: pre ? pre.id : (bs[0] ? bs[0].id : ''), kolId: pre ? pre.kolId : '',
            platform:'tiktok', postedAt: today(), snaps:[]};

  const el = formModal({
    title: isNew ? 'Thêm clip' : 'Sửa clip',
    values: c, wide: true,
    fields: [
      {k:'bookingId', l:'Thuộc booking nào', t:'select',
        opts: [['','— không gắn booking —']].concat(bs.map(b =>
          [b.id, kolName(b.kolId) + ' · ' + (b.product || 'chưa ghi SP') + ' · ' + STAGE[b.stage].label])),
        hint:'Gắn booking thì app mới tính được clip này tốn bao nhiêu tiền'},
      {k:'platform', l:'Nền tảng', t:'select', half:true,
        opts: PLATFORM_IDS.map(p => [p, PLATFORMS[p].label])},
      {k:'postedAt', l:'Ngày lên clip', t:'date', half:true},
      {k:'title',    l:'Tên / mô tả clip', t:'text', ph:'Review kem chống nắng — phiên bản 30s'},
      {k:'url',      l:'Link clip', t:'url', ph:'https://…'},
      {k:'orders',   l:'Số đơn ghi nhận từ clip này', t:'count', half:true},
      {k:'gmv',      l:'Doanh thu từ clip này', t:'money', half:true},
      {k:'boosted',  l:'', t:'check', ph:'Có chạy quảng cáo đẩy clip này'},
      {k:'note',     l:'Ghi chú', t:'textarea', rows:2}
    ],
    onSave(v){
      const rec = isNew ? stamp({snaps:[]}) : db.clips.find(x => x.id === c.id);
      Object.assign(rec, v);
      const b = bookingOf(rec.bookingId);
      rec.kolId = b ? b.kolId : (rec.kolId || '');
      stamp(rec);
      if (isNew) db.clips.push(rec);
      ensure(); save();
      toast(isNew ? 'Đã thêm clip' : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá clip này?')) return false;
      const rec = db.clips.find(x => x.id === c.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });

  /* ---- các mốc ghi nhận lượt xem ---- */
  if (!isNew){
    const box = document.createElement('div');
    box.className = 'chanbox';
    box.innerHTML = snapsHTML(c);
    el.querySelector('.mbody').appendChild(box);
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-sn]');
      if (!b) return;
      const rec = db.clips.find(x => x.id === c.id);
      if (b.dataset.sn === 'add'){
        const last = lastSnap(rec) || {};
        rec.snaps.push({date: today(), views:last.views||0, likes:last.likes||0,
                        comments:last.comments||0, shares:last.shares||0, saves:last.saves||0});
      } else rec.snaps.splice(+b.dataset.i, 1);
      stamp(rec); save();
      box.innerHTML = snapsHTML(rec);
    });
    box.addEventListener('change', e => {
      const i = e.target.closest('[data-si]');
      if (!i) return;
      const rec = db.clips.find(x => x.id === c.id);
      const s = rec.snaps[+i.dataset.si];
      if (!s) return;
      const f = i.dataset.sf;
      if (f === 'date') s.date = i.value;
      else { s[f] = parseCount(i.value); i.value = s[f] ? num(s[f]) : ''; }
      rec.snaps.sort((a,b2) => String(a.date).localeCompare(String(b2.date)));
      stamp(rec); save();
      box.innerHTML = snapsHTML(rec);
    });
  }
}
function snapsHTML(c){
  const rows = (c.snaps || []);
  return `<div class="sec sm">Lượt xem theo thời gian<span class="ln"></span>
      <button data-sn="add" type="button">+ Ghi mốc hôm nay</button></div>
    <div class="dim" style="margin-bottom:8px">Clip TikTok hay nằm im vài ngày rồi mới bùng.
      Ghi ở mốc 24 giờ, 7 ngày và 30 ngày thì mới thấy được điều đó.</div>` +
    (rows.length ? `<div class="snhd"><span>Ngày</span><span>View</span><span>Tim</span><span>Bình luận</span><span>Chia sẻ</span><span>Lưu</span><span></span></div>` +
      rows.map((s,i) => `<div class="snrow">
        <input class="inp sm" type="date" data-si="${i}" data-sf="date" value="${esc(s.date||'')}">
        <input class="inp sm" data-si="${i}" data-sf="views"    value="${s.views ? esc(num(s.views)) : ''}">
        <input class="inp sm" data-si="${i}" data-sf="likes"    value="${s.likes ? esc(num(s.likes)) : ''}">
        <input class="inp sm" data-si="${i}" data-sf="comments" value="${s.comments ? esc(num(s.comments)) : ''}">
        <input class="inp sm" data-si="${i}" data-sf="shares"   value="${s.shares ? esc(num(s.shares)) : ''}">
        <input class="inp sm" data-si="${i}" data-sf="saves"    value="${s.saves ? esc(num(s.saves)) : ''}">
        <button class="x" data-sn="del" data-i="${i}" type="button">×</button>
      </div>`).join('') +
      (rows.length > 1 ? `<div style="margin-top:12px">` + Chart.area({
        rows: rows.map(s => ({label: fmtShort(s.date), value: s.views})),
        fmt: num, height: 140
      }) + `</div>` : '')
    : `<div class="dim">Chưa ghi mốc nào.</div>`);
}

/* ---------------- sản phẩm & tuần quảng cáo ---------------- *//* ---------------- tài nguyên: thương hiệu ---------------- */
function brandForm(b){
  const isNew = !b;
  b = b || {name:'', note:'', color:''};
  formModal({
    title: isNew ? 'Thêm thương hiệu' : 'Sửa thương hiệu',
    values: b,
    fields: [
      {k:'name',  l:'Tên thương hiệu', t:'text', req:true},
      {k:'color', l:'Màu nhận diện', t:'text', half:true, ph:'#5b8cff',
        hint:'Để trống cũng được'},
      {k:'note',  l:'Ghi chú', t:'textarea', rows:2}
    ],
    onSave(v){
      if (!v.name){ toast('Chưa nhập tên'); return false; }
      const dup = brands().find(x => x.id !== (b.id||'') && norm(x.name) === norm(v.name));
      if (dup){ toast('Đã có thương hiệu tên này'); return false; }
      const rec = isNew ? stamp({}) : db.brands.find(x => x.id === b.id);
      const oldName = rec.name;
      Object.assign(rec, v); stamp(rec);
      if (isNew) db.brands.push(rec);
      /* Đổi tên thì phải kéo theo mọi chỗ đang dùng tên cũ — booking và sản phẩm
         lưu tên chứ không lưu id, để dữ liệu gõ tay từ trước vẫn còn nguyên. */
      else if (oldName && oldName !== rec.name){
        let n = 0;
        db.bookings.forEach(x => { if (x.brand === oldName){ x.brand = rec.name; stamp(x); n++; } });
        db.products.forEach(x => { if (x.brand === oldName){ x.brand = rec.name; stamp(x); n++; } });
        if (n) toast('Đã đổi tên ở ' + n + ' bản ghi liên quan');
      }
      ensure(); save();
    },
    onDelete: isNew ? null : () => {
      const s = brandStats(b.name);
      if (!confirm(`Xoá thương hiệu "${b.name}"?` +
        (s.products.length || s.bookings.length
          ? `\n${s.products.length} sản phẩm và ${s.bookings.length} booking vẫn giữ tên này, chỉ là không còn trong danh sách chọn.`
          : ''))) return false;
      const rec = db.brands.find(x => x.id === b.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
}

/* ---------------- tài nguyên: tình trạng KOC ---------------- */
function statusForm(s){
  const isNew = !s;
  s = s || {name:'', color:'#5b8cff', follow:0};
  formModal({
    title: isNew ? 'Thêm tình trạng' : 'Sửa tình trạng',
    values: s,
    fields: [
      {k:'name',  l:'Tên tình trạng', t:'text', req:true, ph:'vd Đã gửi brief, chờ duyệt'},
      {k:'color', l:'Màu', t:'select', half:true, opts:[
        ['#8d95a5','Xám — trung tính'], ['#5b8cff','Xanh dương — đang chạy'],
        ['#8b5cff','Tím — sắp xong'], ['#3ddc97','Xanh lá — tốt'],
        ['#ffb84d','Vàng — cần chú ý'], ['#ff7a7a','Cam — cần làm gấp'],
        ['#ff6b6b','Đỏ — dừng lại']]},
      {k:'follow', l:'Tự hẹn liên hệ lại sau (ngày)', t:'number', half:true,
        hint:'0 = không tự hẹn. Chọn tình trạng này cho một KOC thì app đề xuất sẵn ngày.'}
    ],
    onSave(v){
      if (!v.name){ toast('Chưa nhập tên'); return false; }
      const rec = isNew ? stamp({order: statuses().length}) : db.statuses.find(x => x.id === s.id);
      Object.assign(rec, v); stamp(rec);
      if (isNew) db.statuses.push(rec);
      ensure(); save();
    },
    onDelete: isNew ? null : () => {
      const n = kolsWithStatus(s.id).length;
      if (!confirm(`Xoá tình trạng "${s.name}"?` +
        (n ? `\n${n} KOC đang ở tình trạng này sẽ trở về "chưa đặt".` : ''))) return false;
      db.kols.forEach(k => { if (k.statusId === s.id){ k.statusId = ''; stamp(k); } });
      const rec = db.statuses.find(x => x.id === s.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
}
function moveStatus(id, dir){
  const list = statuses();
  const i = list.findIndex(s => s.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const a = db.statuses.find(s => s.id === list[i].id);
  const b = db.statuses.find(s => s.id === list[j].id);
  const t = a.order; a.order = b.order; b.order = t;
  stamp(a); stamp(b); save(); render();
}

/* ---------------- đặt tình trạng cho một KOC ---------------- */
function statusPicker(kolId){
  const k = kolOf(kolId);
  if (!k) return;
  const sts = statuses();
  if (!sts.length){ toast('Chưa có tình trạng nào — tạo trong tab Tài nguyên'); go('resources'); return; }

  const el = openModal('Tình trạng · ' + k.name,
    `<div class="stagepick">` + sts.map(s => `
      <button class="sp-i ${s.id === k.statusId ? 'on' : ''}" data-pick="${s.id}" data-follow="${s.follow||0}">
        <span class="sw" style="background:${s.color}"></span>
        <span class="grow">${esc(s.name)}</span>
        ${s.follow ? `<span class="dim">nhắc sau ${s.follow} ngày</span>` : ''}
        ${s.id === k.statusId ? '<span class="dim">đang chọn</span>' : ''}
      </button>`).join('') +
      `<button class="sp-i ${!k.statusId ? 'on' : ''}" data-pick="" data-follow="0">
        <span class="sw" style="background:var(--bg4)"></span><span class="grow dim">— bỏ tình trạng —</span></button>
    </div>
    <div class="sec sm">Hẹn liên hệ lại<span class="ln"></span></div>
    <div class="form">
      <div class="fld half"><label>Ngày</label>
        <input class="inp" type="date" id="fu_date" value="${esc(k.followUpAt||'')}"></div>
      <div class="fld half"><label>Nhanh</label>
        <div class="btns">
          ${[3,7,14,30].map(d => `<button class="btn sm" type="button" data-fu="${d}">+${d}n</button>`).join('')}
          <button class="btn sm" type="button" data-fu="0">Xoá</button>
        </div></div>
      <div class="fld"><label>Nhắc gì khi liên hệ lại</label>
        <input class="inp" id="fu_note" value="${esc(k.followUpNote||'')}"
               placeholder="vd hỏi lại báo giá livestream"></div>
    </div>`,
    `<div class="btns end"><div class="grow"></div>
      <button class="btn sm" data-act="closem">Huỷ</button>
      <button class="btn pri" id="fu_save">Lưu</button></div>`);

  let picked = k.statusId;
  const dateEl = el.querySelector('#fu_date');

  el.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
    picked = b.dataset.pick;
    el.querySelectorAll('[data-pick]').forEach(x => x.classList.toggle('on', x === b));
    /* Tình trạng có số ngày nhắc mặc định thì điền sẵn — vẫn sửa được.
       Không đè lên ngày người dùng đã tự chọn trước đó. */
    const f = +b.dataset.follow || 0;
    if (f && !dateEl.value) dateEl.value = addDays(today(), f);
  }));
  el.querySelectorAll('[data-fu]').forEach(b => b.addEventListener('click', () => {
    const d = +b.dataset.fu;
    dateEl.value = d ? addDays(today(), d) : '';
  }));
  el.querySelector('#fu_save').addEventListener('click', () => {
    const rec = db.kols.find(x => x.id === kolId);
    rec.statusId = picked;
    rec.followUpAt = dateEl.value || '';
    rec.followUpNote = el.querySelector('#fu_note').value.trim();
    stamp(rec); save(); closeModal(); render();
    toast(rec.followUpAt ? 'Đã hẹn liên hệ lại ' + fmtDate(rec.followUpAt) : 'Đã lưu tình trạng');
  });
}

/* ============================================================
   MẪU TIN NHẮN
   ============================================================ */
function templateForm(t){
  const isNew = !t;
  t = t || {name:'', cat:'hello', body:''};
  const box = formModal({
    title: isNew ? 'Thêm mẫu tin nhắn' : 'Sửa mẫu tin nhắn',
    wide: true,
    values: t,
    fields: [
      {k:'name', l:'Tên mẫu', t:'text', req:true, half:true, ph:'vd Nhắc hạn lên clip'},
      {k:'cat',  l:'Nhóm', t:'select', half:true,
        opts: Object.entries(TPL_CATS).map(([k2,v]) => [k2, v])},
      {k:'body', l:'Nội dung', t:'textarea', rows:10,
        ph:'Chào {ten}, mình gửi bạn {sanpham} nhé…'}
    ],
    extra: `<div class="sec sm">Chỗ trống điền được<span class="ln"></span></div>
      <div class="varlist">` + TPL_VARS.map(v =>
        `<button type="button" class="varchip" data-var="${v.k}">{${v.k}}<i>${esc(v.l)}</i></button>`).join('') +
      `</div><div class="hint">Bấm để chèn vào ô nội dung ngay chỗ con trỏ. Chỗ nào không có dữ liệu
       thì app để nguyên <code>{…}</code> cho bạn thấy mà điền tay.</div>`,
    onSave(v){
      if (!v.name){ toast('Chưa nhập tên mẫu'); return false; }
      if (!v.body.trim()){ toast('Mẫu chưa có nội dung'); return false; }
      const rec = isNew ? stamp({order: templates().length}) : db.templates.find(x => x.id === t.id);
      Object.assign(rec, v); stamp(rec);
      if (isNew) db.templates.push(rec);
      ensure(); save();
    },
    onDelete: isNew ? null : () => {
      if (!confirm(`Xoá mẫu "${t.name}"?`)) return false;
      const rec = db.templates.find(x => x.id === t.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });

  /* chèn chỗ trống vào ô nội dung tại đúng vị trí con trỏ */
  const ta = box.querySelector('[data-f="body"]');
  box.querySelectorAll('[data-var]').forEach(b => b.addEventListener('click', () => {
    const tag = '{' + b.dataset.var + '}';
    const at = ta.selectionStart ?? ta.value.length;
    ta.value = ta.value.slice(0, at) + tag + ta.value.slice(ta.selectionEnd ?? at);
    ta.focus();
    ta.setSelectionRange(at + tag.length, at + tag.length);
  }));
}

/* Chọn mẫu + chọn booking để lấy tên sản phẩm, rồi xem bản đã điền.
   kolId để trống nghĩa là mở từ tab Tài nguyên: khi đó chọn KOC trước. */
function messageModal(o){
  o = o || {};
  const ks = kols().filter(k => k.flag !== 'blacklist');
  const ts = templates();
  if (!ts.length){ toast('Chưa có mẫu nào — tạo trong Tài nguyên › Mẫu tin nhắn'); ui.resTab='templates'; go('resources'); return; }
  if (!ks.length){ toast('Chưa có KOC nào'); return; }

  const el = openModal('Soạn tin nhắn',
    `<div class="form msgpick">
      <div class="fld half"><label for="m_kol">Gửi cho</label>
        <select class="inp" id="m_kol">${ks.map(k =>
          `<option value="${k.id}" ${k.id === o.kolId ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></div>
      <div class="fld half"><label for="m_tpl">Mẫu</label>
        <select class="inp" id="m_tpl">${ts.map(t =>
          `<option value="${t.id}" ${t.id === o.tplId ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
      <div class="fld"><label for="m_bk">Lấy sản phẩm / giá / hạn từ booking</label>
        <select class="inp" id="m_bk"></select></div>
    </div>
    <div class="sec sm">Nội dung<span class="ln"></span></div>
    <textarea class="inp msgout" id="m_out" rows="11"></textarea>
    <div class="hint" id="m_miss"></div>`,
    `<div class="btns end"><div class="grow"></div>
      <button class="btn sm" data-act="closem">Đóng</button>
      <button class="btn pri" id="m_copy">Chép tin nhắn</button></div>`, true);

  const kolSel = el.querySelector('#m_kol'), tplSel = el.querySelector('#m_tpl');
  const bkSel  = el.querySelector('#m_bk'),  out = el.querySelector('#m_out');
  const miss   = el.querySelector('#m_miss');

  function fillBookings(){
    const list = bookingsOf(kolSel.value)
      .sort((a,b) => (b.dates.contact || '').localeCompare(a.dates.contact || ''));
    bkSel.innerHTML = `<option value="">— không gắn booking nào —</option>` + list.map(b =>
      `<option value="${b.id}" ${b.id === o.bookingId ? 'selected' : ''}>${
        esc((bookingProduct(b) || 'chưa ghi sản phẩm') + ' · ' + STAGE[b.stage].label)}</option>`).join('');
    /* Có đúng một booking đang chạy thì chọn sẵn — đó gần như luôn là
       cái bạn đang định nhắn về. */
    if (!bkSel.value){
      const live = list.filter(b => LIVE_STAGES.includes(b.stage));
      if (live.length === 1) bkSel.value = live[0].id;
    }
  }
  function draw(){
    const t = templateOf(tplSel.value);
    const ctx = tplContext(kolSel.value, bkSel.value);
    out.value = fillTemplate(t ? t.body : '', ctx);
    const m = missingVars(out.value);
    miss.innerHTML = m.length
      ? '<span class="bad">Chưa điền được: ' + m.map(k => '{' + k + '}').join(', ') +
        '</span> — sửa thẳng trong ô trên trước khi chép.'
      : 'Đã điền đủ. Sửa thêm trong ô trên cũng được, bản gốc của mẫu không đổi.';
  }
  kolSel.addEventListener('change', () => { fillBookings(); draw(); });
  bkSel.addEventListener('change', draw);
  tplSel.addEventListener('change', draw);
  el.querySelector('#m_copy').addEventListener('click', () => copyText(out.value));
  fillBookings(); draw();
}

/* Chép vào bộ nhớ tạm. navigator.clipboard chỉ chạy trên https hoặc
   localhost, nên vẫn phải giữ đường lui cũ. */
function copyText(text, msg = 'Đã chép tin nhắn'){
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;top:-1000px';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch(e){}
    ta.remove();
    toast(ok ? msg : 'Không chép được — bạn bôi đen rồi chép tay nhé');
  };
  if (navigator.clipboard && window.isSecureContext){
    navigator.clipboard.writeText(text).then(() => toast(msg), fallback);
  } else fallback();
}

/* ============================================================
   NHẮC QUA TELEGRAM
   ============================================================ */
/* Hai thẻ ở Cài đặt đọc cấu hình từ máy chủ chứ không nằm trong db, nên chúng
   chỉ có dữ liệu nếu ai đó đã gọi loadTg/loadUsers. Có bao nhiêu đường vào app
   là bấy nhiêu chỗ phải nhớ gọi, và quên một đường thì thẻ đứng im mãi ở dòng
   "đang đọc…" — đúng lỗi vừa gặp: đường đăng nhập qua màn khoá thiếu loadUsers.
   Chốt chặn: mở Cài đặt mà chưa ai hỏi thì hỏi ngay tại đây. Cờ asked bật ngay
   khi bắt đầu hỏi nên máy chủ đang lỗi cũng chỉ hỏi đúng một lần, không quay
   vòng render → hỏi → render. */
const cfgAsked = {tg:false, users:false, stats:false, ing:false};
function ensureSettingsCfg(){
  if (!Server.authed() || !isOwner()) return;
  if (!cfgAsked.tg)    loadTg(true);
  if (!cfgAsked.users) loadUsers(true);
  if (!cfgAsked.stats) loadStats(true);
  if (!cfgAsked.ing)   loadIng();
}

/* ============================================================
   THEO DÕI ĐỐI THỦ — nạp từ máy chủ (xem `rv` trong js/state.js)

   Cùng khuôn với các thẻ Cài đặt: trang mở ra mà chưa hỏi thì hỏi, cờ
   `asked` bật ngay lúc bắt đầu hỏi nên máy chủ lỗi cũng chỉ hỏi một lần,
   không quay vòng render → hỏi → render.
   ============================================================ */
function rvCurKw(){
  const ks = rvKws();
  return ks.find(k => k.id === ui.rvKw) || ks.find(k => !k.off && k.n) || ks.find(k => !k.off) || ks[0] || null;
}
/* Gợi ý nâng ROAS mục tiêu (adTg ở js/state.js). Hỏi ở mọi lần vẽ nhưng chỉ
   thật sự gọi máy chủ khi chưa có hoặc đã quá AD_TG_PHUT phút — số quảng cáo
   chỉ về mỗi sáng một lần. Có thì vẽ lại để trang Hôm nay và số đếm cạnh mục
   Hôm nay hiện ra; lỗi thì im lặng, lần sau hỏi lại. */
const AD_TG_PHUT = 30;
/* ⏰ Việc "Quét đối thủ" cho trang Hôm nay — hỏi máy chủ nửa giờ một lần */
/* 🛡 Thay đổi của nhân viên: đọc khi chủ mở Cài đặt */
function ensureRev(force){
  if (!window.Server || !Server.authed() || !isOwner() || route.page !== 'settings') return;
  if (revV.busy || (!force && (revV.rows !== null || revV.err))) return;
  revV.busy = true;
  Server.revList(revV.days).then(r => { revV.rows = r.rows || []; revV.err = ''; })
    .catch(e => { revV.err = e.message || 'lỗi không rõ'; })
    .finally(() => { revV.busy = false; if (route.page === 'settings') renderNen(); });
}
function ensureRvNhac(){
  if (!window.Server || !Server.authed() || !may('rival')) return;
  if (rvNhacV.busy || (rvNhacV.luc && Date.now() - rvNhacV.luc < AD_TG_PHUT * 6e4)) return;
  rvNhacV.busy = true; rvNhacV.luc = Date.now();
  Server.rvNhac().then(r => {
    const cu = JSON.stringify(rvNhacV.tasks || []);
    rvNhacV.tasks = Array.isArray(r.tasks) ? r.tasks : [];
    if (JSON.stringify(rvNhacV.tasks) !== cu) renderNen();
  }).catch(() => { rvNhacV.luc = Date.now() - (AD_TG_PHUT - 2) * 6e4; })
    .finally(() => { rvNhacV.busy = false; });
}
function ensureAdTg(){
  if (!window.Server || !Server.authed() || !(may('adreport') || may('ads'))) return;
  if (adTg.busy || (adTg.luc && Date.now() - adTg.luc < AD_TG_PHUT * 6e4)) return;
  adTg.busy = true; adTg.luc = Date.now();
  Server.adTgUp().then(r => {
    const cu = JSON.stringify(adTg.tasks || []);
    adTg.tasks = Array.isArray(r.tasks) ? r.tasks : [];
    adTg.busy = false;
    if (JSON.stringify(adTg.tasks) !== cu) renderNen();
  }).catch(() => {
    /* hỏng (mất mạng, máy chủ bận): thử lại sau 2 phút chứ không đợi đủ nửa giờ */
    adTg.busy = false; adTg.luc = Date.now() - (AD_TG_PHUT - 2) * 6e4;
  });
}
/* Mở Radar ở đúng một chiến dịch. Radar là trang riêng trong khung (iframe)
   nên gửi qua sessionStorage: khung đang mở thì gọi nó đọc ngay, chưa mở thì
   lúc tải xong nó tự đọc (xem __radarMo trong radar.html). */
function radarMo(shop, cid){
  try { sessionStorage.setItem('kolhub.radar.mo', JSON.stringify({shop, cid})); } catch(e){}
  ui.adTab = 'radar';
  go('adreport');
  setTimeout(() => {
    /* Khung để lâu quá RADAR_CU_PHUT thì radarBox() vừa cho nó tải lại — đừng
       gọi vào trang cũ đang bị gỡ (nó sẽ đọc mất lời nhắn); trang mới tải xong
       tự đọc. */
    try { const w = document.querySelector('#radarbox iframe').contentWindow;
          if (w.__radarMo && w.radarLuc && Date.now() - w.radarLuc <= RADAR_CU_PHUT * 6e4) w.__radarMo(); } catch(e){}
  }, 200);
}
/* Bot giờ: hỏi máy chủ khi mở mục này; để mở lâu thì cứ 3 phút hỏi lại
   (bot chỉnh ROAS theo giờ, số cũ vài phút là đã lệch) */
const BOT_CU_PHUT = 3;
/* Hộp chi tiết chiến dịch đang mở: vẽ lại khi bấm dừng/chạy hoặc khi số mới về */
function botVeLaiCamp(){
  $$('#modals .modal').forEach(m => { if (m.dataset.bc) m.querySelector('.mbody').innerHTML = botCampHtml(m.dataset.bc); });
  $$('#modals .modal').forEach(m => { if (m.dataset.ba) m.querySelector('.mbody').innerHTML = botAdHtml(m.dataset.ba); });
}
/* Hộp một quảng cáo đang mở (key "shop|cid"): vẽ lại khi đổi tab hoặc số 🔬 vừa về */
function botVeLaiAd(key){
  $$('#modals .modal').forEach(m => { if (m.dataset.ba === key) m.querySelector('.mbody').innerHTML = botAdHtml(key); });
}
/* 📘 Hướng dẫn: mở hộp, hoặc đổi sản phẩm ví dụ ngay trong hộp đang mở */
function botGuideOpen(key){
  const d = botv.data; if (!d) return;
  const m = [...$$('#modals .modal')].find(x => x.dataset.bg);
  if (m){ m.querySelector('.mbody').innerHTML = botGuideHtml(d, key); return; }
  const el = openModal('📘 Bot ROAS theo giờ hoạt động thế nào?', botGuideHtml(d, key), '', true);
  el.dataset.bg = '1';
}
function botSetupOpen(){
  const d = botv.data; if (!d) return;
  openModal('Cài đặt từng sản phẩm', botSetupBody(d),
    `<div class="btns end"><div class="grow"></div><button class="btn sm" data-act="closem">Huỷ</button>
     <button class="btn pri" data-act="botsetupsave">Lưu</button></div>`, true);
}
 /* Bot giờ mở được ở hai chỗ: trang riêng trên menu bên, và tab con trong Báo cáo Ads */
const botDangMo = () => route.page === 'botgio' || (route.page === 'adreport' && adReportTab() === 'bot');
function ensureBot(lamMoi){
  if (!botDangMo() || !window.Server || !Server.authed() || !may('botgio')) return;
  if (botv.busy || (!lamMoi && botv.luc && Date.now() - botv.luc < BOT_CU_PHUT * 6e4)) return;
  botv.busy = true; botv.luc = Date.now();
  Server.botView().then(r => { botv.data = r; botv.err = ''; botVeLaiCamp(); })
    .catch(e => { botv.err = e.message || 'lỗi không rõ'; })
    .finally(() => { botv.busy = false; if (botDangMo()) renderNen(); });
}
setInterval(() => { if (botDangMo() && !document.hidden) ensureBot(); }, 60e3);
/* 📈 Tổng quan QC: số ngày chỉ đổi mỗi sáng một lần — 15 phút hỏi lại là thừa đủ */
const AT_CU_PHUT = 15;
/* Số quảng cáo theo ngày, cộng cả gian hàng — Tổng quan và Tổng quan QC, 10 phút hỏi lại */
function ensureAdn(lamMoi){
  if ((route.page !== 'dash' && route.page !== 'adtong') || !window.Server || !Server.authed() || !adnDuoc()) return;
  if (adn.busy || (!lamMoi && adn.luc && Date.now() - adn.luc < 10 * 6e4)) return;
  adn.busy = true; adn.luc = Date.now();
  Server.adNgay().then(r => { adn.data = r; adn.err = ''; })
    .catch(e => { adn.err = e.message || 'lỗi không rõ'; adn.luc = Date.now() - 8 * 6e4; })
    .finally(() => { adn.busy = false; if (route.page === 'dash' || route.page === 'adtong') renderNen(); });
}
/* 🩺 Tình trạng những thứ tự chạy — chủ, trang Hôm nay, 5 phút hỏi lại */
function ensureTt(){
  if (route.page !== 'today' || !window.Server || !Server.authed() || !isOwner()) return;
  if (ttv.busy || (ttv.luc && Date.now() - ttv.luc < 5 * 6e4)) return;
  ttv.busy = true; ttv.luc = Date.now();
  Server.tinhTrang().then(r => {
    const cu = JSON.stringify(ttv.ds); ttv.ds = Array.isArray(r.ds) ? r.ds : [];
    if (JSON.stringify(ttv.ds) !== cu && route.page === 'today') renderNen();
  }).catch(() => {}).finally(() => { ttv.busy = false; });
}
function ensureAdTong(lamMoi){
  if (route.page !== 'adtong' || !window.Server || !Server.authed() || !may('adtong')) return;
  if (atv.busy || (!lamMoi && atv.luc && Date.now() - atv.luc < AT_CU_PHUT * 6e4)) return;
  atv.busy = true; atv.luc = Date.now();
  Server.adRadar().then(r => { atv.data = r; atv.err = ''; })
    .catch(e => { atv.err = e.message || 'lỗi không rõ'; })
    .finally(() => { atv.busy = false; if (route.page === 'adtong') renderNen(); });
}
/* ⚡ Flash Sale: VPS gửi đề xuất mỗi chiều + danh sách mỗi giờ → 5 phút hỏi lại là đủ */
function ensureFs(lamMoi){
  if (route.page !== 'fsale' || !window.Server || !Server.authed() || !may('botgio')) return;
  if (fsv.busy || (!lamMoi && fsv.luc && Date.now() - fsv.luc < 5 * 6e4)) return;
  fsv.busy = true; fsv.luc = Date.now();
  Server.fsView().then(r => { fsv.data = r; fsv.err = ''; })
    .catch(e => { fsv.err = e.message || 'lỗi không rõ'; })
    .finally(() => { fsv.busy = false; if (route.page === 'fsale') renderNen(); });
}
/* Hộp chi tiết một chiến dịch: biểu đồ + mốc cải tiến, nằm riêng ngoài bảng cho dễ đọc */
function atMoChiTiet(key){
  if (!atv.data) return;
  const m = openModal('Chi tiết sản phẩm', atDetailHtml(key), '', true);
  m.dataset.at = key;
  m.querySelector('.mbox').classList.add('at-mbox');
}
function atVeLaiChiTiet(key){
  const m = [...$$('#modals .modal')].find(x => x.dataset.at === key);
  if (m) m.querySelector('.mbody').innerHTML = atDetailHtml(key);
}
const RV_CU_PHUT = 10;      // mở lại trang sau chừng này phút thì hỏi lại máy chủ
function ensureRival(){
  if (!window.Server || !Server.authed() || !may('rival')) return;
  /* Thẻ Gian hàng đối thủ: một lần hỏi lấy hết (ít gian hàng, mỗi cái vài sản phẩm) */
  if (ui.rvTab === 'shop'){
    if (!rv.shBusy && (!rv.shLuc || Date.now() - rv.shLuc > RV_CU_PHUT * 6e4)) loadRivalShops();
    return;
  }
  /* Tác vụ quét gửi số vào máy chủ lúc app đang mở — số trong `rv` cũ dần mà
     không ai hay. Quá RV_CU_PHUT phút thì hỏi lại; vẫn vẽ số cũ trong lúc chờ. */
  if (rv.asked && !rv.busy && rv.luc && Date.now() - rv.luc > RV_CU_PHUT * 6e4) return void loadRival(true);
  if (!rv.asked) return void loadRival();
  const k = rvCurKw();
  if (k && !rv.scans[k.id] && !rv.busy) loadRivalScans(k.id);
}
async function loadRivalShops(){
  rv.shBusy = true; rv.shLuc = Date.now();
  try { const r = await Server.rivalShops(); rv.shops = r.shops || []; rv.shHan = r.han || null;
        Object.assign(rv.sp, r.sp || {}); rv.shErr = ''; }
  catch(e){ rv.shErr = e.message || 'lỗi không rõ'; }
  rv.shBusy = false;
  if (route.page === 'rival') render();
}
async function loadRival(lamMoi){
  rv.asked = true; rv.busy = true; rv.luc = Date.now();
  try { rv.state = await Server.rivalState(); rv.err = ''; }
  catch(e){ rv.err = e.message || 'lỗi không rõ'; }
  rv.busy = false;
  const k = rvCurKw();
  /* làm mới: từ khoá đang xem hỏi lại ngay (số cũ vẫn hiện tới khi có số mới),
     các từ khoá khác bỏ bản đã giữ để lần mở tới hỏi lại */
  if (lamMoi) Object.keys(rv.scans).forEach(id => { if (!k || id !== k.id){ delete rv.scans[id]; delete rv.vols[id]; } });
  if (k && (lamMoi || !rv.scans[k.id])) await loadRivalScans(k.id, true);
  if (route.page === 'rival') render();
}
async function loadRivalScans(kwId, im){
  rv.busy = true;
  try { const r = await Server.rivalScans(kwId); rv.scans[kwId] = r.scans || []; rv.vols[kwId] = r.vols || [];
        Object.assign(rv.sp, r.sp || {}); rv.err = ''; }
  catch(e){ rv.err = e.message || 'lỗi không rõ'; rv.scans[kwId] = rv.scans[kwId] || []; }
  rv.busy = false;
  if (!im && route.page === 'rival') render();
}
/* Bản chụp đang xem và bản ngay trước nó của từ khoá đang chọn */
function rvView(){
  const kw = rvCurKw();
  const ds = kw ? (rv.scans[kw.id] || []) : [];
  const i = Math.max(0, ds.findIndex(s => s.date === ui.rvDate));
  const cur = ds[i] || null;
  /* Lượt tìm kiếm: lấy dòng gần nhất không muộn hơn bản chụp đang xem, và
     dòng ngay trước nó để so. Hai trang Metric quét riêng nên ngày có thể lệch. */
  const vs = kw ? (rv.vols[kw.id] || []) : [];
  const j = cur ? vs.findIndex(v => v.date <= cur.date) : -1;
  return {kw, ds, cur, prev: ds[i + 1] || null, cmp: cur ? rvCompare(cur, ds[i + 1] || null, i > 0 ? ds[i - 1] : null) : null,
          vol: j >= 0 ? vs[j] : null, volPrev: j >= 0 ? vs[j + 1] || null : null, vols: vs};
}
function rvKwForm(id, goiY){
  const cu = id ? rvKwOf(id) : null;
  formModal({
    title: cu ? 'Sửa từ khoá theo dõi' : 'Thêm từ khoá theo dõi',
    values: cu ? Object.assign({}, cu, {every: String(rvEvery(cu)), up: cu.up || ''})
               : {kw: goiY || '', kind:'main', note:'', off:false, every:'7', up:''},
    fields: [
      {k:'kw', l:'Từ khoá', t:'text', req:true, ph:'vd gôm xịt tóc · gôm Roug · gôm Roug trắng'},
      {k:'kind', l:'Cấp', t:'select', half:true, opts: Object.entries(RV_KINDS)},
      /* Chỉ từ khoá chính và tên hãng làm cấp trên được. Máy chủ kiểm lại (rvKwUp):
         cấp trên phải CAO hơn — chọn sai thì từ khoá này đứng riêng. */
      {k:'up', l:'Thuộc', t:'select', half:true, opts: [['', '— đứng riêng —']].concat(
        rvKws().filter(k => k.kind !== 'sp' && (!cu || k.id !== cu.id))
          .sort((a, b) => RV_CAP[a.kind] - RV_CAP[b.kind] || a.kw.localeCompare(b.kw, 'vi'))
          .map(k => [k.id, (k.kind === 'main' ? 'Chính · ' : 'Hãng · ') + k.kw]))},
      {k:'every', l:'Quét', t:'select', half:true, opts: Object.entries(RV_TAN)},
      {k:'off', l:'Trạng thái', t:'check', half:true, ph:'Tạm ngừng quét'},
      {k:'note', l:'Ghi chú', t:'text', ph:'vd sản phẩm của mình ứng với từ khoá này'}
    ],
    extra: `<div class="dim" style="margin-top:10px">${cu ? '' : 'Gõ đúng như bạn sẽ tìm trên Metric. '}Mỗi lần quét một từ khoá tốn
      1 lượt phân tích Metric. Tác vụ quét chạy mỗi tuần nhưng chỉ quét từ khoá đã tới hạn: "Mỗi tháng" thì cứ 4 đợt
      mới quét một lần, đỡ 3 lượt so với "Mỗi tuần". Từ khoá ít biến động (từ khoá sản phẩm, từ khoá ngách) nên để
      thưa.</div>
      <div class="dim" style="margin-top:6px"><b>Ba cấp:</b> từ khoá chính ("gôm xịt tóc") → tên hãng ("gôm Roug", thuộc
      "gôm xịt tóc") → tên sản phẩm ("gôm Roug trắng", thuộc "gôm Roug"). Ô <b>Thuộc</b> để gom từ khoá con dưới từ khoá
      cha cho dễ theo dõi — bỏ trống cũng được.</div>`,
    async onSave(v){
      if (!String(v.kw || '').trim()){ toast('Gõ từ khoá'); return false; }
      const up = v.kind === 'main' ? '' : v.up || '', cha = rvKwOf(up);
      if (cha && RV_CAP[cha.kind] >= RV_CAP[v.kind]){
        toast(RV_KINDS[v.kind] + ' không thuộc được "' + cha.kw + '" (' + RV_KINDS[cha.kind].toLowerCase() + ') — cấp trên phải cao hơn'); return false; }
      const r = await Server.rivalKwSave({id: cu ? cu.id : '', kw: v.kw, kind: v.kind, up, note: v.note, off: !!v.off, every: +v.every || 7});
      if (!cu) ui.rvKw = r.id;
      await loadRival();
      toast(cu ? 'Đã lưu' : 'Đã thêm — lần quét tới sẽ có số');
    },
    onDelete: cu ? async () => {
      if (!confirm('Xoá từ khoá "' + cu.kw + '" cùng ' + cu.n + ' lần quét đã lưu? Không lấy lại được.')) return false;
      await Server.rivalKwDel(cu.id);
      delete rv.scans[cu.id]; delete rv.vols[cu.id]; ui.rvKw = '';
      await loadRival(); toast('Đã xoá');
    } : null
  });
}
/* Lịch sử một sản phẩm qua các lần quét của từ khoá đang xem */
function rvProdOpen(id){
  /* Nguồn lịch sử: các lần quét của từ khoá đang xem, hoặc (thẻ Gian hàng đối
     thủ) các lần quét của gian hàng có sản phẩm này — ở đó một lần quét gồm
     nhóm bán chạy (có hạng) rồi tới nhóm mới lên kệ (không có hạng). */
  let ds, ten;
  if (ui.rvTab === 'shop'){
    const sh = rvShops().find(x => x.scans.some(c => c.top.concat(c.new).some(y => y.id === id)) ||
                                   (x.deep || []).some(d => d.items.some(y => y.id === id)));
    if (!sh) return;
    /* Mỗi ngày quét: danh sách có hạng (lần quét sâu ngày đó nếu có, không thì
       5 sản phẩm của trang Theo dõi), rồi tới các sản phẩm mới lên kệ (không hạng). */
    const sau = new Map((sh.deep || []).map(d => [d.date, d]));
    const theo = new Map(sh.scans.map(c => [c.date, c]));
    ds = [...new Set([...sau.keys(), ...theo.keys()])].sort().reverse().map(d => {
      const c = theo.get(d), dp = sau.get(d);
      const top = dp ? dp.items : c ? c.top : [], co = new Set(top.map(y => y.id));
      return {date:d, at:(dp || c).at, nTop:top.length, items:top.concat(c ? c.new.filter(y => !co.has(y.id)) : [])};
    });
    ten = 'gian hàng ' + sh.name;
  } else {
    const v = rvView();
    if (!v.kw) return;
    ds = v.ds; ten = '"' + v.kw.kw + '"';
  }
  /* bu: lần quét bù — giá, ảnh bìa, tổng đã bán của nó là số hôm quét bù,
     không phải hồi đó, nên không đem so (xem rvLaBu) */
  const his = ds.map(s => { const i = s.items.findIndex(x => x.id === id);
                  return i < 0 ? null : Object.assign({date:s.date, rank:s.nTop != null && i >= s.nTop ? 0 : i + 1, bu:rvLaBu(s)}, s.items[i]); })
                .filter(Boolean);
  const x = his[0];
  if (!x) return;
  const mine = rvIsMine(x), danhDau = ((rv.state && rv.state.mine) || []).some(m => String(m.id) === String(x.sid));
  const sps = rv.sp[id] || [], sp = sps[0] || null, sum = rvSpSum(sp);
  const anh = sp && sp.imgs && sp.imgs.length ? sp.imgs : (x.img ? [x.img] : []);
  const bia = sp && sp.img ? sp.img : x.img;
  const g = sum && sum.re;
  const pc = v => v.toFixed(v < 10 && v % 1 ? 1 : 0).replace('.', ',') + '%';
  /* Ảnh chụp sản phẩm này để ghim vào bảng xây dựng (nút 📌 bên dưới) */
  rvPinSnap = bRefFrom(x, sp, sum);

  let h = `<div class="rv-ph">
      <div class="rv-big">${bia ? `<a href="${esc(rvImg(bia))}" target="_blank" rel="noopener noreferrer" title="Mở ảnh gốc">
          <img id="rvBig" src="${esc(rvImg(bia, 'md'))}" alt="" referrerpolicy="no-referrer"></a>` : ''}
        ${anh.length > 1 ? `<div class="rv-strip">${anh.map((a, i) =>
          `<img class="${i === 0 ? 'on' : ''}" data-act="rvimg" data-id="${esc(a)}" src="${esc(rvImg(a, 'tn'))}" alt="" referrerpolicy="no-referrer" loading="lazy">`).join('')}</div>` : ''}
        <div class="dim rv-bign">${anh.length > 1 ? anh.length + ' ảnh' + (sp && sp.video ? ' + video' : '') + ' · bấm ảnh nhỏ để xem, bấm ảnh lớn để mở ảnh gốc' : 'bấm ảnh để mở ảnh gốc'}</div>
      </div>
      <div class="grow">
        <div><b>${esc(x.n)}</b></div>
        <div class="dim" style="margin:4px 0">${esc(x.shop)}${x.mall ? ' · Mall' : ''}${x.brand ? ' · ' + esc(x.brand) : ''}${
          x.created ? ' · lên kệ ' + esc(fmtDate(x.created)) : ''}</div>
        ${g ? `<div class="rv-gcbox"><span class="l">Giá cuối sau voucher${sum.nhieuGia ? ' — phân loại rẻ nhất' : ''}</span>
            <b>${money(g.f)}</b><span class="s">giá gốc ${money(g.pb)} · giảm tổng ${pc(g.giam)}${g.n ? ' · ' + esc(g.n) : ''}</span></div>`
            : `<div>${money(x.p)}${x.pmin && x.pmin !== x.pmax ? ` <span class="dim">phân loại ${money(x.pmin)} – ${money(x.pmax)}</span>` : ''}</div>`}
        <div class="dim" style="margin-top:6px">Tổng đã bán ${x.sold.toLocaleString('vi-VN')} · tổng doanh số ${moneyShort(x.rev)}
          · ${x.ra ? x.ra.toFixed(1) + '★ ' : ''}${x.rc.toLocaleString('vi-VN')} đánh giá${sp && sp.liked ? ' · ' + sp.liked.toLocaleString('vi-VN') + ' lượt thích' : ''}</div>
        ${sp && sp.tags && sp.tags.length ? `<div class="chips" style="margin-top:8px">${sp.tags.map(t => `<span class="chip warn">${esc(t)}</span>`).join('')}</div>` : ''}
        <div class="btns" style="margin-top:10px">
          ${x.url ? `<a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Mở trên Shopee ↗</a>` : ''}
          ${may('build') ? `<button class="btn sm pri" data-act="bpin">📌 Ghim vào bảng xây dựng</button>` : ''}
          ${x.sid && isOwner() ? `<button class="btn sm" data-act="rvmine" data-id="${esc(x.sid)}" data-name="${esc(x.shop)}" data-on="${danhDau ? '' : '1'}">${
            danhDau ? 'Bỏ đánh dấu shop của mình' : mine ? '⭐ Shop của mình (trùng tên gian hàng)' : '⭐ Đây là shop của mình'}</button>` : ''}
        </div>
      </div></div>`;

  if (!sp || !g) h += `<div class="dim" style="margin-top:14px">Chưa có bảng giá chi tiết, voucher và phân loại: tác vụ quét chưa đọc trang Shopee của sản phẩm này
      (mỗi lần quét đọc ${RV_SHOW} sản phẩm đứng đầu của từng từ khoá, cùng sản phẩm bán chạy và mới lên kệ của từng gian hàng đối thủ).</div>`;
  else {
    /* ---- bảng "Chi tiết giá" của phân loại rẻ nhất — xếp y như hộp của Shopee ---- */
    const giamSp = g.pb - g.p;
    h += `<div class="sec sm">Chi tiết giá${g.n ? ' — ' + esc(g.n) : ''}<span class="ln"></span><span class="dim">đọc trên Shopee ngày ${esc(fmtDate(sp.date))}</span></div>
      <div class="rv-ctg">
        <div><span>Giá gốc</span><b>${money(g.pb)}</b></div>
        ${giamSp > 0 ? `<div><span>Giảm giá sản phẩm <i>${pc(giamSp / g.pb * 100)}</i></span><b class="am">−${money(giamSp)}</b></div>` : ''}
        ${g.parts.map(v => `<div><span>${esc(v.lab)}${v.code ? ' <code>' + esc(v.code) + '</code>' : ''} <i>${pc(g.p ? v.amt / g.p * 100 : 0)} giá bán</i>${
            v.moi ? ' <i>chỉ khách mới của shop</i>' : ''}</span><b class="am">−${money(v.amt)}</b></div>`).join('')}
        <div class="tot"><span>Giá cuối khách trả <i>giảm tổng ${pc(g.giam)}</i></span><b>${money(g.f)}</b></div>
      </div>`;

    /* ---- từng phân loại ---- */
    if (sum.n > 1 || (sum.rows[0] && sum.rows[0].n)){
      h += `<div class="sec sm">${sum.n} phân loại${sum.nOk < sum.n ? ' · ' + (sum.n - sum.nOk) + ' hết hàng' : ''}<span class="ln"></span>${
          (sp.tiers || []).length > 1 ? `<span class="dim">${sp.tiers.map(t => esc(t.n)).join(' × ')}</span>` : ''}</div>
        <div class="tblwrap"><table class="tbl sm rv-pl"><thead><tr><th>Phân loại</th><th class="r">Giá gốc</th><th class="r">Giá bán</th>
          <th class="r">Voucher</th><th class="r">Giá cuối</th><th class="r">Giảm tổng</th></tr></thead><tbody>${sum.rows.map(r => `<tr class="${r.ok ? '' : 'rv-het'} ${r === g ? 'rv-re' : ''}">
          <td>${esc(r.n || '(không phân loại)')}${r === g ? ' <span class="chip ok">rẻ nhất</span>' : ''}${r.def ? ' <span class="chip">Shopee hiện sẵn</span>' : ''}${
            r.ok ? '' : ' <span class="chip">hết hàng</span>'}</td>
          <td class="r">${r.pb !== r.p ? `<s>${money(r.pb)}</s>` : '<span class="dim">—</span>'}</td>
          <td class="r">${money(r.p)}</td>
          <td class="r">${r.v ? '−' + moneyShort(r.v) + ` <span class="dim">${pc(r.vPct)}</span>` : '<span class="dim">không đủ điều kiện</span>'}</td>
          <td class="r"><b>${money(r.f)}</b></td><td class="r">${pc(r.giam)}</td></tr>`).join('')}</tbody></table></div>
        <div class="dim" style="margin-top:6px">Giá cuối của phân loại "Shopee hiện sẵn" là đúng con số Shopee hiện. Các phân loại khác Hub tự tính theo điều kiện của
          từng voucher (đơn tối thiểu, mức giảm tối đa), mỗi đơn chỉ lấy một voucher shop — cái giảm nhiều nhất.</div>`;
    }

    /* ---- voucher shop đang phát ---- */
    const vs = sp.vouchers || [];
    if (vs.length)
      h += `<div class="sec sm">${vs.length} voucher shop đang phát<span class="ln"></span></div>
        <div class="rv-vs">${vs.map(v => `<div class="rv-v"><b>${v.coin ? 'Hoàn ' + rvPctTen(v.pct) + ' xu' + (v.cap ? ' tối đa ' + moneyShort(v.cap) : '')
              : v.val ? 'Giảm ' + money(v.val) : 'Giảm ' + rvPctTen(v.pct) + (v.cap ? ' tối đa ' + moneyShort(v.cap) : '')}</b>
            <span>${v.min ? 'đơn từ ' + money(v.min) : 'không cần đơn tối thiểu'}${
              !v.coin && v.val && v.min ? ' · bằng ' + pc(v.val / v.min * 100) + ' đơn tối thiểu' : ''}</span>
            <span class="dim">${v.code ? '<code>' + esc(v.code) + '</code> · ' : ''}${v.lab ? esc(v.lab) + ' · ' : ''}${
              v.coin || rvVoucherDung(v, sp) ? '' : '<b class="warn">chưa tính vào giá cuối: ' + (v.used >= 100 ? 'đã hết lượt' : 'chưa tới ngày dùng') + '</b> · '}đã dùng ${v.used}%${
              v.end ? ' · hết hạn ' + esc(fmtDate(new Date(v.end * 1000 + 7 * 36e5).toISOString().slice(0, 10))) : ''}</span></div>`).join('')}</div>`;

    /* ---- giá trên Shopee qua các lần đọc ---- */
    if (sps.length > 1){
      h += `<div class="sec sm">Giá trên Shopee qua các lần đọc<span class="ln"></span></div>
        <div class="tblwrap"><table class="tbl sm rv-his"><thead><tr><th>Ngày đọc</th><th class="r">Giá gốc</th><th class="r">Giá bán</th><th class="r">Voucher</th>
          <th class="r">Giá cuối</th><th class="r">Giảm tổng</th><th class="r">Phân loại</th><th class="r">Voucher shop</th></tr></thead><tbody>${sps.map((s, i) => {
          const a = rvSpSum(s).re, cu = sps[i + 1] ? rvSpSum(sps[i + 1]).re : null;
          if (!a) return '';
          const doi = (u, v) => cu && u !== v ? ' class="r rv-doi"' : ' class="r"';
          return `<tr><td>${esc(fmtDate(s.date))}</td><td${doi(a.pb, cu && cu.pb)}>${money(a.pb)}</td><td${doi(a.p, cu && cu.p)}>${money(a.p)}</td>
            <td${doi(a.v, cu && cu.v)}>${a.v ? '−' + moneyShort(a.v) : '—'}</td><td${doi(a.f, cu && cu.f)}><b>${money(a.f)}</b></td>
            <td class="r">${pc(a.giam)}</td><td${doi((s.models || []).length, sps[i + 1] && (sps[i + 1].models || []).length)}>${(s.models || []).length}</td>
            <td${doi((s.vouchers || []).length, sps[i + 1] && (sps[i + 1].vouchers || []).length)}>${(s.vouchers || []).length}</td></tr>`; }).join('')}</tbody></table></div>
        <div class="dim" style="margin-top:6px">Mỗi dòng là phân loại rẻ nhất còn hàng của ngày đó. Ô tô vàng là chỗ vừa đổi so với lần đọc trước.</div>`;
    }
  }

  /* ---- mô tả (chữ + ảnh chèn trong mô tả) — tải riêng, điền vào sau ---- */
  h += `<div id="rvDesc" data-id="${esc(id)}"></div>`;

  /* ---- ảnh bìa qua các lần quét: chỉ hiện khi đã từng đổi ---- */
  const biaCu = [];
  his.filter(r => !r.bu).reverse().forEach(r => { if (r.img && (!biaCu.length || biaCu[biaCu.length - 1].img !== r.img)) biaCu.push({img:r.img, date:r.date}); });
  if (biaCu.length > 1)
    h += `<div class="sec sm">Ảnh bìa đã đổi ${biaCu.length - 1} lần<span class="ln"></span></div>
      <div class="rv-bias">${biaCu.reverse().map((b, i) => `<a href="${esc(rvImg(b.img))}" target="_blank" rel="noopener noreferrer">
        <img src="${esc(rvImg(b.img, 'md'))}" alt="" referrerpolicy="no-referrer" loading="lazy"><span>${i === 0 ? 'đang dùng · ' : ''}từ ${esc(fmtDate(b.date))}</span></a>`).join('')}</div>`;

  h += `<div class="sec sm">Qua các lần quét Metric — ${esc(ten)}<span class="ln"></span></div>
    <div class="tblwrap"><table class="tbl sm rv-his"><thead><tr><th>Ngày quét</th><th class="c">Hạng</th><th class="r">Giá bán</th>
      <th class="r">Phân loại</th><th class="r">Doanh số kỳ</th><th class="r">Lượt bán kỳ</th><th class="r">Tổng đã bán</th><th>Ảnh bìa</th></tr></thead><tbody>`;
  his.forEach((r, i) => {
    const sau = his[i + 1];                    // lần quét cũ hơn
    const soDuoc = sau && !r.bu && !sau.bu;    // giá / ảnh / tổng đã bán chỉ so giữa hai lần quét thật
    const doi = (a, b) => soDuoc && a !== b ? ' class="r rv-doi"' : ' class="r"';
    h += `<tr><td>${esc(fmtDate(r.date))}${r.bu ? ' <span class="rv-chua">bù</span>' : ''}</td><td class="c">${r.rank ? '<b>' + r.rank + '</b>' : '<span class="dim" title="chưa vào nhóm bán chạy nhất của shop">—</span>'}</td>
      <td${doi(r.p, sau && sau.p)}>${money(r.p)}</td>
      <td${doi(r.pmin + '-' + r.pmax, sau && sau.pmin + '-' + sau.pmax)}>${moneyShort(r.pmin)} – ${moneyShort(r.pmax)}</td>
      <td class="r">${moneyShort(r.r)}</td><td class="r">${r.o.toLocaleString('vi-VN')}</td>
      <td class="r">${r.sold.toLocaleString('vi-VN')}${soDuoc && r.sold >= sau.sold ? ` <span class="dim">+${(r.sold - sau.sold).toLocaleString('vi-VN')}</span>` : ''}</td>
      <td>${r.img && (!soDuoc || sau.img !== r.img) ? `<img class="rv-tn" src="${esc(rvThumb(r.img))}" alt="" referrerpolicy="no-referrer" loading="lazy">${
        soDuoc ? ' <span class="chip acc">ảnh mới</span>' : ''}` : '<span class="dim">như cũ</span>'}</td></tr>`;
  });
  h += `</tbody></table></div>
    <div class="dim" style="margin-top:8px">Ô tô vàng là chỗ vừa đổi so với lần quét trước đó. Số nhỏ cạnh "Tổng đã bán" là phần bán thêm giữa hai lần quét.</div>`;
  openModal('Đối thủ', h, `<div class="btns end"><div class="grow"></div><button class="btn sm" data-act="closem">Đóng</button></div>`, true);
  rvDescFill(id);
}
async function rvDescFill(id){
  const o = () => { const e = document.getElementById('rvDesc'); return e && e.dataset.id === id ? e : null; };
  try { await loadDescs([id]); }
  catch(e){ const el = o(); if (el) el.innerHTML = `<div class="dim" style="margin-top:14px">Không tải được mô tả: ${esc(e.message || e)}</div>`; return; }
  const el = o(), d = rv.desc[id];
  if (!el) return;
  /* ghim lúc này thì bản chụp mang theo cả mô tả */
  if (d && rvPinSnap && rvPinSnap.id === id) Object.assign(rvPinSnap, {dimgs: d.dimgs.slice(0, 40), desc: d.desc, dAt: d.date});
  const sp = (rv.sp[id] || [])[0];
  el.innerHTML = d ? rvDescHtml(d, `<button class="btn sm" data-act="dzip" data-id="rv|${esc(id)}">⬇ Tải hết ảnh (zip)</button>`)
    : sp ? `<div class="dim" style="margin-top:14px">Chưa có mô tả: lần đọc trang Shopee gần nhất (${esc(fmtDate(sp.date))}) chưa lấy mô tả — từ lần quét tới sẽ có, kể cả ảnh chèn trong mô tả.</div>
      ${(sp.imgs || []).length ? `<div class="btns" style="margin-top:6px"><button class="btn sm" data-act="dzip" data-id="rv|${esc(id)}">⬇ Tải ${sp.imgs.length} ảnh sản phẩm (zip)</button></div>` : ''}` : '';
}
/* Nút "⬇ Tải hết ảnh": rv|mã (hộp chi tiết đối thủ), ref|bảng|đối thủ, refs|bảng (cả bảng) */
async function anhZip(key, el){
  const [k, a, c] = String(key).split('|');
  let ten = '', sps = [];
  const goi = (r, thu) => ({thu, n: r.n, shop: r.shop, url: r.url, imgs: (r.imgs || []).length ? r.imgs : r.img ? [r.img] : [], dimgs: r.dimgs || [], desc: r.desc || ''});
  if (k === 'rv'){
    const sp = (rv.sp[a] || [])[0], d = rv.desc[a];
    if (!sp) return toast('Chưa có bản chụp trang Shopee của sản phẩm này.');
    sps = [goi({n: sp.n, shop: sp.shop, url: 'https://shopee.vn/product/' + sp.sid + '/' + sp.id, imgs: sp.imgs, img: sp.img,
                dimgs: d ? d.dimgs : [], desc: d ? d.desc : ''}, '')];
    ten = (sp.shop ? sp.shop + ' - ' : '') + cut(sp.n, 40);
  } else {
    const b = buildOf(a);
    if (!b) return;
    const rs = (b.refs || []).filter(r => k === 'refs' || r.id === c);
    sps = rs.map(r => goi(r, k === 'refs' ? (r.shop ? r.shop + ' - ' : '') + cut(r.n, 40) : '')).filter(p => p.imgs.length || p.dimgs.length);
    ten = k === 'refs' ? 'Doi thu - ' + b.name : (rs[0] && rs[0].shop ? rs[0].shop + ' - ' : '') + cut(rs[0] ? rs[0].n : '', 40);
  }
  const cu = el ? el.textContent : '';
  if (el){ if (el.disabled) return; el.disabled = true; }
  try {
    const r = await taiAnhZip(ten, sps, (x, n) => { if (el) el.textContent = 'Đang tải ' + x + '/' + n + '…'; });
    toast('Đã tải ' + r.n + ' ảnh' + (r.hong ? ' — ' + r.hong + ' ảnh không tải được' : ''));
  } catch(e){ toast(e.message || String(e)); }
  if (el){ el.disabled = false; el.textContent = cu; }
}

/* Thiết bị gửi số liệu quảng cáo tự động — xem thẻ ingestCard() */
async function loadIng(){
  if (!Server.authed() || !isOwner()) return;
  cfgAsked.ing = true;
  try { ingCfg = await Server.ingestList(); cfgErr.ing = ''; }
  catch(e){ cfgErr.ing = e.message || 'lỗi không rõ'; }
  if (route.page === 'settings') render();
}
async function ingAct(id, act, xong){
  try { await Server.ingestSet(id, act); toast(xong); }
  catch(e){ toast('Không làm được: ' + (e.message || e)); }
  loadIng();
}

/* Máy chủ đang để file dữ liệu ở đâu. Xem js/views.js → thẻ "Máy chủ & dữ liệu". */
async function loadStats(silent){
  if (!Server.authed() || !isOwner()) return;
  cfgAsked.stats = true;
  try {
    statsCfg = await Server.stats();
    cfgErr.stats = '';
    if (!silent || route.page === 'settings') render();
  } catch(e){
    cfgErr.stats = e.message || 'lỗi không rõ';
    if (route.page === 'settings') render();
  }
}

async function loadTg(silent){
  if (!Server.authed() || !isOwner()) return;
  cfgAsked.tg = true;
  try {
    tgCfg = await Server.tgGet();
    cfgErr.tg = '';
    /* màn Cài đặt đang mở thì phải vẽ lại, nếu không nó đứng mãi ở
       dòng "đang đọc cấu hình…" */
    if (!silent || route.page === 'settings') render();
  } catch(e){
    cfgErr.tg = e.message || 'lỗi không rõ';
    if (!silent) toast('Không đọc được cấu hình Telegram: ' + e.message);
    if (route.page === 'settings') render();
  }
}

/* ============================================================
   TÀI KHOẢN
   ============================================================ */
/* Danh sách TÊN tài khoản, để giao việc cho một người cụ thể.

   Tách khỏi loadUsers vì loadUsers chỉ chủ mới gọi được (nó kèm quyền, vai
   trò, số máy đang đăng nhập). Nhân viên cũng phải giao được việc, mà giao
   thì phải biết trong nhà có những ai — nên có một đường riêng chỉ trả về
   id và tên.

   Đọc một lần rồi giữ trong bộ nhớ. Không đọc được cũng không sao: form sẽ
   cho gõ tay tên người phụ trách. */
let nameCfg = null, nameAsked = false;
async function loadNames(){
  if (nameCfg || nameAsked || !Server.authed()) return nameCfg;
  nameAsked = true;
  try { nameCfg = (await Server.userNames()).users || []; }
  catch(e){ nameCfg = null; nameAsked = false; }
  return nameCfg;
}

/* Hoàn tác: máy chủ đưa từng dòng về bản trước lần sửa đầu trong số được chọn,
   rồi kéo về ngay để màn hình đổi theo. */
async function revHoanTac(ids, by, ngay){
  if (!ids.length) return;
  if (!confirm(by ? `Hoàn tác ${ids.length} thay đổi của ${by} ngày ${fmtDate(ngay)}?\n\nCác mục đó trở về như trước khi ${by} sửa. Ai sửa thêm sau đó cũng bị đưa về theo. Bản đang có vẫn được giữ lại để bạn hoàn tác ngược nếu cần.`
                  : 'Hoàn tác thay đổi này? Mục đó trở về như trước khi nhân viên sửa. Bản đang có vẫn được giữ lại.')) return;
  try {
    const r = await Server.revUndo(ids);
    toast('Đã hoàn tác ' + r.n + ' mục');
    try { await Sync.run(true); } catch(e){}
    revV.rows = null; render(); ensureRev(true);
  } catch(e){ toast('Không hoàn tác được: ' + e.message); }
}
async function loadUsers(silent){
  if (!Server.authed() || !isOwner()) return;
  cfgAsked.users = true;
  try {
    const d = await Server.users();
    usersCfg = d.users || [];
    cfgErr.users = '';
    if (!silent || route.page === 'settings') render();
  } catch(e){
    /* KHÔNG để usersCfg = [] ở đây. Danh sách rỗng vẽ ra y hệt "chưa có tài
       khoản nào", trong khi thật ra là máy chủ không trả lời. */
    cfgErr.users = e.message || 'lỗi không rõ';
    if (!silent) toast('Không đọc được danh sách tài khoản: ' + e.message);
    if (route.page === 'settings') render();
  }
}

function userForm(u){
  const isNew = !u;
  u = u || {id:'', name:'', role:'staff', perms:[], disabled:false};
  const me = Server.name();
  const laMinh = !isNew && u.name === me;

  formModal({
    title: isNew ? 'Thêm tài khoản' : 'Sửa tài khoản',
    values: {name:u.name, role:u.role, disabled:!!u.disabled, password:'',
             perms: Object.fromEntries(u.perms.map(p => [p, true]))},
    saveLabel: isNew ? 'Tạo tài khoản' : 'Lưu',
    extra: `<div class="explain">Mật khẩu bạn đặt ở đây rồi <b>tự nhắn cho người đó</b>.
      App không gửi hộ, và cũng không xem lại được — máy chủ chỉ giữ mã băm, không giữ
      mật khẩu. Quên thì đặt lại cái mới.${laMinh
        ? ' <b>Đây là tài khoản bạn đang dùng</b>, nên không tự hạ quyền hay tự khoá được.'
        : ''}</div>`,
    fields: [
      {k:'name', l:'Tên đăng nhập', req:true, ph:'vd Linh, Trang',
       hint:'chính tên này người đó gõ vào ô đầu tiên lúc đăng nhập'},
      {k:'password', l:isNew ? 'Mật khẩu' : 'Đặt lại mật khẩu', t:'password',
       ph: isNew ? 'ít nhất 8 ký tự' : 'để trống nếu không đổi',
       hint: isNew ? '' : 'đổi mật khẩu sẽ đá mọi máy đang mở bằng tài khoản này ra'},
      {k:'role', l:'Loại tài khoản', t:'select',
       opts: [['staff','Nhân viên — không vào Cài đặt, không xoá được gì'],
              ['owner','Chủ — toàn quyền, kể cả Cài đặt và tài khoản']],
       hint:'tài khoản chủ bỏ qua toàn bộ phần tick bên dưới'},
      {k:'disabled', l:'Khoá tài khoản', t:'check', ph:'Không cho đăng nhập nữa',
       hint:'khoá là đá luôn máy đang mở ra, không đợi tới lần đăng nhập sau'},
      {t:'sec', l:'Được vào những mục nào'},
      {k:'perms', t:'checks', l:'Mục',
       opts: PERMS.map(p => ({id:p.id, label:p.label + ' — ' + p.hint})),
       hint:'Hôm nay thì ai cũng vào được. Tổng quan và So sánh kênh chỉ hiện được số ' +
            'của những mục bạn đã tick ở đây.'}
    ],
    onSave: async v => {
      const perms = Object.keys(v.perms || {}).filter(k => v.perms[k]);
      try {
        await Server.userSave({id:u.id, name:v.name, password:v.password || '',
                               role:v.role, perms, disabled:!!v.disabled});
      } catch(e){ toast(e.message); return false; }
      await loadUsers(true);
      toast(isNew ? 'Đã tạo tài khoản ' + v.name : 'Đã lưu');
    },
    onDelete: isNew ? null : async () => {
      if (!confirm('Xoá tài khoản "' + u.name + '"?\n\nNgười này sẽ không đăng nhập được nữa. ' +
                   'Dữ liệu họ đã nhập vẫn giữ nguyên.')) return false;
      try { await Server.userDel(u.id); } catch(e){ toast(e.message); return false; }
      await loadUsers(true);
      toast('Đã xoá tài khoản');
    }
  });

  /* Nút chọn nhanh: thêm một bạn đăng bài mà phải tick từng mục trong mười
     một mục thì lần nào cũng có nguy cơ tick nhầm một cái. */
  const box = $$('#modals .modal').pop();
  const sec = box && box.querySelector('.fsec');
  if (sec){
    const bar = document.createElement('div');
    bar.className = 'presets';
    bar.innerHTML = PERM_PRESETS.map(p =>
      `<button type="button" class="btn sm" data-preset="${p.id}">${esc(p.label)}</button>`).join('');
    sec.after(bar);
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-preset]');
      if (!b) return;
      e.preventDefault();
      const set = new Set((PERM_PRESETS.find(x => x.id === b.dataset.preset) || {perms:[]}).perms);
      box.querySelectorAll('[data-f="perms"] [data-chk]').forEach(c => {
        c.checked = set.has(c.dataset.chk);
      });
    });
  }
}

function telegramModal(){
  const g = tgCfg || {enabled:false, chat:'', hasToken:false, cronUrl:'', tz:'', feeds:{}, hook:null};
  const feeds = g.feeds || {};

  const feedRow = f => {
    const c = feeds[f] || {on:true, chat:'', topic:'', hour:8};
    return `<div class="tgset" data-feed="${f}">
      <div class="tgset-h">
        <label class="chk"><input type="checkbox" data-ff="on" ${c.on !== false ? 'checked' : ''}>
          <b>${TG_FEEDS[f].icon} ${esc(TG_FEEDS[f].label)}</b></label>
        <span class="dim grow ell">${esc(TG_FEEDS[f].hint)}</span>
      </div>
      <div class="tgset-g">
        <div class="fld"><label>Gửi lúc</label>
          <input class="inp" type="number" min="0" max="23" data-ff="hour" value="${c.hour}"></div>
        <div class="fld"><label>Báo trước</label>
          <input class="inp" type="number" min="0" max="30" data-ff="lead" value="${c.lead || 0}"></div>
        <div class="fld"><label>Chat id riêng</label>
          <input class="inp" data-ff="chat" value="${esc(c.chat||'')}" placeholder="để trống = dùng chung"></div>
        <div class="fld"><label>Nhánh (topic)</label>
          <input class="inp" data-ff="topic" value="${esc(c.topic||'')}" placeholder="để trống"></div>
      </div>
    </div>`;
  };

  const el = openModal('Nhắc qua Telegram',
    `<div class="explain">Ba bước, làm một lần:
      <ol class="steps">
        <li>Trong Telegram, nhắn <b>@BotFather</b> → <code>/newbot</code> → nó trả lại một mã dài
            dạng <code>123456:AA…</code>. Dán mã đó vào ô đầu rồi <b>Lưu</b>.</li>
        <li>Bật <b>nút bấm từ Telegram</b> ở cuối, rồi nhắn một câu cho bot vừa tạo —
            nó trả lại ngay <b>chat id</b> (và số nhánh, nếu bạn nhắn trong một nhánh của group).
            Dán vào ô chat id.</li>
        <li>Thêm lệnh cron ở hosting, rồi bấm <b>Gửi thử</b>. Thấy tin nhắn tới là xong.</li>
      </ol></div>
    <div class="form">
      <div class="fld"><label for="tg_token">Mã bot</label>
        <input class="inp" id="tg_token" type="password" autocomplete="off"
               placeholder="${g.hasToken ? '••••••  (đã có — để trống nếu giữ nguyên)' : '123456789:AAF…'}">
        <div class="hint">Mã chỉ nằm trên máy chủ, không đồng bộ xuống máy nào.</div></div>
      <div class="fld half"><label for="tg_chat">Chat id chung</label>
        <input class="inp" id="tg_chat" value="${esc(g.chat||'')}" placeholder="vd 123456789">
        <div class="hint">Luồng nào không đặt riêng thì gửi vào đây.</div></div>
      <div class="fld half nolbl"><label class="chk"><input type="checkbox" id="tg_on" ${g.enabled ? 'checked' : ''}>
        Bật nhắc hằng ngày</label></div>
    </div>

    <div class="sec sm">Ba luồng riêng<span class="ln"></span></div>
    <div class="explain">Nhắc booking lúc 8 giờ sáng thì hợp, nhưng số quảng cáo sáng sớm chưa nói lên gì —
      nên mỗi luồng có giờ riêng. Muốn tách hẳn ra từng nhóm chat thì điền chat id riêng; dùng group có
      chủ đề (topic) thì điền thêm số nhánh, giờ ${esc(g.tz || 'Việt Nam')}.<br><br>
      <b>Báo trước</b> = nhắc sớm mấy ngày trước hạn, để còn kịp nhắn KOC. Để <code>0</code> thì chỉ
      nhắc khi đã tới hạn. Đặt <code>2</code> cho luồng Clip là hợp lý nhất.</div>
    ${TG_FEED_IDS.map(feedRow).join('')}

    <div class="sec sm">Bấm nút ngay trong Telegram<span class="ln"></span></div>
    <div class="explain">Bật cái này thì dưới mỗi việc sẽ có nút <b>xong</b>, <b>hoãn 4/12 giờ</b> và
      <b>dời hạn +1/+3 ngày</b>. Bấm xong dữ liệu trên máy chủ đổi luôn, app mở lên là thấy.
      <div class="cronbox"><code>${esc(g.hookUrl || '(lưu xong sẽ hiện)')}</code>
        <button class="btn sm ${g.hook ? 'dngr' : 'pri'}" id="tg_hook" type="button">${
          g.hook ? 'Tắt' : 'Bật'}</button></div>
      ${g.hook ? 'Đang nhận. ' : ''}Cần tên miền có <b>https</b> — Telegram không gọi vào http được.</div>

    <div class="sec sm">Hẹn giờ trên hosting<span class="ln"></span></div>
    <div class="explain">Máy chủ chỉ gửi khi có ai đó gọi vào địa chỉ dưới đây. Vào Hostinger →
      <b>Cron Jobs</b> → thêm lệnh chạy <b>mỗi 15 phút</b>:
      <div class="cronbox"><code id="tg_cron">${esc(g.cronUrl ? 'curl -s "' + g.cronUrl + '" > /dev/null' : '(lưu xong sẽ hiện)')}</code>
        <button class="btn sm" id="tg_copy" type="button">Chép</button></div>
      Gọi dày hơn giờ hẹn cũng không sao — mỗi việc chỉ được nhắc một lần.</div>`,
    `<div class="btns end">
      ${g.hasToken ? '<button class="btn sm dngr" id="tg_clear">Xoá mã bot</button>' : ''}
      <div class="grow"></div>
      <button class="btn sm" data-act="closem">Đóng</button>
      <button class="btn pri" id="tg_save">Lưu</button></div>`, true);

  el.querySelector('#tg_copy').addEventListener('click', () =>
    copyText(el.querySelector('#tg_cron').textContent));

  el.querySelector('#tg_save').addEventListener('click', async () => {
    const btn = el.querySelector('#tg_save');
    btn.disabled = true;
    try {
      const out = {};
      el.querySelectorAll('.tgset').forEach(box => {
        const q = k => box.querySelector(`[data-ff="${k}"]`);
        out[box.dataset.feed] = {on: q('on').checked, hour: +q('hour').value || 0,
                                 lead: +q('lead').value || 0,
                                 chat: q('chat').value.trim(), topic: q('topic').value.trim()};
      });
      const r = await Server.tgSave({
        token:   el.querySelector('#tg_token').value.trim(),
        chat:    el.querySelector('#tg_chat').value.trim(),
        enabled: el.querySelector('#tg_on').checked,
        feeds:   out
      });
      /* đẩy luôn danh sách việc lên, để cron sáng mai có cái mà đọc */
      try { await Server.remind(reminderTasks()); } catch(e){}
      await loadTg(true);
      closeModal(); render();
      /* Đổi giờ giữa ngày thì máy chủ đã quên "hôm nay nhắc rồi" của luồng đó —
         nói ra, để không ai phải đoán vì sao 17 giờ vẫn có tin. */
      const re = (r && r.rescheduled) || [];
      toast(re.length
        ? 'Đã lưu · ' + re.map(f => TG_FEEDS[f].label).join(', ') + ' sẽ nhắc lại theo giờ mới ngay hôm nay'
        : 'Đã lưu. Bấm "Gửi thử" để kiểm tra.');
    } catch(e){
      toast(e.message);
    } finally { btn.disabled = false; }
  });

  el.querySelector('#tg_hook').addEventListener('click', async () => {
    const btn = el.querySelector('#tg_hook');
    const off = !!g.hook;
    if (off && !confirm('Tắt đường về? Nút dưới tin nhắn cũ sẽ không còn tác dụng.')) return;
    btn.disabled = true;
    try {
      await Server.tgHook(off);
      await loadTg(true);
      closeModal(); telegramModal();
      toast(off ? 'Đã tắt đường về' : 'Đã bật — nhắn một câu cho bot để lấy chat id');
    } catch(e){ toast(e.message); }
    finally { btn.disabled = false; }
  });

  const clr = el.querySelector('#tg_clear');
  if (clr) clr.addEventListener('click', async () => {
    if (!confirm('Xoá mã bot khỏi máy chủ? Lời nhắc sẽ ngừng cho tới khi bạn dán mã mới.')) return;
    try {
      await Server.tgSave({clearToken:true, enabled:false});
      await loadTg(true); closeModal(); render(); toast('Đã xoá mã bot');
    } catch(e){ toast(e.message); }
  });
}

async function telegramTest(){
  toast('Đang gửi thử…');
  try {
    const r = await Server.tgTest();
    toast('Đã gửi tới: ' + ((r.sent || []).join(', ') || 'Telegram'));
  }
  catch(e){ toast('Không gửi được: ' + e.message); }
  loadTg(false);
}

/* ---------------- sản phẩm ---------------- */
function productForm(p){
  const isNew = !p;
  p = p || {name:'', archived:false};
  formModal({
    title: isNew ? 'Thêm sản phẩm' : 'Sửa sản phẩm',
    values: p,
    fields: [
      {k:'name',  l:'Tên sản phẩm', t:'text', req:true, list: allProductNames()},
      {k:'brand', l:'Thương hiệu', t:'select', half:true,
        opts: [['','— chưa gắn —']].concat(allBrands().map(b => [b, b]))},
      {k:'sku',   l:'Mã SKU', t:'text', half:true},
      {k:'price', l:'Giá bán', t:'money', half:true},
      {k:'roasTarget', l:'ROAS đã tối ưu', t:'text', half:true, ph:'vd 8,5',
        hint:'Mốc bạn đã dò ra là chạy tốt. Người vào sau chỉnh giá thầu quanh mức này. ' +
             'Để trống nếu chưa chốt.'},
      {k:'url',   l:'Link quảng cáo / link sản phẩm', t:'url', ph:'https://shopee.vn/…',
        hint:'Chỉ để bấm mở lại cho nhanh — Shopee không cho lấy số liệu tự động'},
      {k:'spStatus', l:'Trạng thái theo dõi', t:'select', half:true,
        opts: Object.keys(SP_STATUS).map(k2 => [k2, SP_STATUS[k2].icon + ' ' + SP_STATUS[k2].label]),
        hint:'Đổi nhanh hơn bằng thanh trạng thái ngay trên thẻ sản phẩm'},
      {k:'archived', l:'', t:'check', ph:'Ngừng theo dõi sản phẩm này'},
      {t:'sec', l:'Khoá với sản phẩm trên Shopee'},
      {k:'shopeeSku',  l:'Mã sản phẩm trên Shopee', t:'text', half:true,
        hint:'File nạp vào phải khớp mã này. Để trống thì lần nạp đầu tự khoá.'},
      {k:'shopeeName', l:'Tên sản phẩm trên Shopee', t:'text', half:true,
        hint:'Tên nguyên văn trong file, có thể khác tên bạn đặt ở trên'},
      {k:'note',  l:'Ghi chú', t:'textarea', rows:2}
    ],
    onSave(v){
      if (!v.name){ toast('Chưa nhập tên sản phẩm'); return false; }
      const rec = isNew ? stamp({}) : db.products.find(x => x.id === p.id);
      Object.assign(rec, v); stamp(rec);
      if (isNew) db.products.push(rec);
      linkProducts();          // booking gõ tay trùng tên sẽ tự bắt vào sản phẩm này
      ensure(); save();
      toast(isNew ? 'Đã thêm sản phẩm' : 'Đã lưu');
      if (isNew) setTimeout(() => go('product', rec.id), 80);
    },
    onDelete: isNew ? null : () => delProduct(p.id)
  });
}

/* ---------------- hành động tối ưu quảng cáo ---------------- */
function actionForm(a, presetProduct){
  const isNew = !a;
  const ps = products().filter(x => !x.archived);
  if (!ps.length){ toast('Thêm sản phẩm trước đã'); productForm(null); return; }
  a = a || {productId: presetProduct || ps[0].id, date: today(), type:'roas', reviewDays:7};

  formModal({
    title: isNew ? 'Ghi hành động' : 'Sửa hành động',
    values: a, wide: true,
    extra: `<div class="explain">Ghi lại bạn vừa đổi cái gì, vào ngày nào. Đây là thứ biến biểu đồ
      từ “ROAS lên xuống” thành “ROAS lên xuống <b>vì</b> mình đã làm gì”.</div>`,
    fields: [
      {k:'productId', l:'Sản phẩm', t:'select', opts: ps.map(x => [x.id, x.name])},
      {k:'type', l:'Loại thay đổi', t:'select', half:true,
        opts: Object.keys(ACTION_TYPES).map(t => [t, ACTION_TYPES[t].icon + ' ' + ACTION_TYPES[t].label])},
      {k:'date', l:'Ngày thực hiện', t:'date', half:true},
      {k:'title', l:'Đổi cái gì', t:'text', ph:'vd Hạ ROAS mục tiêu 5.0 → 4.0'},
      {k:'before', l:'Trước', t:'text', half:true, ph:'5.0'},
      {k:'after',  l:'Sau',   t:'text', half:true, ph:'4.0'},
      {k:'reviewDays', l:'Xem lại sau', t:'select', half:true,
        opts: [['0','Không cần nhắc']].concat(REVIEW_WINDOWS.map(w => [String(w.d), w.label]))},
      {k:'detail', l:'Ghi chú', t:'textarea', rows:2,
        ph:'vì sao đổi · đang thử giả thuyết gì'}
    ],
    onSave(v){
      const rec = isNew ? stamp({}) : db.actions.find(x => x.id === a.id);
      Object.assign(rec, v);
      rec.reviewDays = +v.reviewDays || 0;
      rec.reviewAt = rec.reviewDays ? addDays(rec.date, rec.reviewDays) : '';
      if (!rec.reviewAt) rec.done = true;   // không hẹn xem lại thì coi như đã khép
      stamp(rec);
      if (isNew) db.actions.push(rec);
      ensure(); save();
      toast(rec.reviewAt ? 'Đã ghi · sẽ nhắc ngày ' + fmtDate(rec.reviewAt) : 'Đã ghi hành động');
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá hành động này khỏi nhật ký?')) return false;
      const rec = db.actions.find(x => x.id === a.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
}

/* ---------------- kỳ đo số liệu ----------------
   Ba bước trong một hộp thoại: điền số → app đánh giá so kỳ trước →
   chọn hành động tiếp theo. Tách ra ba màn hình thì đa số sẽ dừng ở bước 1. */
function periodForm(w, opt){
  opt = opt || {};
  const isNew = !w;
  const ps = products().filter(x => !x.archived);
  if (!ps.length){ toast('Thêm sản phẩm trước đã'); productForm(null); return; }

  const act = opt.action ? actionOf(opt.action) : null;
  /* Đến từ một hành động: đo đúng khoảng từ ngày làm tới ngày hẹn xem */
  const defFrom = act ? act.date : (opt.from || addDays(today(), -6));
  const defTo   = act ? (act.reviewAt || today()) : (opt.to || today());

  w = w || {productId: opt.product || (act ? act.productId : ps[0].id),
            from: defFrom, to: defTo, type:'search', actionId: act ? act.id : ''};

  const el = formModal({
    title: isNew ? (act ? 'Kết quả sau ' + act.reviewDays + ' ngày' : 'Ghi số liệu') : 'Sửa số liệu',
    values: w, wide: true,
    saveLabel: 'Lưu số liệu',
    extra: act ? `<div class="explain">Đang đo kết quả của: <b>${esc(act.title || ACTION_TYPES[act.type].label)}</b>
      — làm ngày ${esc(fmtDate(act.date))}. Nhập số của khoảng từ đó tới nay.</div>`
      : `<div class="explain">Chỉ nhập <b>5 con số gốc</b>. CTR, CVR, ROAS, CPC app tự tính.</div>`,
    fields: [
      {k:'productId', l:'Sản phẩm', t:'select', opts: ps.map(x => [x.id, x.name])},
      {k:'from', l:'Từ ngày', t:'date', half:true},
      {k:'to',   l:'Đến ngày', t:'date', half:true},
      {k:'cost',        l:'Chi phí', t:'money', half:true, ph:'vd 2tr5'},
      {k:'impressions', l:'Lượt xem (hiển thị)', t:'count', half:true},
      {k:'clicks',      l:'Lượt click', t:'count', half:true},
      {k:'orders',      l:'Số đơn', t:'count', half:true},
      {k:'gmv',         l:'Doanh thu (GMV)', t:'money', half:true},
      {k:'label',       l:'Đặt tên kỳ này', t:'text', half:true, ph:'để trống thì app tự đặt'},
      {k:'note',        l:'Ghi chú', t:'textarea', rows:2,
        ph:'tuần này sàn có sale · hết hàng 2 ngày · đối thủ hạ giá…'}
    ],
    onSave(v){
      if (!v.from || !v.to || v.to < v.from){ toast('Khoảng ngày chưa hợp lệ'); return false; }
      /* Kỳ phủ lên kỳ đã có sẽ làm mọi phép cộng đếm hai lần. Hỏi thẳng
         thay vì lặng lẽ ghi rồi để tổng chi sai mà không ai biết. */
      const clash = periodsCovering(v.productId, v.from, v.to, isNew ? '' : w.id);
      if (clash.length && !confirm(
        `Khoảng ngày này phủ lên ${clash.length} kỳ đã có:\n` +
        clash.slice(0,4).map(c => '· ' + periodLabel(c) + ' (' + periodRange(c) + ')').join('\n') +
        `\n\nGhi tiếp thì tổng chi và tổng GMV của sản phẩm sẽ đếm hai lần phần chồng nhau.\nVẫn ghi?`
      )) return false;
      const rec = isNew ? stamp({}) : db.adperiods.find(x => x.id === w.id);
      Object.assign(rec, v);
      rec.actionId = w.actionId || '';
      stamp(rec);
      if (isNew) db.adperiods.push(rec);
      ensure(); save();

      /* khép hành động lại: đã đo rồi thì thôi nhắc */
      if (act){ const A = db.actions.find(x => x.id === act.id); if (A){ A.done = true; stamp(A); } }
      save();
      /* bước 2 + 3 */
      setTimeout(() => reviewResult(rec.id, act ? act.id : ''), 180);
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá số liệu kỳ này?')) return false;
      const rec = db.adperiods.find(x => x.id === w.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
  return el;
}

/* Bước 2 & 3: app đánh giá số vừa nhập, rồi hỏi làm gì tiếp */
function reviewResult(periodId, actionId){
  const w = adperiods().find(x => x.id === periodId);
  if (!w) return;
  const j = judgePeriod(w);
  const a = actionId ? actionOf(actionId) : null;
  const m = j.cur;

  const cmp = (label, cur, prev, d, fmt, goodUp) => `
    <div class="cmprow">
      <span class="cmp-l">${label}</span>
      <span class="cmp-p">${prev == null ? '—' : fmt(prev)}</span>
      <span class="cmp-a">→</span>
      <span class="cmp-c">${cur == null ? '—' : fmt(cur)}</span>
      <span class="cmp-d">${deltaChip(d, goodUp)}</span>
    </div>`;

  const body = `
    <div class="verdictbox ${j.suggest || 'none'}">
      <div class="vb-t">${esc(j.text)}</div>
      <div class="vb-s">${esc(periodLabel(w))} · ${esc(periodRange(w))}${
        j.prevPeriod ? ' — so với ' + esc(periodLabel(j.prevPeriod)) + ' (' + esc(periodRange(j.prevPeriod)) + ')' : ''}</div>
    </div>
    <div class="cmptbl">
      ${cmp('ROAS', m.roas, j.prev && j.prev.roas, j.d && j.d.roas, xText, true)}
      ${cmp('CTR',  m.ctr,  j.prev && j.prev.ctr,  j.d && j.d.ctr,  v => pctText(v), true)}
      ${cmp('CVR',  m.cvr,  j.prev && j.prev.cvr,  j.d && j.d.cvr,  v => pctText(v), true)}
      ${cmp('Chi phí/đơn', m.cpo, j.prev && j.prev.cpo, j.d && j.d.cpo, moneyShort, false)}
      ${cmp('Chi phí', m.cost, j.prev && j.prev.cost, j.d && j.d.cost, moneyShort, null)}
      ${cmp('GMV',    m.gmv,  j.prev && j.prev.gmv,  j.d && j.d.gmv,  moneyShort, true)}
    </div>
    ${a ? `<div class="sec sm">Bạn chấm thế nào<span class="ln"></span></div>
    <div class="btns" id="vpick">
      ${Object.keys(VERDICTS).map(k => `<button class="btn sm vbtn ${j.suggest === k ? 'sug' : ''}" data-v="${k}"
        style="--vc:${VERDICTS[k].color}">${VERDICTS[k].icon} ${esc(VERDICTS[k].label)}</button>`).join('')}
    </div>
    <div class="dim" style="margin-top:6px">App gợi ý sẵn theo ROAS. Bạn vẫn nên tự chấm —
      con số không biết tuần đó sàn có sale hay bạn hết hàng giữa chừng.</div>
    <div class="fld" style="margin-top:10px"><label>Kết luận của bạn</label>
      <input class="inp" id="vnote" value="${esc(a.verdictNote||'')}"
             placeholder="vd hạ ROAS mục tiêu ăn thật, giữ nguyên"></div>` : ''}

    <div class="sec sm">Làm gì tiếp theo<span class="ln"></span></div>
    <div class="nextgrid">
      <button class="btn sm" data-next="action">✎ Ghi hành động mới &amp; hẹn xem lại</button>
      <button class="btn sm" data-next="period">▦ Chỉ hẹn đo tiếp, không đổi gì</button>
      <button class="btn sm" data-next="none">Để sau</button>
    </div>`;

  const el = openModal('Đánh giá kết quả', body, '', true);

  let verdict = a ? (a.verdict || j.suggest) : '';
  const paint = () => el.querySelectorAll('.vbtn').forEach(b =>
    b.classList.toggle('on', b.dataset.v === verdict));
  paint();
  el.querySelectorAll('.vbtn').forEach(b => b.addEventListener('click', () => {
    verdict = b.dataset.v; paint();
  }));

  const persistVerdict = () => {
    if (!a) return;
    const A = db.actions.find(x => x.id === a.id);
    if (!A) return;
    A.verdict = verdict || '';
    A.verdictNote = (el.querySelector('#vnote') || {}).value || '';
    A.done = true;
    stamp(A); save();
  };

  el.querySelectorAll('[data-next]').forEach(b => b.addEventListener('click', () => {
    persistVerdict();
    const n = b.dataset.next;
    closeModal();
    render();
    if (n === 'action') setTimeout(() => actionForm(null, w.productId), 180);
    else if (n === 'period') setTimeout(() => remindOnly(w.productId), 180);
    else toast('Đã lưu đánh giá');
  }));
}

/* "Không đổi gì, chỉ hẹn đo tiếp" — vẫn là một hành động, loại theo dõi */
function remindOnly(productId){
  const el = openModal('Hẹn đo tiếp',
    `<div class="explain">Không đổi gì cả, chỉ đặt lịch quay lại đo. App sẽ nhắc đúng ngày.</div>
     <div class="btns" id="ro">
       ${REVIEW_WINDOWS.map(w => `<button class="btn" data-d="${w.d}">${esc(w.label)}</button>`).join('')}
     </div>`, '');
  el.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => {
    const d = +b.dataset.d;
    const rec = stamp({productId, date: today(), type:'other',
      title:'Giữ nguyên, theo dõi tiếp', detail:'', before:'', after:'',
      reviewDays:d, reviewAt: addDays(today(), d), verdict:'', verdictNote:'', done:false});
    db.actions.push(rec); ensure(); save(); closeModal(); render();
    toast('Sẽ nhắc lại ngày ' + fmtDate(rec.reviewAt));
  }));
}

/* ============================================================
   DÁN NHIỀU TUẦN TỪ EXCEL
   Shopee Ads cho tải báo cáo về; mở bằng Excel/Google Sheet, bôi đen
   rồi dán vào đây là xong — không phải gõ lại từng ô.
   ============================================================ */
const COLGUESS = {
  week:        ['tuần','tuan','ngày','ngay','date','week','thời gian','thoi gian'],
  cost:        ['chi phí','chi phi','cost','phí','spend','expense','ngân sách'],
  impressions: ['lượt xem','luot xem','hiển thị','hien thi','impression','view','xem'],
  clicks:      ['click','nhấp','nhap','lượt click'],
  orders:      ['đơn','don','order','conversion','chuyển đổi','sản phẩm đã bán'],
  gmv:         ['gmv','doanh thu','doanh số','revenue','sales','giá trị']
};
function parseTable(text){
  const lines = String(text || '').split(/\r?\n/).map(l => l.trimEnd()).filter(l => l.trim());
  if (!lines.length) return [];
  /* tab là dấu ngăn khi dán từ bảng tính; không có tab thì thử dấu phẩy hoặc chấm phẩy */
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  return lines.map(l => l.split(sep).map(c => c.trim().replace(/^"|"$/g,'')));
}
function guessCols(header){
  const out = {};
  Object.keys(COLGUESS).forEach(f => {
    out[f] = header.findIndex(h => {
      const n = norm(h);
      return COLGUESS[f].some(w => n.includes(norm(w)));
    });
  });
  /* "lượt xem" cũng khớp với "lượt click" ở vài bản xuất — ưu tiên cột click cho clicks */
  if (out.impressions === out.clicks && out.clicks >= 0) out.impressions = -1;
  return out;
}
function parseAnyDate(s){
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  /* "2026-08-10 - 2026-08-16" hoặc "10/08 - 16/08": lấy mốc đầu */
  m = s.match(/(\d{1,2})[\/\-.](\d{1,2})/);
  if (m) return `${today().slice(0,4)}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  return '';
}

function pasteAdsModal(presetProduct){
  const ps = products().filter(p => !p.archived);
  if (!ps.length){ toast('Thêm sản phẩm trước đã'); productForm(null); return; }

  const body = `
    <div class="explain">Mở file Shopee Ads xuất ra bằng Excel hoặc Google Sheet,
      bôi đen cả phần tiêu đề lẫn dữ liệu rồi dán vào ô dưới. App sẽ tự đoán cột,
      bạn xem lại rồi bấm nhập.</div>
    <div class="fld"><label>Sản phẩm</label>
      <select class="inp" id="pa_prod">${ps.map(p =>
        `<option value="${p.id}" ${p.id === presetProduct ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div class="fld"><label>Dán bảng vào đây</label>
      <textarea class="inp mono" id="pa_txt" data-no-list data-no-autocap rows="7" placeholder="Tuần\tChi phí\tLượt xem\tClick\tĐơn\tGMV"></textarea></div>
    <div id="pa_map"></div>`;

  const el = openModal('Dán số liệu từ Excel', body,
    `<div class="btns end"><div class="grow"></div>
      <button class="btn sm" data-act="closem">Huỷ</button>
      <button class="btn pri" id="pa_go" disabled>Nhập</button></div>`, true);

  const txt = el.querySelector('#pa_txt');
  const mapBox = el.querySelector('#pa_map');
  const goBtn = el.querySelector('#pa_go');
  let table = [], cols = {}, hasHeader = true;

  const FIELDS = [['week','Tuần / ngày'], ['cost','Chi phí'], ['impressions','Lượt xem'],
                  ['clicks','Click'], ['orders','Đơn'], ['gmv','GMV']];

  function refresh(){
    table = parseTable(txt.value);
    if (!table.length){ mapBox.innerHTML = ''; goBtn.disabled = true; return; }
    /* dòng đầu là tiêu đề nếu nó không toàn số */
    hasHeader = table[0].some(c => c && !/^[\d.,%\s-]+$/.test(c));
    cols = hasHeader ? guessCols(table[0]) : {week:0, cost:1, impressions:2, clicks:3, orders:4, gmv:5};
    drawMap();
  }
  function drawMap(){
    const n = Math.max(...table.map(r => r.length));
    const opts = i => `<option value="-1">— bỏ qua —</option>` +
      Array.from({length:n}, (_,c) => `<option value="${c}" ${cols[i]===c?'selected':''}>Cột ${c+1}${
        hasHeader && table[0][c] ? ' · ' + esc(table[0][c].slice(0,22)) : ''}</option>`).join('');
    mapBox.innerHTML = `<div class="sec sm">Cột nào là gì<span class="ln"></span></div>
      <div class="mapgrid">${FIELDS.map(([f,l]) =>
        `<label class="fld half"><span>${l}</span><select class="inp sm" data-map="${f}">${opts(f)}</select></label>`).join('')}</div>
      <div id="pa_prev"></div>`;
    mapBox.querySelectorAll('[data-map]').forEach(s =>
      s.addEventListener('change', () => { cols[s.dataset.map] = +s.value; preview(); }));
    preview();
  }
  function rowsFromTable(){
    return table.slice(hasHeader ? 1 : 0).map(r => {
      const g = f => cols[f] >= 0 ? (r[cols[f]] || '') : '';
      const d = parseAnyDate(g('week'));
      const from = d ? mondayOf(d) : '';
      return {
        from, to: from ? addDays(from, 6) : '',
        cost: parseMoney(g('cost')), impressions: parseCount(g('impressions')),
        clicks: parseCount(g('clicks')), orders: parseCount(g('orders')), gmv: parseMoney(g('gmv')),
        raw: g('week')
      };
    }).filter(r => r.from || r.cost || r.impressions);
  }
  function preview(){
    const rows = rowsFromTable();
    const bad = rows.filter(r => !r.from).length;
    const box = mapBox.querySelector('#pa_prev');
    box.innerHTML = `<div class="sec sm">Xem trước<span class="ln"></span>
        <span class="dim">${rows.length} dòng${bad ? ` · ${bad} dòng không đọc được ngày` : ''}</span></div>
      <div class="tblwrap"><table class="tbl sm"><thead><tr><th>Tuần</th><th class="r">Chi phí</th>
        <th class="r">Lượt xem</th><th class="r">Click</th><th class="r">Đơn</th><th class="r">GMV</th>
        <th class="r">ROAS</th></tr></thead><tbody>` +
      rows.slice(0, 12).map(r => {
        const m = adMetrics(r);
        return `<tr class="${r.from ? '' : 'rowbad'}">
          <td>${r.from ? esc(weekFull(r.from)) : '<span class="bad">? ' + esc(r.raw || '') + '</span>'}</td>
          <td class="r">${moneyShort(r.cost)}</td><td class="r">${num(r.impressions)}</td>
          <td class="r">${num(r.clicks)}</td><td class="r">${num(r.orders)}</td>
          <td class="r">${moneyShort(r.gmv)}</td><td class="r">${xText(m.roas)}</td></tr>`;
      }).join('') +
      (rows.length > 12 ? `<tr><td colspan="7" class="dim">… và ${rows.length-12} dòng nữa</td></tr>` : '') +
      `</tbody></table></div>`;
    goBtn.disabled = !rows.filter(r => r.from).length;
  }

  txt.addEventListener('input', refresh);
  goBtn.addEventListener('click', () => {
    const pid = el.querySelector('#pa_prod').value;
    const rows = rowsFromTable().filter(r => r.from);
    let added = 0, updated = 0;
    rows.forEach(r => {
      const ex = db.adperiods.find(x => !x.deleted && x.productId === pid && x.from === r.from && x.to === r.to);
      const rec = ex || stamp({productId:pid, type:'search', campaign:'', note:'', actionId:'', label:''});
      rec.cost = r.cost; rec.impressions = r.impressions; rec.clicks = r.clicks;
      rec.orders = r.orders; rec.gmv = r.gmv; rec.from = r.from; rec.to = r.to;
      stamp(rec);
      if (ex) updated++; else { db.adperiods.push(rec); added++; }
    });
    ensure(); save(); closeModal(); render();
    toast(`Đã nhập ${added} tuần mới` + (updated ? `, cập nhật ${updated} tuần cũ` : ''));
  });
}

/* ============================================================
   CẢI THIỆN SẢN PHẨM — biểu mẫu và nạp số liệu
   ============================================================ */

/* Nhập tay một tuần số liệu. Chỉ hỏi những ô thật sự cần cho phễu — bảng
   Shopee có 33 cột, gõ tay hết thì không ai làm nổi lần thứ hai. Đường
   chính vẫn là nạp file; ô này để vá một tuần thiếu hoặc sửa số nhập sai. */
function spWeekForm(w, presetProduct){
  const ps = products().filter(p => !p.archived || (w && w.productId === p.id));
  if (!ps.length){ toast('Thêm sản phẩm trước đã'); productForm(null); return; }
  const isNew = !w;
  const def = mondayOf(addDays(today(), -7));
  w = w || {productId: presetProduct || ps[0].id, from: def, to: addDays(def, 6), ch:{}, src:{}};

  formModal({
    title: isNew ? 'Nhập tay một tuần số liệu' : 'Sửa tuần số liệu',
    values: w, wide: true,
    saveLabel: 'Lưu tuần',
    extra: `<div class="explain">Đường chính là <b>nạp file</b> — ô này để vá một tuần thiếu
      hoặc sửa số nhập sai. Chỉ cần <b>hiển thị duy nhất · nhấp duy nhất · khách thêm giỏ ·
      người mua · doanh số</b> là đủ vẽ cả phễu; mấy ô còn lại chỉ làm số liệu đầy hơn.
      Tên ô lấy đúng tên cột trong bảng Shopee để bạn dò cho nhanh.</div>`,
    fields: [
      {k:'productId', l:'Sản phẩm', t:'select', opts: ps.map(p => [p.id, p.name])},
      {k:'from', l:'Tuần từ ngày', t:'date', half:true},
      {k:'to',   l:'đến ngày',     t:'date', half:true},
      {t:'sec', l:'Phễu'},
      {k:'uimp',    l:'Lượt hiển thị sản phẩm duy nhất', t:'count', half:true},
      {k:'uclicks', l:'Lượt nhấp sản phẩm duy nhất',     t:'count', half:true},
      {k:'visits',  l:'Lượt truy cập sản phẩm',          t:'count', half:true},
      {k:'carts',   l:'Số khách đã thêm hàng vào giỏ',   t:'count', half:true},
      {k:'buyers',  l:'Người mua đã đặt hàng',           t:'count', half:true},
      {k:'orders',  l:'Tất cả các đơn',                  t:'count', half:true},
      {k:'gmv',     l:'Doanh số (Đơn đã đặt)',           t:'money', half:true},
      {k:'cBuyers', l:'Người mua có đơn đã xác nhận',    t:'count', half:true},
      {t:'sec', l:'Số thô — chỉ để đối chiếu với bảng của sàn'},
      {k:'imp',     l:'Lượt hiển thị sản phẩm', t:'count', half:true},
      {k:'clicks',  l:'Lượt nhấp vào sản phẩm', t:'count', half:true},
      {k:'bounce',  l:'Khách thoát trang',      t:'count', half:true},
      {k:'likes',   l:'Lượt thích',             t:'count', half:true},
      {t:'sec', l:'Doanh thu theo kênh — để trống nếu không có'},
      ...SP_CHANNELS.map(c => ({k:'ch.' + c.id, l:c.label, t:'money', half:true})),
      {t:'sec', l:'Trong kênh Thẻ sản phẩm'},
      ...SP_SOURCES.filter(x => x.id !== 'other')
                   .map(x => ({k:'src.' + x.id, l:x.label, t:'money', half:true})),
      {t:'sec', l:'Tuần này có gì bất thường không'},
      {k:'odd', l:'Đánh dấu tuần', t:'select',
       opts: Object.keys(SP_ODD).map(k2 => [k2, (SP_ODD[k2].icon ? SP_ODD[k2].icon + ' ' : '') +
                                                SP_ODD[k2].label]),
       hint:'Tuần đã đánh dấu bị bỏ khỏi mốc trung vị và khỏi kết luận "tụt so với tuần trước" — ' +
            'số vẫn giữ nguyên, chỉ không được dùng để so'},
      {k:'note', l:'Ghi chú', t:'textarea', rows:2,
       ph:'sale 8.8 · hết hàng từ thứ Năm · đổi giá giữa tuần…'}
    ],
    onSave(v){
      if (!v.productId){ toast('Chọn sản phẩm'); return false; }
      if (!v.from){ toast('Chọn ngày bắt đầu'); return false; }
      if (!v.to) v.to = addDays(v.from, 6);
      if (v.to < v.from){ toast('Ngày kết thúc phải sau ngày bắt đầu'); return false; }
      /* Hai tuần phủ nhau thì mọi phép cộng đếm hai lần cùng một đồng. Hỏi
         thẳng chứ không lặng lẽ ghi rồi để bảng tổng sai mà không ai biết. */
      const clash = spWeeksOf(v.productId).filter(x => x.id !== (isNew ? '' : w.id) &&
                                                       x.from <= v.to && v.from <= x.to);
      if (clash.length && !confirm(
        `Khoảng ngày này phủ lên ${clash.length} tuần đã có:\n` +
        clash.slice(0,4).map(c => '· ' + fmtShort(c.from) + '–' + fmtShort(c.to)).join('\n') +
        `\n\nGhi tiếp thì bảng cộng của sản phẩm sẽ đếm hai lần phần chồng nhau.\nVẫn ghi?`
      )) return false;
      const rec = isNew ? stamp({}) : db.spweeks.find(x => x.id === w.id);
      nestForm(rec, v);
      stamp(rec);
      if (isNew) db.spweeks.push(rec);
      ensure(); save();
      toast(isNew ? 'Đã thêm tuần số liệu' : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá tuần số liệu này?')) return false;
      const rec = db.spweeks.find(x => x.id === w.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
}

/* Ghi một hành động cải thiện. Ô quan trọng nhất không phải "làm gì" mà là
   "nhắm vào khúc nào" — có nó thì 7 ngày sau app biết soi đúng con số. */
function impactForm(im, presetProduct, presetMetric){
  const ps = products().filter(p => !p.archived || (im && im.productId === p.id));
  if (!ps.length){ toast('Thêm sản phẩm trước đã'); productForm(null); return; }
  const isNew = !im;
  if (isNew){
    /* Mở từ một vạch phễu: chọn sẵn loại việc hay dùng cho khúc đó, để bạn
       không phải dịch "CTR yếu" thành "vậy thì đổi ảnh bìa" trong đầu. */
    const type = presetMetric
      ? (Object.keys(IMP_TYPES).find(k => IMP_TYPES[k].metric === presetMetric) || 'other')
      : 'cover';
    im = {productId: presetProduct || ps[0].id, date: today(), reviewDays:7,
          type, metric: presetMetric || IMP_TYPES[type].metric || ''};
  }

  formModal({
    title: isNew ? 'Ghi hành động cải thiện' : 'Sửa hành động',
    values: im, wide: true,
    extra: `<div class="explain">App sẽ nhắc bạn nạp lại số liệu sau đúng số ngày bạn hẹn, rồi tự
      lấy <b>tuần trước</b> và <b>tuần sau</b> ngày làm ra so. Vì thế đừng làm hai thay đổi cùng
      lúc trên một sản phẩm — số liệu sẽ đổi, nhưng bạn không tách được cái nào có tác dụng.</div>`,
    fields: [
      {k:'productId', l:'Sản phẩm', t:'select', opts: ps.map(p => [p.id, p.name])},
      {k:'type', l:'Đổi cái gì', t:'select', half:true,
       opts: Object.keys(IMP_TYPES).map(k => [k, IMP_TYPES[k].icon + ' ' + IMP_TYPES[k].label])},
      {k:'metric', l:'Nhắm kéo khúc nào lên', t:'select', half:true,
       opts: [['', '— chỉ xem doanh thu —'], ...SP_STAGES.map(x => [x.id, x.label])],
       hint:'Có khúc cụ thể thì app chấm theo khúc đó, không chấm theo doanh thu'},
      {k:'title', l:'Ghi ngắn cho dễ nhớ', t:'text',
       ph:'ảnh bìa nền trắng → nền vàng gắn nhãn Giảm 40K'},
      {k:'date', l:'Làm ngày', t:'date', half:true},
      {k:'reviewDays', l:'Đo lại sau', t:'select', half:true,
       opts: [['7','7 ngày — vừa đúng một tuần số liệu'], ['14','14 ngày'],
              ['21','21 ngày'], ['30','30 ngày']]},
      {k:'detail', l:'Trước thế nào, sau thế nào', t:'textarea', rows:3,
       ph:'trước: nền trắng, chỉ có sản phẩm\nsau: nền vàng, gắn nhãn giảm giá, thêm ảnh dùng thử'},
      ...(isNew ? [] : [
        {t:'sec', l:'Đánh giá'},
        {k:'verdict', l:'Kết luận', t:'select',
         opts: [['','— chưa đánh giá —'], ...Object.keys(VERDICTS).map(k => [k, VERDICTS[k].label])],
         hint:'Chấm kết luận là khép việc lại, app thôi nhắc'},
        {k:'verdictNote', l:'Ghi lại để lần sau còn nhớ', t:'textarea', rows:2}
      ])
    ],
    onSave(v){
      if (!v.productId){ toast('Chọn sản phẩm'); return false; }
      if (!v.date){ toast('Chọn ngày làm'); return false; }
      const rec = isNew ? stamp({}) : db.impacts.find(x => x.id === im.id);
      Object.assign(rec, v);
      rec.reviewDays = +v.reviewDays || 7;
      rec.reviewAt = addDays(rec.date, rec.reviewDays);
      if (rec.verdict) rec.done = true;
      stamp(rec);
      if (isNew) db.impacts.push(rec);
      ensure(); save();
      toast(isNew ? 'Đã ghi · sẽ nhắc bạn ngày ' + fmtDate(rec.reviewAt) : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá hành động này khỏi nhật ký?')) return false;
      const rec = db.impacts.find(x => x.id === im.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
}

/* Chốt đánh giá khi đã có tuần sau để so. Hiện sẵn con số app đo được rồi
   mới hỏi bạn kết luận — chấm điểm mà không nhìn số thì chấm bằng cảm giác. */
function judgeImpactModal(id){
  const im = impactOf(id);
  if (!im) return;
  const r = impactResult(im);
  if (!r.ready){ toast('Chưa có đủ tuần trước và tuần sau để so'); return; }
  const p = productOf(im.productId);
  const s = r.stage;

  const el = openModal('Kết quả: ' + (im.title || IMP_TYPES[im.type].label), `
    <div class="explain">${esc(p ? p.name : '')} · ${esc(IMP_TYPES[im.type].label)}
      ngày ${esc(fmtDate(im.date))}</div>
    <div class="tblwrap"><table class="tbl sm"><thead><tr><th>Chỉ số</th>
      <th class="r">${esc(fmtShort(r.base.from))}–${esc(fmtShort(r.base.to))}</th>
      <th class="r">${esc(fmtShort(r.after.from))}–${esc(fmtShort(r.after.to))}</th>
      <th class="r">Đổi</th></tr></thead><tbody>
      ${SP_STAGES.map(st => {
        const k = st.key === 'imp' ? 'impV' : st.key;
        const f = v => v == null ? '—' : st.unit === 'n' ? num(v) : pctText(v, 2);
        const dd = chgPct(r.a[k], r.b[k]);
        return `<tr class="${s && s.id === st.id ? 'rowhi' : ''}">
          <td>${s && s.id === st.id ? '<b>▸ ' + esc(st.label) + '</b>' : esc(st.label)}</td>
          <td class="r">${f(r.b[k])}</td><td class="r">${f(r.a[k])}</td>
          <td class="r">${deltaChip(dd, true) || '—'}</td></tr>`;
      }).join('')}
      <tr><td><b>Doanh thu</b></td><td class="r">${moneyShort(r.b.gmv)}</td>
        <td class="r">${moneyShort(r.a.gmv)}</td><td class="r">${deltaChip(r.dGmv, true) || '—'}</td></tr>
    </tbody></table></div>
    ${r.note ? `<div class="explain warn">${esc(r.note)}</div>` : ''}
    ${r.straddling ? `<div class="explain">Có một tuần (${esc(fmtShort(r.straddling.from))}–${
      esc(fmtShort(r.straddling.to))}) nằm vắt qua ngày bạn làm thay đổi. Tuần đó bị bỏ ra khỏi
      phép so, vì nửa cũ nửa mới trộn vào nhau thì so gì cũng không có nghĩa.</div>` : ''}
    <div class="fld"><label>Kết luận của bạn</label>
      <select class="inp" id="jv">${Object.keys(VERDICTS).map(k =>
        `<option value="${k}" ${k === r.suggest ? 'selected' : ''}>${esc(VERDICTS[k].label)}</option>`).join('')}
      </select></div>
    <div class="dim">App gợi ý "<b>${esc(VERDICTS[r.suggest] ? VERDICTS[r.suggest].label : '—')}</b>"
      dựa trên ${s ? 'chỉ số bạn nhắm tới' : 'doanh thu'} — không dựa trên doanh thu nếu bạn đã
      nhắm một khúc cụ thể, vì tuần có sale sàn thì doanh thu tăng dù bạn chẳng làm gì.</div>
    <div class="fld"><label>Ghi lại để lần sau còn nhớ</label>
      <textarea class="inp" id="jn" rows="3" placeholder="giữ nền vàng · lần sau thử thêm nhãn freeship"
        >${esc(im.verdictNote || '')}</textarea></div>`,
    `<div class="btns end"><div class="grow"></div>
      <button class="btn sm" data-act="closem">Huỷ</button>
      <button class="btn pri" id="jgo">Chốt &amp; khép việc</button></div>`, true);

  el.querySelector('#jgo').addEventListener('click', () => {
    const rec = db.impacts.find(x => x.id === id);
    if (!rec) return;
    rec.verdict = el.querySelector('#jv').value;
    rec.verdictNote = el.querySelector('#jn').value.trim();
    rec.done = true;
    stamp(rec); save(); closeModal(); render();
    toast('Đã chốt: ' + VERDICTS[rec.verdict].label);
  });
}

/* ---- nạp số liệu từ file Shopee ---- */
/* ============================================================
   NẠP FILE QUẢNG CÁO THÁNG

   Khác spImportModal ở một điểm cốt lõi: ở đây KHÔNG chặn dòng nào cả.
   Bên số liệu tuần, nạp nhầm file của sản phẩm khác vào là hỏng cả chuỗi
   so sánh nên phải khoá chặt. Còn đây là bản chụp nguyên vẹn một tháng —
   bỏ bớt dòng nào cũng là tự tạo ra lỗ hổng trong chính thứ mình lập ra
   để không bỏ sót. Chiến dịch chưa có sản phẩm trong app thì vẫn lưu, chỉ
   là chưa nối vào đâu; hôm nào thêm sản phẩm là nó tự nối.
   ============================================================ */
function adImportModal(){
  const body = `
    <div class="explain">Thả tệp vào đây, <b>app tự nhận ra là tệp gì</b> — không phải chọn ô nào cả.
      Đọc được cả .csv lẫn .xlsx.
      <br>· <b>Báo cáo quảng cáo trọn một tháng</b> → làm mốc để so.
      <br>· <b>Báo cáo quảng cáo đúng một ngày</b> → báo cáo ngày, so ngay với mốc đó.
      <br>· <b>Bản xuất đơn hàng</b> (Kênh Người Bán › Đơn hàng › Xuất dữ liệu) → khung giờ mua hàng.
      Tệp bị chia thành nhiều phần thì <b>thả cả vào một lượt</b>.
      <br>Nạp lại cùng một tháng, một ngày thì ghi đè, không nhân đôi.</div>
    <div class="drop" id="dz">
      <div class="drop-ic">📥</div>
      <div><b>Kéo tệp vào đây</b><div class="dim">hoặc bấm để chọn — chọn được nhiều tệp một lúc</div></div>
      <input type="file" id="dzf" accept=".csv,.xlsx" multiple hidden>
    </div>
    <div id="ires"></div>`;

  const el = openModal('Nạp báo cáo quảng cáo tháng', body,
    `<div class="btns end"><div class="grow"></div>
      <button class="btn sm" data-act="closem">Đóng</button>
      <button class="btn pri" id="igo" disabled>Nhập</button></div>`, true);

  const dz = el.querySelector('#dz'), fi = el.querySelector('#dzf');
  const res = el.querySelector('#ires'), btnGo = el.querySelector('#igo');
  let plan = null;

  const fail = msg => {
    plan = null; btnGo.disabled = true;
    res.innerHTML = `<div class="explain warn">⚠︎ ${esc(msg)}</div>`;
  };

  function show(parsed){
    /* Gian hàng: nhận ra từ Mã Người bán trong tệp. Có mã rồi thì không hỏi —
       hỏi lại chỉ tạo thêm một chỗ để bấm nhầm, mà bấm nhầm ở đây là trộn số
       của hai shop vào nhau. Tệp không ghi mã thì mới phải chọn tay. */
    const cu = shopByCode(parsed.shopCode);
    const shop = cu ? {id: cu.id, name: cu.name, moi: false}
                    : {id: '', name: parsed.shopName || 'Gian hàng chưa đặt tên', moi: true};
    /* Tên gian hàng đổi trên Shopee thì cập nhật theo, mã vẫn là mã cũ. */
    const doiTen = cu && parsed.shopName && cu.name !== parsed.shopName ? parsed.shopName : '';

    const ngay = parsed.kieu === 'day';
    const camps = parsed.camps.map(c => Object.assign({}, c, {shopId: shop.id},
      ngay ? {date: parsed.date} : {}));
    const hienCo = !shop.id ? []
                 : ngay ? adDaysIn(parsed.date, shop.id) : adcampsIn(parsed.ym, shop.id);
    const khoa = ngay ? adDayKey : adcampKey;
    /* File ngày: chỉ giữ dòng có tiêu tiền. Chiến dịch hôm đó không tiêu đồng
       nào thì không có gì để soi, mà giữ hết thì mỗi ngày cõng thêm trăm rưỡi
       dòng — ba tháng là đầy chỗ chứa của trình duyệt. Con "đứng im" vẫn
       không lọt lưới: báo cáo bắt nó bằng cách đối chiếu với mốc tháng, chứ
       không dựa vào việc nó có dòng trong file hay không. */
    const giu = ngay ? camps.filter(c => c.cost > 0) : camps;
    /* Hai dòng trong CÙNG một tệp mà ra cùng một danh tính (cùng gian hàng,
       cùng mã sản phẩm, cùng tên chiến dịch) thì gộp lại thành một, cộng số
       vào nhau. Đẩy cả hai vào kho là đẻ ra hai cột cùng một tháng trên biểu
       đồ — đúng lỗi đã gặp. Có gộp thì nói ra, đừng gộp lặng lẽ. */
    const theoKhoa = {}, trung = [];
    giu.forEach(c => {
      const k = khoa(c);
      const cu = theoKhoa[k];
      if (!cu){ theoKhoa[k] = c; return; }
      trung.push(c.name);
      ['impressions','clicks','orders','cost','gmv'].forEach(f => cu[f] += c[f] || 0);
    });
    const rows = Object.keys(theoKhoa).map(k => ({
      c:  theoKhoa[k],
      p:  adcampProduct(theoKhoa[k]),
      ex: hienCo.find(x => khoa(x) === k) || null
    }));
    plan = {parsed, rows, shop, doiTen, ngay, bo: camps.length - giu.length, trung};
    const tong = rows.reduce((t, r) => ({cost: t.cost + r.c.cost, gmv: t.gmv + r.c.gmv}), {cost:0, gmv:0});
    const noi  = rows.filter(r => r.p).length;
    const de   = rows.length - noi;
    const ghi  = rows.filter(r => r.ex).length;
    const xoa  = ngay ? 0 : hienCo.filter(x => !rows.some(r => khoa(r.c) === khoa(x))).length;
    const nhan = ngay ? 'ngày ' + fmtDate(parsed.date) : monthLabel(parsed.ym);
    /* Mốc để so, tính đúng theo NGÀY của tệp chứ không theo hôm nay: nạp bù
       file của hai tuần trước thì mốc phải là tháng trước của ngày đó. */
    /* Cùng kiểu mốc với màn hình sẽ mở ra ngay sau khi nạp, nếu không thì
       con số ở bản xem trước và con số ở trang báo cáo lệch nhau mà không ai
       hiểu vì sao. Tệp của hôm nay mở trang Hôm nay (mốc rộng, trung bình
       mọi tháng), tệp của ngày đã qua mở báo cáo ngày (mốc là tháng gần nhất). */
    const nen = ngay && shop.id
      ? adBaseline(shop.id, parsed.date, null, parsed.date === today() ? 'moi' : 'gan') : null;

    /* Bày mấy dòng đốt nhiều tiền nhất chứ không bày cả trăm dòng: xem trước
       là để biết mình đang nạp đúng tháng đúng shop, không phải để duyệt
       từng dòng. */
    const top = rows.slice().sort((a,b) => b.c.cost - a.c.cost).slice(0, 8);

    res.innerHTML = `
      ${parsed.warn.map(w => `<div class="explain">${esc(w)}</div>`).join('')}
      <div class="explain ${shop.moi ? 'warn' : ''}">
        Gian hàng: <b>${esc(shop.name)}</b>${parsed.shopCode ? ' · mã người bán ' + esc(parsed.shopCode) : ''}.
        ${shop.moi
          ? 'Chưa có trong app nên sẽ được tạo mới. Số của gian hàng này để riêng, không cộng chung với shop khác.'
          : 'Đã có sẵn — số sẽ vào đúng gian hàng này.'}
        ${doiTen ? `<br>Tên trên Shopee đã đổi thành <b>${esc(doiTen)}</b>, app sẽ cập nhật theo.` : ''}
      </div>
      <div class="explain ${ngay ? 'warn' : ''}">Tệp này là <b>${
        ngay ? 'báo cáo MỘT NGÀY — ' + esc(fmtDate(parsed.date))
             : 'báo cáo CẢ THÁNG — ' + esc(monthLabel(parsed.ym))}</b>
        (khoảng ${parsed.days} ngày trong tệp). ${
        ngay
          ? (nen ? 'Sẽ so với trung bình một ngày của ' + esc(nen.nhan) + '.'
                 : 'Gian hàng này chưa có file tháng nào trước ngày đó nên chưa có mốc để so — ' +
                   'vẫn nạp được, nhưng báo cáo sẽ chỉ có số trần. Nạp file tháng gần nhất là có mốc.')
          : 'Sẽ dùng làm mốc cho các báo cáo ngày của tháng sau.'}</div>
      ${sectionTitle('Đọc được ' + rows.length + ' chiến dịch · ' + nhan, '', true)}
      <div class="tiles">
        ${tile('Tổng chi', moneyShort(tong.cost), esc(fmtDate(parsed.from)) + ' – ' + esc(fmtDate(parsed.to)))}
        ${tile('Doanh số', moneyShort(tong.gmv), 'ROAS chung ' + xText(tong.cost ? tong.gmv / tong.cost : null))}
        ${tile('Nối vào sản phẩm', noi + '/' + rows.length, de ? de + ' chiến dịch chưa có sản phẩm' : 'nối hết')}
        ${tile(ghi ? 'Ghi đè' : 'Thêm mới', String(ghi || rows.length),
               ghi ? nhan + ' đã nạp trước đó' : ngay ? 'ngày mới' : 'tháng mới')}
      </div>
      ${plan.trung.length ? `<div class="explain warn">⚠︎ Đã gộp ${plan.trung.length} dòng trùng
        danh tính (cùng gian hàng, cùng mã sản phẩm, cùng tên chiến dịch):
        ${esc(plan.trung.slice(0,3).join(' · '))}${plan.trung.length > 3 ? '…' : ''}.
        Số của chúng được cộng vào nhau. Nếu đây là hai chiến dịch khác nhau thật thì
        đổi tên một con trên Shopee cho phân biệt được.</div>` : ''}
      ${plan.bo ? `<div class="explain">${plan.bo} chiến dịch trong tệp hôm đó không tiêu đồng nào
        nên không lưu lại — không có gì để soi, mà giữ hết thì mỗi ngày cõng thêm trăm rưỡi dòng.
        Con nào tháng trước chạy đều mà hôm nay im bặt thì báo cáo vẫn bắt được, bằng cách đối
        chiếu với mốc tháng chứ không dựa vào việc nó có mặt trong tệp.</div>` : ''}
      ${xoa ? `<div class="explain warn">⚠︎ ${xoa} chiến dịch đang có trong ${esc(nhan)}
        nhưng KHÔNG có trong file này. App giữ nguyên chúng chứ không xoá — nếu bạn xuất file
        thiếu thì dữ liệu cũ vẫn còn, còn nếu Shopee đã bỏ chiến dịch đó thật thì bạn tự xoá.</div>` : ''}
      ${de ? `<div class="explain">${de} chiến dịch chưa nối được vào sản phẩm nào trong app.
        Vẫn nạp bình thường và vẫn được soi — chỉ là chưa hiện trên trang sản phẩm. Thêm sản phẩm
        với đúng mã Shopee lúc nào thì chúng tự nối vào lúc đó, kể cả dữ liệu cũ.</div>` : ''}
      <div class="tblwrap"><table class="tbl sm"><thead><tr><th>Chiến dịch tốn nhiều nhất</th>
        <th class="r">Chi phí</th><th class="r">Doanh số</th><th class="r">ROAS</th></tr></thead><tbody>` +
      top.map(r => {
        const m = adMetrics(r.c);
        return `<tr><td class="ell" style="max-width:260px" title="${esc(r.c.name)}">${esc(r.c.name)}
          <div class="dim">${r.p ? '→ ' + esc(r.p.name) : r.c.sku ? 'mã ' + esc(r.c.sku) + ' · chưa có sản phẩm'
                                                                  : 'chiến dịch tự đặt tên'}</div></td>
          <td class="r">${moneyShort(m.cost)}</td><td class="r">${moneyShort(m.gmv)}</td>
          <td class="r"><b class="${m.roas == null ? '' : m.roas >= 3 ? 'ok' : m.roas < 1.5 ? 'bad' : ''}">${xText(m.roas)}</b></td></tr>`;
      }).join('') + `</tbody></table></div>
      ${rows.length > top.length ? `<div class="dim" style="margin-top:6px">…và ${rows.length - top.length}
        chiến dịch nữa, xem đủ sau khi nhập.</div>` : ''}`;
    btnGo.disabled = false;
  }

  /* ---- xem trước tệp ĐƠN HÀNG ----
     Tệp đơn hàng KHÔNG ghi gian hàng nào ở trong (báo cáo quảng cáo thì có Mã
     Người bán). Nên đây là chỗ duy nhất phải hỏi — và phải hỏi thật, không
     đoán: đoán sai là số của shop này chảy sang shop kia. */
  function showOrders(got){
    const d = got.data;
    const shopIds = adcampShopIds().filter(Boolean);
    const dsShop = shops();
    const cu = ostatOf(d.ym, ui.adShop).length;
    const dinh = ostatPeak(d, 0.3);
    plan = {orders: d, ten: got.ten};

    res.innerHTML = `
      ${d.warn.map(w => `<div class="explain warn">⚠︎ ${esc(w)}</div>`).join('')}
      <div class="explain">Tệp này là <b>bản xuất ĐƠN HÀNG</b> — ${esc(got.ten.length)} tệp,
        ${num(d.orders + d.huyOrders)} đơn, ${esc(fmtDate(d.from))} – ${esc(fmtDate(d.to))}.
        App chỉ lưu phần đã cộng sẵn theo giờ, theo thứ và top ${d.sp.length} sản phẩm;
        từng đơn một thì không giữ.</div>

      ${dsShop.length
        ? `<div class="fld"><label>Đơn của gian hàng nào?</label>
             <select class="inp" id="oshop">${dsShop.map(sh =>
               `<option value="${sh.id}" ${sh.id === ui.adShop ? 'selected' : ''}>${esc(sh.name)}</option>`
             ).join('')}</select>
             <div class="hint">Tệp đơn hàng không ghi gian hàng ở trong, nên phải tự chọn.
               Chọn nhầm là số của hai shop trộn vào nhau.</div></div>`
        : `<div class="fld"><label>Tên gian hàng</label>
             <input class="inp" id="oshopnew" placeholder="vd Waxshop">
             <div class="hint">Chưa có gian hàng nào trong app. Nạp một tệp báo cáo quảng cáo thì
               app tự nhận ra shop từ Mã Người bán; còn ở đây thì đặt tên tay.</div></div>`}

      ${sectionTitle(monthLabel(d.ym), '', true)}
      <div class="tiles">
        ${tile('Đơn đã đặt', dem(d.orders), dem(d.huyOrders) + ' đơn huỷ')}
        ${tile('Sản phẩm bán ra', dem(d.units), 'trên ' + dem(d.spTong) + ' mã')}
        ${tile('Tiền hàng', moneyShort(d.gmv), 'giá bán × số lượng')}
        ${tile('Khung giờ vàng', dinh.gio.map(gioLabel).join(' · '), pctText(dinh.phan, 0) + ' số đơn')}
      </div>
      ${cu ? `<div class="explain warn">⚠︎ Gian hàng này đã có số liệu ${esc(monthLabel(d.ym))} —
        nạp tiếp sẽ ghi đè.</div>` : ''}
      <div class="tblwrap" style="margin-top:10px"><table class="tbl sm"><thead><tr>
        <th>Bán chạy nhất trong tệp</th><th class="r">Tiền hàng</th><th class="r">Giờ đỉnh</th>
      </tr></thead><tbody>` +
      d.sp.slice(0, 6).map(x => `<tr>
        <td class="ell" style="max-width:280px" title="${esc(x.name)}">${esc(x.name)}</td>
        <td class="r">${moneyShort(x.gmv)}</td>
        <td class="r nw">${esc(gioLabel(x.gio.indexOf(Math.max(...x.gio))))}</td></tr>`).join('') +
      `</tbody></table></div>`;
    btnGo.disabled = false;
  }

  async function readFile(files){
    const list = Array.from(files || []);
    if (!list.length) return;
    res.innerHTML = `<div class="dim" style="padding:12px">Đang đọc ${
      list.length > 1 ? list.length + ' tệp' : esc(list[0].name)}…</div>`;
    try {
      const got = await ShopeeFiles.read(list);
      if (got.kieu === 'orders') showOrders(got);
      else show(got.data);
    }
    catch(err){ fail(err.message); }
  }

  dz.addEventListener('click', () => fi.click());
  fi.addEventListener('change', () => readFile(fi.files));
  ['dragenter','dragover'].forEach(ev => dz.addEventListener(ev, e => {
    e.preventDefault(); dz.classList.add('on'); }));
  ['dragleave','drop'].forEach(ev => dz.addEventListener(ev, e => {
    e.preventDefault(); dz.classList.remove('on'); }));
  dz.addEventListener('drop', e => readFile(e.dataTransfer.files));

  btnGo.addEventListener('click', () => {
    if (!plan) return;

    /* ---- tệp đơn hàng ---- */
    if (plan.orders){
      const d = plan.orders;
      const sel = el.querySelector('#oshop'), moi = el.querySelector('#oshopnew');
      let shopId = sel ? sel.value : '';
      if (!shopId){
        const ten = moi ? moi.value.trim() : '';
        if (!ten){ toast('Chưa đặt tên gian hàng'); if (moi) moi.focus(); return; }
        const sh = stamp({name: ten, code:'', note:'', archived:false});
        db.shops.push(sh); shopId = sh.id;
      }
      const cu = db.orderstats.find(x => !x.deleted && x.shopId === shopId && x.ym === d.ym);
      const rec = cu || stamp({});
      Object.assign(rec, {
        shopId, ym:d.ym, from:d.from, to:d.to,
        orders:d.orders, units:d.units, gmv:d.gmv,
        huyOrders:d.huyOrders, huyGmv:d.huyGmv, spTong:d.spTong,
        gio:d.gio, thu:d.thu, sp:d.sp
      });
      stamp(rec);
      if (!cu) db.orderstats.push(rec);
      ensure(); save();
      ui.adShop = shopId; ui.adTab = 'gio'; ui.adGioYm = d.ym;
      closeModal();
      go('adreport', '');
      const dinh = ostatPeak(d, 0.3);
      toast(`${shopName(shopId)} · ${monthLabel(d.ym)}: ${num(d.orders)} đơn` +
            (cu ? ' (ghi đè)' : '') + ' · giờ vàng ' + dinh.gio.map(gioLabel).join(', '));
      return;
    }

    let shopId = plan.shop.id;
    if (!shopId){
      const sh = stamp({name: plan.shop.name, code: plan.parsed.shopCode || '', note:'', archived:false});
      db.shops.push(sh);
      shopId = sh.id;
    } else if (plan.doiTen){
      const sh = db.shops.find(x => x.id === shopId);
      if (sh){ sh.name = plan.doiTen; stamp(sh); }
    }

    const kho = plan.ngay ? db.addays : db.adcamps;
    /* Tệp của HÔM NAY là ảnh chụp giữa ngày, chưa trọn 24 giờ. Đánh dấu lại
       kèm giờ nạp, để mai nó không bị đọc như một ngày đầy đủ. */
    const giuaNgay = plan.ngay && plan.parsed.date === today();
    const them2 = plan.ngay ? {partial: giuaNgay, atHour: giuaNgay ? new Date().getHours() : 23} : {};
    let them = 0, de = 0;
    plan.rows.forEach(r => {
      const rec = r.ex ? kho.find(x => x.id === r.ex.id) : null;
      if (rec){ Object.assign(rec, r.c, {shopId}, them2); stamp(rec); de++; }
      else { kho.push(stamp(Object.assign({}, r.c, {shopId}, them2))); them++; }
    });
    const don = plan.ngay ? pruneAdDays() : 0;
    ensure(); save();

    ui.adShop = shopId; ui.adIssue = ''; ui.adOnlyBad = false; ui.adQ = '';
    ui.adTab = plan.ngay ? (giuaNgay ? 'now' : 'day') : 'month';
    if (plan.ngay) ui.adDate = plan.parsed.date; else ui.adYm = plan.parsed.ym;
    closeModal();
    go('adreport', '');

    const dem = them && de ? `${them} chiến dịch mới, ${de} cập nhật`
              : them       ? `${them} chiến dịch mới`
                           : `đã cập nhật ${de} chiến dịch`;
    if (plan.ngay){
      const chiaNay = giuaNgay ? ostatDayShare(shopId, new Date().getHours()) : null;
      const rp = adDayReport(shopId, plan.parsed.date, chiaNay ? chiaNay.tyLe : null,
                             giuaNgay ? 'moi' : 'gan');
      toast(`${shopName(shopId)} · ngày ${fmtDate(plan.parsed.date)}${giuaNgay ? ' (giữa ngày)' : ''}: ${dem}` +
            (rp.bad.length ? ` · ${rp.bad.length} con cần xem lại` : ' · không có gì bất thường') +
            (don ? ` · đã dọn ${don} dòng ngày cũ` : ''));
    } else {
      const rp = adcampReport(plan.parsed.ym, shopId);
      toast(`${shopName(shopId)} · ${monthLabel(plan.parsed.ym)}: ${dem}` +
            (rp.bad.length ? ` · ${rp.bad.length} con cần xem lại` : ' · không con nào bị gắn cờ'));
    }
  });
}

/* Gửi tóm tắt báo cáo ngày vào Telegram.

   Vì sao có nút này bên cạnh việc chụp màn hình: chụp thì phải nhớ chụp, mà
   người nạp file là người bận nhất. Bấm một nút thì chủ nhận được ngay, và
   quan trọng hơn — hôm nào KHÔNG có tin nhắn thì chủ biết là hôm đó chưa ai
   nạp file, chứ ảnh chụp thiếu thì không để lại dấu vết gì.

   Chữ do máy chủ bọc lại và có ghi tên người gửi, nên đây không phải một
   đường để nhân viên nhắn gì tuỳ ý vào Telegram của chủ. */
async function sendDayReport(date){
  const shopIds = adcampShopIds();
  const shopId  = shopIds.includes(ui.adShop) ? ui.adShop : '';
  /* Báo cáo giữa ngày phải co mốc lại y như trên màn hình — gửi số nửa ngày
     kèm mốc cả ngày là mỗi sáng chủ nhận một tin nhắn báo động giả. */
  /* Đi theo TAB đang mở, không theo ngày: nút này nằm dưới một tấm thẻ mà
     người bấm vừa đọc xong, nên tin nhắn phải là đúng tấm thẻ đó. Tab Hôm nay
     co mốc theo giờ và lấy trung bình mọi tháng; tab Hôm qua so với tháng gần
     nhất, cả ngày. Quyết định theo ngày thì mở tab Hôm qua xem tệp của hôm
     nay sẽ gửi đi một bộ số khác hẳn thứ đang hiện trên màn hình. */
  const laNow = ui.adTab === 'now';
  const nay = laNow && date === today() ? adNowOf(shopId) : null;
  const chia = nay && nay.partial ? ostatDayShare(shopId, nay.atHour) : null;
  const rp = adDayReport(shopId, date, chia ? chia.tyLe : null, laNow ? 'moi' : 'gan');
  const ten = shopId ? shopName(shopId) : shopIds.length > 1 ? 'Tất cả gian hàng' : shopName(shopIds[0] || '');

  const d = v => v == null ? '' : (v > 0 ? ' (+' : ' (') + v.toFixed(0) + '%)';
  const dong = [];
  dong.push('Ngày ' + fmtDate(date) + ' · ' + ten +
            (chia ? ' · số chụp lúc ' + gioLabel(nay.atHour) : ''));
  if (chia) dong.push('Mới đi được ' + pctText(chia.tyLe * 100, 0) + ' của ngày — mốc đã co theo.');
  if (rp.nen) dong.push('So với trung bình một ngày của ' + rp.nen.nhan);
  dong.push('');
  dong.push('View: ' + dem(rp.sum.impressions) + d(rp.dImp));
  dong.push('CTR: ' + pctText(rp.sum.ctr, 2) + d(rp.dCtr));
  dong.push('CVR: ' + pctText(rp.sum.cvr, 2) + d(rp.dCvr));
  dong.push('Chi phí: ' + moneyShort(rp.sum.cost) + d(rp.dCost));
  dong.push('GMV: ' + moneyShort(rp.sum.gmv) + d(rp.dGmv));
  dong.push('ROAS: ' + xText(rp.sum.roas) + d(rp.dRoas));
  dong.push('Đơn: ' + dem(rp.sum.orders) + d(rp.dOrders));
  dong.push('');
  dong.push(adDayVerdict(rp));
  if (rp.nen){
    const dx = adDiagnose(rp.nen.total, rp.sum);
    if (dx && dx.tag !== 'Đứng yên'){ dong.push(''); dong.push(dx.tag + ': ' + dx.text); }
  }

  AD_DAY_FLAG_IDS.filter(k => rp.byFlag[k].length).forEach(k => {
    const F = AD_DAY_FLAGS[k];
    dong.push('');
    dong.push(F.icon + ' ' + F.label + ' — ' + rp.byFlag[k].length + ' chiến dịch:');
    rp.byFlag[k].slice(0, 4).forEach(r => {
      /* Kèm luôn "gãy ở khúc nào" — người đọc tin nhắn này trên điện thoại
         không mở app ra dò từng chỉ số được. */
      dong.push('· ' + r.c.name.slice(0, 60) +
        ' — ' + (r.vang ? 'không chạy' : moneyShort(r.m.cost)) +
        (r.b ? ' / thường ' + moneyShort(r.b.cost) : '') +
        ' · ROAS ' + xText(r.m.roas) + (r.dx ? ' · ' + r.dx.tag : ''));
    });
    if (rp.byFlag[k].length > 4) dong.push('· …và ' + (rp.byFlag[k].length - 4) + ' con nữa');
  });

  try {
    await Server.tgReport(dong.join('\n'));
    toast('Đã gửi vào Telegram');
  } catch(e){
    toast('Không gửi được: ' + e.message);
  }
}

/* ============================================================
   VIỆC ĐÃ LÀM TRÊN MỘT CHIẾN DỊCH

   Ghi lại "tôi vừa động vào con này" rồi hẹn ngày đo lại. Kể từ lúc ghi,
   con đó rời khỏi danh sách cần xem lại — không phải vì nó hết vấn đề, mà
   vì đã có người nhận và có hạn. Tới hạn thì nó quay lại kèm số trước sau.
   ============================================================ */
/* Số hiện tại của một chiến dịch, ưu tiên bản ghi ngày mới nhất rồi mới tới
   tháng. Chụp lại lúc ghi việc để tới ngày đo còn có cái mà so — không chụp
   thì lúc đó chỉ còn số mới, mà số mới một mình thì không nói lên điều gì. */
function adFixSnap(key){
  const ng = addays().filter(c => adDayKey(c) === key).sort((a,b) => a.date.localeCompare(b.date));
  const th = adcamps().filter(c => adcampKey(c) === key).sort((a,b) => a.ym.localeCompare(b.ym));
  const c  = ng.length ? ng[ng.length-1] : th.length ? th[th.length-1] : null;
  if (!c) return {base:null, baseLabel:''};
  const lay = x => ({impressions:x.impressions||0, clicks:x.clicks||0, orders:x.orders||0,
                     cost:x.cost||0, gmv:x.gmv||0});
  return {base: lay(c), baseLabel: c.date ? 'ngày ' + fmtDate(c.date) : monthLabel(c.ym)};
}

async function adFixForm(campId, fixId){
  const c = campId ? adcampFind(campId) : null;
  const cu = fixId ? adfixes().find(x => x.id === fixId) : null;
  if (!c && !cu){ toast('Không tìm thấy chiến dịch này'); return; }
  const key = cu ? cu.campKey : adcampKey(c);
  const isNew = !cu;

  await loadNames();
  const toi = Server.name() || '';
  /* Mặc định giao cho chính người đang ghi: phần lớn trường hợp ai thấy thì
     người đó sửa, và một ô đã điền sẵn đúng thì không ai bỏ trống nó. */
  const nguoi = nameCfg || [];
  const macDinh = cu ? cu.who
    : (nguoi.find(u => u.name === toi) || {}).id || '';

  const f = cu || {type:'bid', date: today(), reviewDays:7, who: macDinh, detail:'', mute:false};
  const chup = isNew ? adFixSnap(key) : {base: cu.base, baseLabel: cu.baseLabel};

  formModal({
    title: isNew ? 'Ghi việc đã làm' : 'Sửa việc đã ghi',
    values: Object.assign({}, f, {reviewDays: String(f.reviewDays || 7)}),
    wide: true,
    extra: `<div class="explain"><b>${esc(cu ? cu.name : c.name)}</b><br>
      Ghi xong, chiến dịch này rời khỏi danh sách <b>cần xem lại</b> cho tới ngày hẹn — báo cáo
      mỗi sáng chỉ còn những con mới hỏng. Tới ngày hẹn nó quay lại, kèm số trước và số sau để
      bạn chấm xem việc vừa làm có ăn thua gì không.${chup.baseLabel
        ? '<br>Số làm mốc lấy từ <b>' + esc(chup.baseLabel) + '</b>.' : ''}</div>`,
    fields: [
      {k:'type', l:'Đã làm gì', t:'select', half:true,
       opts: AD_FIX_TYPE_IDS.map(k => [k, AD_FIX_TYPES[k].icon + ' ' + AD_FIX_TYPES[k].label])},
      {k:'date', l:'Làm ngày', t:'date', half:true},
      nguoi.length
        ? {k:'who', l:'Ai phụ trách', t:'select',
           opts: [['', '— chưa giao cho ai —']].concat(nguoi.map(u => [u.id, u.name])),
           hint:'Tới hạn đo lại, tên người này hiện ngay trong cảnh báo và trong tin Telegram'}
        : {k:'whoName', l:'Ai phụ trách', t:'text', ph:'gõ tên người phụ trách',
           hint:'Không đọc được danh sách tài khoản nên đành gõ tay'},
      {k:'detail', l:'Làm cụ thể thế nào', t:'textarea', rows:2,
       ph:'hạ ROAS mục tiêu từ 9 xuống 6,5 · tăng ngân sách ngày lên 300k'},
      {k:'reviewDays', l:'Đo lại sau', t:'select', half:true,
       opts: [['3','3 ngày — đủ để thấy chi phí đổi'], ['7','7 ngày — đủ một tuần số liệu'],
              ['14','14 ngày'], ['30','30 ngày']]},
      /* Nhãn của ô tick nằm ở `ph` chứ không phải `l`: form vẽ ô tick kèm chữ
         ngay bên cạnh và bỏ hẳn nhãn phía trên. */
      {k:'mute', l:'', t:'check', half:true, ph:'Cố ý để vậy — đừng gắn cờ con này nữa',
       hint:'Dùng cho con tự tay tắt hẳn. Chọn ô này thì không hẹn ngày, và nó im cho tới khi bạn xoá việc này'}
    ],
    onSave(v){
      if (!v.date){ toast('Chọn ngày làm'); return false; }
      const rec = isNew ? stamp({}) : db.adfixes.find(x => x.id === cu.id);
      if (!rec) return;
      Object.assign(rec, v);
      rec.campKey = key;
      if (isNew){
        rec.shopId = c.shopId || '';
        rec.name   = c.name || '';
        rec.sku    = c.sku || '';
        rec.base   = chup.base;
        rec.baseLabel = chup.baseLabel;
      }
      rec.mute = !!v.mute;
      rec.reviewDays = rec.mute ? 0 : (+v.reviewDays || 7);
      rec.reviewAt = rec.mute ? '' : addDays(rec.date, rec.reviewDays);
      /* Chụp lại tên người phụ trách chứ không chỉ giữ id: danh sách tài
         khoản phải gọi máy chủ mới có, mà cảnh báo thì phải đọc được cả lúc
         mất mạng. Đổi tên tài khoản về sau thì bản ghi cũ giữ tên cũ — đúng
         hơn là hiện một ô trống. */
      if (v.who){
        const u = (nameCfg || []).find(x => x.id === v.who);
        rec.whoName = u ? u.name : (rec.whoName || '');
      } else if (!v.whoName) rec.whoName = '';

      /* Một chiến dịch chỉ nên có một việc đang mở. Ghi việc mới thì khép
         việc cũ lại — hai thay đổi chồng nhau thì tới ngày đo không tách
         được cái nào có tác dụng. */
      if (isNew)
        adFixesOf(key).forEach(x => {
          if (x.done) return;
          /* Khép lại nhưng KHÔNG chấm hộ: gán đại "Không đổi" là bịa ra một
             kết luận chưa ai đo, mà bảng nhật ký sau này đọc nó như thật. */
          x.done = true;
          x.verdictNote = (x.verdictNote ? x.verdictNote + ' · ' : '') + 'khép lại vì có việc mới';
          stamp(x);
        });
      stamp(rec);
      if (isNew) db.adfixes.push(rec);
      ensure(); save();
      toast(rec.mute ? 'Đã ẩn cờ cho chiến dịch này'
                     : 'Đã ghi · sẽ nhắc lại ngày ' + fmtDate(rec.reviewAt) +
                       (rec.whoName ? ' · ' + rec.whoName : ''));
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá việc này khỏi nhật ký? Chiến dịch sẽ quay lại danh sách cần xem lại.')) return false;
      const rec = db.adfixes.find(x => x.id === cu.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
}

/* Chấm kết quả: bày số lúc ghi việc cạnh số bây giờ rồi hỏi một câu. */
function adFixJudge(id){
  const f = adfixes().find(x => x.id === id);
  if (!f){ toast('Không tìm thấy việc này'); return; }
  const nay = adFixSnap(f.campKey);
  const a = f.base ? adMetrics(f.base) : null;
  const b = nay.base ? adMetrics(nay.base) : null;
  const d = (x, y) => x && y != null ? (y - x) / x * 100 : null;
  const dong = (l, fmt, k, tot) => `<tr><td>${l}</td>
    <td class="r dim">${a ? fmt(a[k]) : '—'}</td>
    <td class="r"><b>${b ? fmt(b[k]) : '—'}</b></td>
    <td class="r">${a && b ? (deltaChip(d(a[k], b[k]), tot) || '—') : '—'}</td></tr>`;

  formModal({
    title: 'Chấm kết quả',
    values: {verdict:'', verdictNote:''},
    wide: true,
    saveLabel: 'Khép việc này',
    extra: `<div class="explain"><b>${esc(f.name)}</b><br>
        ${AD_FIX_TYPES[f.type].icon} ${esc(AD_FIX_TYPES[f.type].label)} ngày ${esc(fmtDate(f.date))}${
        f.whoName ? ' · ' + esc(f.whoName) : ''}${f.detail ? '<br>' + esc(f.detail) : ''}</div>
      <div class="tblwrap" style="margin-bottom:12px"><table class="tbl sm ptbl">
        <thead><tr><th>Chỉ số</th>
          <th class="r">Lúc ghi việc<div class="dim" style="font-weight:400">${esc(f.baseLabel || '—')}</div></th>
          <th class="r">Bây giờ<div class="dim" style="font-weight:400">${esc(nay.baseLabel || '—')}</div></th>
          <th class="r">Đổi</th></tr></thead>
        <tbody>
          ${dong('View', v => dem(v), 'impressions', null)}
          ${dong('CTR', v => pctText(v, 2), 'ctr', true)}
          ${dong('CVR', v => pctText(v, 2), 'cvr', true)}
          ${dong('Chi phí', moneyShort, 'cost', null)}
          ${dong('GMV', moneyShort, 'gmv', true)}
          ${dong('ROAS', xText, 'roas', true)}
        </tbody></table></div>
      ${a && b && f.baseLabel === nay.baseLabel
        ? `<div class="explain warn">⚠︎ Hai cột đang lấy từ cùng một bản ghi
           (${esc(f.baseLabel)}) nên chưa có gì đổi để đo. Nạp tệp mới rồi hãy chấm.</div>` : ''}`,
    fields: [
      {k:'verdict', l:'Việc vừa làm có ăn thua không', t:'select',
       opts: [['', '— chọn một —']].concat(Object.keys(VERDICTS).map(k => [k, VERDICTS[k].label]))},
      {k:'verdictNote', l:'Ghi lại để lần sau còn nhớ', t:'textarea', rows:2,
       ph:'hạ ROAS mục tiêu xuống 6,5 thì chi phí lên gấp đôi mà ROAS vẫn giữ — giữ mức này'}
    ],
    onSave(v){
      if (!v.verdict){ toast('Chọn kết luận'); return false; }
      const rec = db.adfixes.find(x => x.id === f.id);
      if (!rec) return;
      rec.verdict = v.verdict; rec.verdictNote = v.verdictNote || '';
      rec.done = true; rec.doneAt = today();
      stamp(rec); ensure(); save();
      toast('Đã khép việc · ' + VERDICTS[v.verdict].label);
    }
  });
}

/* Ngưỡng ROAS của một sản phẩm. Một ô duy nhất — mở form sửa sản phẩm đầy
   đủ chỉ để gõ một con số thì lần nào cũng phải cuộn đi tìm. */
function roasTargetForm(id){
  const p = productOf(id);
  if (!p) return;
  formModal({
    title: 'ROAS đã tối ưu — ' + p.name,
    values: {roasTarget: p.roasTarget || ''},
    saveLabel: 'Lưu ngưỡng',
    extra: `<div class="explain">Đây là mốc bạn đã dò ra là chạy ổn cho riêng sản phẩm này.
      Người vào sau chỉnh giá thầu <b>quanh mức đó</b> thay vì dò lại từ đầu, và app dùng chính
      nó để gắn cờ những chiến dịch đang chạy dưới ngưỡng.</div>`,
    fields: [
      {k:'roasTarget', l:'ROAS đã tối ưu', t:'text', ph:'vd 8,5',
       hint:'Để trống hoặc 0 nếu chưa chốt được mức nào'}
    ],
    onSave(v){
      const rec = db.products.find(x => x.id === p.id);
      if (!rec) return;
      rec.roasTarget = parseX(v.roasTarget);
      stamp(rec); ensure(); save();
      toast(rec.roasTarget ? 'Ngưỡng ROAS: ' + xText(rec.roasTarget) : 'Đã bỏ ngưỡng ROAS');
    }
  });
}

function spImportModal(presetProduct){
  /* Kể cả sản phẩm đã ngưng theo dõi: bỏ nó ra khỏi danh sách đối chiếu thì
     nạp lại số liệu của nó sẽ đẻ ra một bản ghi trùng tên thay vì báo lỗi. */
  const ps = products();
  const body = `
    <div class="explain">Lấy file ở <b>Kênh Người Bán › Phân tích bán hàng › Hiệu suất sản phẩm</b>,
      chọn khoảng <b>một tuần</b> rồi bấm Xuất dữ liệu. Muốn có cả phần "doanh thu đến từ đâu"
      thì xuất <b>riêng từng sản phẩm</b> — xuất cả shop thì Shopee gộp số liệu kênh lại,
      không tách theo sản phẩm được.</div>
    <div class="drop" id="dz">
      <div class="drop-ic">📥</div>
      <div><b>Kéo file .xlsx vào đây</b><div class="dim">hoặc bấm để chọn file</div></div>
      <input type="file" id="dzf" accept=".xlsx" hidden>
    </div>
    <details class="det"><summary>Không tải được file? Dán bảng vào đây</summary>
      <div class="dim" style="margin:8px 0">Mở file bằng Excel/Google Sheet, bôi đen <b>cả dòng
        tiêu đề</b> lẫn dòng số liệu rồi dán. App đọc theo tên cột nên không cần bạn chỉ cột nào là gì.</div>
      <textarea class="inp mono" id="pt" data-no-list data-no-autocap rows="4"
        placeholder="Ngày&#9;Sản phẩm&#9;Mã sản phẩm&#9;Lượt hiển thị sản phẩm&#9;…"></textarea>
      <div class="btns" style="margin-top:8px"><button class="btn sm" id="ptgo">Đọc bảng đã dán</button></div>
    </details>
    <div id="ires"></div>`;

  const el = openModal('Nạp số liệu tuần từ Shopee', body,
    `<div class="btns end"><div class="grow"></div>
      <button class="btn sm" data-act="closem">Đóng</button>
      <button class="btn pri" id="igo" disabled>Nhập</button></div>`, true);

  const dz = el.querySelector('#dz'), fi = el.querySelector('#dzf');
  const res = el.querySelector('#ires'), btnGo = el.querySelector('#igo');
  let plan = null;

  const fail = msg => {
    plan = null; btnGo.disabled = true;
    res.innerHTML = `<div class="explain warn">⚠︎ ${esc(msg)}</div>`;
  };

  /* Khớp dòng trong file với một sản phẩm đã có.
     Tìm ứng viên theo mã trước (Shopee không đổi mã), rồi mới tới tên. Tìm
     được rồi vẫn phải qua spMatch() — kể cả khi bạn đã chọn sẵn sản phẩm.
     Chỗ "đã chọn sẵn" chính là chỗ nguy hiểm nhất: mở trang sản phẩm A rồi
     kéo nhầm file của sản phẩm B vào là số liệu của B chảy thẳng vào A mà
     không có gì báo. */
  function matchProduct(row){
    const sku = norm(row.sku);
    if (sku){
      const bySku = ps.find(p => norm(p.shopeeSku || p.sku) === sku);
      if (bySku) return bySku;
    }
    const nm = norm(row.name);
    const byName = ps.find(p => norm(p.shopeeName || p.name) === nm);
    if (byName) return byName;
    const loose = ps.filter(p => norm(p.name).includes(nm) || nm.includes(norm(p.name)));
    return loose.length === 1 ? loose[0] : null;
  }

  function show(parsed){
    const rows = parsed.weeks.map(r => {
      const p = presetProduct ? productOf(presetProduct) : matchProduct(r);
      const chk = p ? spMatch(p, r) : null;
      const ex = p && chk && chk.ok
        ? db.spweeks.find(x => !x.deleted && x.productId === p.id &&
                               x.from === r.from && x.to === r.to)
        : null;
      return {r, p, chk, ex};
    });
    plan = {rows, channels: parsed.channels};
    const nNew  = rows.filter(x => x.p && x.chk.ok && !x.ex).length;
    const nUpd  = rows.filter(x => x.p && x.chk.ok && x.ex).length;
    const nChan = rows.filter(x => x.p && !x.chk.ok).length;
    /* Đếm SỐ SẢN PHẨM sẽ tạo, không phải số dòng chưa khớp: một tệp bốn tuần
       của cùng một sản phẩm có bốn dòng chưa khớp nhưng chỉ tạo một sản phẩm. */
    const nMoi = new Set(rows.filter(x => !x.p).map(x => norm(x.r.sku) || norm(x.r.name))).size;

    res.innerHTML = `
      ${parsed.warn.map(w => `<div class="explain">${esc(w)}</div>`).join('')}
      ${nChan ? `<div class="explain warn">⚠︎ <b>${nChan} dòng bị chặn</b> vì không khớp với
        sản phẩm đang nhắm tới. App khoá mỗi sản phẩm với đúng một sản phẩm trên Shopee
        (tên + mã) từ lần nạp đầu — nạp nhầm số của sản phẩm khác vào đây thì biểu đồ vẫn
        liền mạch mà mọi kết luận sau đó đều sai, nên thà chặn.</div>` : ''}
      ${sectionTitle('Đọc được ' + rows.length + ' dòng', '', true)}
      <div class="tblwrap"><table class="tbl sm"><thead><tr><th>Tuần</th><th>Sản phẩm trong file</th>
        <th>Vào sản phẩm nào</th><th class="r">Hiển thị</th><th class="r">Người mua</th>
        <th class="r">Doanh thu</th></tr></thead><tbody>` +
      rows.map((x, i) => {
        const m = spMetrics(x.r);
        const chan = x.p && !x.chk.ok;
        let ô;
        if (chan)
          ô = `<b class="bad">✕ Chặn — ${esc(x.p.name)}</b><div class="dim">${esc(x.chk.text)}</div>`;
        else if (x.p)
          ô = `<b>${esc(x.p.name)}</b><div class="dim ${x.chk.level === 'warn' ? 'warn' : ''}">${
                esc(x.chk.text)}${x.ex ? ' · ghi đè tuần đã có' : ''}</div>` +
              (x.chk.rename ? `<label class="chk"><input type="checkbox" data-rn="${i}" checked>
                 cập nhật tên đã khoá theo file</label>` : '');
        else
          ô = `<label class="chk"><input type="checkbox" data-mk="${i}" checked>
                 tạo sản phẩm mới &amp; khoá theo tên + mã này</label>`;
        return `<tr class="${chan ? 'rowbad' : ''}">
          <td>${esc(fmtShort(x.r.from))}–${esc(fmtShort(x.r.to))}</td>
          <td class="ell" style="max-width:200px" title="${esc(x.r.name)}">${esc(x.r.name)}
            ${x.r.sku ? `<div class="dim">mã ${esc(x.r.sku)}</div>` : '<div class="dim bad">không có mã</div>'}</td>
          <td>${ô}</td>
          <td class="r">${num(m.impV)}</td><td class="r">${num(m.buyers)}</td>
          <td class="r">${moneyShort(m.gmv)}</td></tr>`;
      }).join('') + `</tbody></table></div>
      <div class="dim" style="margin-top:8px">
        ${nNew ? nNew + ' tuần mới · ' : ''}${nUpd ? nUpd + ' tuần ghi đè · ' : ''}
        ${nMoi ? nMoi + (nMoi === 1 ? ' sản phẩm sẽ tạo mới · ' : ' sản phẩm sẽ tạo mới · ') : ''}${
          nChan ? nChan + ' dòng bị chặn · ' : ''}
        ${plan.channels ? 'có kèm doanh thu theo kênh' : 'không có doanh thu theo kênh'}
      </div>`;
    btnGo.disabled = !rows.some(x => !x.p || x.chk.ok);
  }

  async function readFile(f){
    if (!f) return;
    res.innerHTML = `<div class="dim" style="padding:12px">Đang đọc ${esc(f.name)}…</div>`;
    try { show(await ShopeeFile.parseFile(f)); }
    catch(e){ fail(e.message); }
  }

  dz.addEventListener('click', () => fi.click());
  fi.addEventListener('change', () => readFile(fi.files[0]));
  ['dragenter','dragover'].forEach(ev => dz.addEventListener(ev, e => {
    e.preventDefault(); dz.classList.add('over');
  }));
  ['dragleave','drop'].forEach(ev => dz.addEventListener(ev, e => {
    e.preventDefault(); dz.classList.remove('over');
  }));
  dz.addEventListener('drop', e => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) readFile(f);
  });
  el.querySelector('#ptgo').addEventListener('click', () => {
    try { show(ShopeeFile.parseText(el.querySelector('#pt').value)); }
    catch(e){ fail(e.message); }
  });

  btnGo.addEventListener('click', () => {
    if (!plan) return;
    let added = 0, updated = 0, made = 0, chan = 0, doiTen = 0;
    /* Một tệp nhiều tuần có CÙNG sản phẩm ở mỗi dòng. Không nhớ lại cái vừa
       tạo thì mỗi tuần đẻ ra một bản ghi sản phẩm mới trùng tên — và người
       dùng chỉ phát hiện khi thấy sản phẩm của mình nhân lên bốn lần. */
    const vuaTao = {};
    plan.rows.forEach((x, i) => {
      let p = x.p;
      if (p && !x.chk.ok){ chan++; return; }
      const khoa = norm(x.r.sku) || norm(x.r.name);
      if (!p && vuaTao[khoa]) p = vuaTao[khoa];
      else if (!p){
        const cb = res.querySelector(`[data-mk="${i}"]`);
        if (cb && !cb.checked) return;
        p = stamp({name: x.r.name, sku: x.r.sku, brand:'', url:'', note:'', price:0,
                   archived:false, spStatus:'watch',
                   shopeeName: x.r.name, shopeeSku: x.r.sku});
        db.products.push(p); vuaTao[khoa] = p; made++;
      } else {
        /* Khoá lại những gì còn thiếu. Khoá theo tên trước rồi lần sau mới có
           mã thì phải ghi mã vào — không thì nó mãi không có bằng chứng chính. */
        let doi = false;
        if (!p.shopeeName){ p.shopeeName = x.r.name; doi = true; }
        if (!p.shopeeSku && x.r.sku){ p.shopeeSku = x.r.sku; doi = true; }
        if (!p.sku && x.r.sku){ p.sku = x.r.sku; doi = true; }
        if (doi) stamp(p);
        const rn = res.querySelector(`[data-rn="${i}"]`);
        if (x.chk.rename && rn && rn.checked){
          p.shopeeName = x.chk.rename; stamp(p); doiTen++;
        }
      }
      const ex = db.spweeks.find(y => !y.deleted && y.productId === p.id &&
                                      y.from === x.r.from && y.to === x.r.to);
      const rec = ex || stamp({productId: p.id, note:''});
      SP_COUNTS.forEach(f => rec[f] = x.r[f] || 0);
      rec.gmv = x.r.gmv; rec.cGmv = x.r.cGmv;
      rec.from = x.r.from; rec.to = x.r.to;
      if (plan.channels && plan.rows.length === 1){
        rec.ch  = Object.assign({}, plan.channels.ch);
        rec.src = Object.assign({search:0, rec:0, shop:0, cart:0, promo:0, other:0},
                                plan.channels.src || {});
        rec.chFrom = plan.channels.from || '';
        rec.chTo   = plan.channels.to || '';
      }
      stamp(rec);
      if (ex) updated++; else { db.spweeks.push(rec); added++; }
    });
    if (made) linkProducts();
    ensure(); save(); closeModal();
    const first = plan.rows.find(x => x.p && x.chk.ok) || plan.rows.find(x => x.p);
    if (first && first.p) go('sp', first.p.id); else render();
    toast(`Đã nạp ${added} tuần mới` + (updated ? `, cập nhật ${updated} tuần` : '') +
          (made ? `, tạo ${made} sản phẩm` : '') + (doiTen ? `, cập nhật ${doiTen} tên` : '') +
          (chan ? ` · BỎ QUA ${chan} dòng không khớp` : ''));
  });
}

/* ============================================================
   SẢN PHẨM MỚI/* ============================================================
   SẢN PHẨM MỚI
   ============================================================ */
function ideaForm(i){
  const isNew = !i;
  i = i || {stage:'idea', score:{}, checks:{}, dates:{idea: today()}};

  formModal({
    title: isNew ? 'Ý tưởng sản phẩm mới' : (i.name || 'Sửa ý tưởng'),
    values: i, wide: true,
    saveLabel: isNew ? 'Thêm ý tưởng' : 'Lưu',
    extra: `<div class="explain">Bốn trục do <b>bạn</b> chấm, không phải máy. Chưa lên sàn thì
      không có số nào để tính — mọi con số máy đưa ra lúc này đều là đoán. Trục nào để 0 thì
      app coi là <b>chưa chấm</b> và không tính vào điểm, chứ không tính là 0 điểm.</div>`,
    fields: [
      {k:'name', l:'Tên / mô tả ngắn', t:'text', req:true, ph:'Sáp vuốt tóc mờ giữ nếp mạnh'},
      {k:'stage', l:'Đang ở chặng', t:'select', half:true,
       opts: IDEA_STAGES.map(s => [s.id, s.icon + ' ' + s.label])},
      {k:'category', l:'Ngành hàng', t:'text', half:true, ph:'Tạo kiểu tóc nam'},
      {k:'brand', l:'Thương hiệu dự kiến', t:'text', half:true, list: allBrands()},
      {k:'source', l:'Ý tưởng từ đâu', t:'text', half:true,
       ph:'shop X bán 2k đơn/tháng · khách hỏi nhiều · đang trend TikTok'},
      {t:'sec', l:'Tiền — điền được bao nhiêu thì điền, để trống thì app không đoán'},
      {k:'price', l:'Giá bán dự kiến', t:'money', half:true},
      {k:'cost',  l:'Giá vốn, cả ship về', t:'money', half:true,
       hint:'Chưa trừ phí sàn và voucher — nhớ tính khi xem lời'},
      {k:'compPrice', l:'Giá đối thủ đang bán', t:'money', half:true},
      {t:'sec', l:'Chấm bốn trục'},
      ...IDEA_AXES.map(a => ({k:'score.' + a.id, l:a.label, t:'stars', hint:a.hint})),
      {t:'sec', l:'Nguồn hàng'},
      {k:'supplier', l:'Nhà cung cấp / nơi lấy hàng', t:'text', half:true},
      {k:'link', l:'Link tham khảo', t:'text', half:true, ph:'link đối thủ hoặc nguồn hàng'},
      {t:'sec', l:'Việc kế tiếp — không đặt thì ý tưởng này sẽ nằm im'},
      {k:'nextNote', l:'Việc kế tiếp là gì', t:'text', half:true, ph:'gọi NCC hỏi giá 100 cái'},
      {k:'nextAt', l:'Hẹn ngày', t:'date', half:true,
       hint:'Có ngày này thì app và Telegram mới nhắc được'},
      {t:'sec', l:'Phải xong trước khi đăng bán'},
      {k:'checks', l:'', t:'checks', opts: IDEA_CHECKS},
      {k:'note', l:'Ghi chú', t:'textarea', rows:3},
      {k:'killReason', l:'Nếu dừng thì vì sao', t:'text',
       ph:'giá vốn cao quá · nguồn hàng không ổn định · đối thủ quá mạnh'}
    ],
    onSave(v){
      if (!v.name || !v.name.trim()){ toast('Đặt tên cho ý tưởng đã'); return false; }
      const rec = isNew ? stamp({}) : db.ideas.find(x => x.id === i.id);
      const cu = rec.stage;
      nestForm(rec, v);
      /* Ghi mốc ngày cho chặng vừa chuyển tới. Đây là thứ duy nhất về sau cho
         biết một ý tưởng đứng ở mỗi chặng bao lâu, tức là khâu nào đang tắc. */
      if (!rec.dates) rec.dates = {};
      if (rec.stage !== cu && IDEA_STAGE[rec.stage] && !rec.dates[rec.stage])
        rec.dates[rec.stage] = today();
      stamp(rec);
      if (isNew) db.ideas.push(rec);
      ensure(); save();
      toast(isNew ? 'Đã thêm ý tưởng' : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      if (!confirm(`Xoá ý tưởng "${i.name}"?`)) return false;
      const rec = db.ideas.find(x => x.id === i.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá'); render();
    }
  });
}

/* Lên sàn: tạo bản ghi sản phẩm thật rồi nối vào, để từ đây nó chảy tiếp
   sang Cải thiện sản phẩm và Shopee Ads mà không phải gõ lại. */
function ideaGoLive(id){
  const i = db.ideas.find(x => x.id === id && !x.deleted);
  if (!i) return;
  if (i.productId){ go('sp', i.productId); return; }
  const thieu = IDEA_CHECKS.filter(c => !i.checks[c.id]);
  if (!confirm(`Tạo sản phẩm "${i.name}" và chuyển ý tưởng sang chặng "Đã lên sàn"?` +
      (thieu.length ? `\n\nCòn ${thieu.length} việc chưa tick:\n• ` +
        thieu.slice(0,4).map(c => c.label).join('\n• ') +
        (thieu.length > 4 ? `\n• …và ${thieu.length - 4} việc nữa` : '') : ''))) return;

  const p = stamp({name: i.name, sku:'', brand: i.brand || '', url: i.link || '',
                   price: i.price || 0, archived:false,
                   note: [i.note, i.supplier ? 'Nguồn: ' + i.supplier : '',
                          i.cost ? 'Giá vốn: ' + money(i.cost) : ''].filter(Boolean).join('\n')});
  db.products.push(p);
  i.productId = p.id;
  i.stage = 'live';
  if (!i.dates.live) i.dates.live = today();
  i.nextAt = addDays(today(), 7);
  i.nextNote = i.nextNote || 'Nạp số liệu Shopee tuần đầu để có mốc gốc';
  stamp(i);
  linkProducts(); ensure(); save();
  go('sp', p.id);
  toast('Đã tạo sản phẩm · nạp số liệu tuần đầu làm mốc gốc');
}

/* ============================================================
   TÌM KIẾM
   ============================================================ */
/* Trang trong menu khớp chữ đang gõ — kể cả trang đã ẩn (✎ Sắp lại menu) */
function trangTim(q){
  const k = norm(q);
  if (!k) return [];
  return navDuoc().map(n => { const l = norm(n.label), d = norm(TITLES[n.id] || ''), t = norm(n.tk || '');
    return {n, w: l.startsWith(k) ? 4 : l.includes(k) ? 3 : d.includes(k) ? 2 : (' ' + t).includes(' ' + k) ? 1 : 0}; })
    .filter(x => x.w).sort((x, y) => y.w - x.w).map(x => x.n);
}
/* Trang vừa mở gần đây (trên máy này) — bày sẵn khi ô tìm còn trống */
const GAN_KEY = 'kolhub.navGan';
const ganDoc = () => { try { const a = JSON.parse(localStorage.getItem(GAN_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch(e){ return []; } };
function ganGhi(id){
  if (!NAV.some(n => n.id === id)) return;
  const a = ganDoc(); if (a[0] === id) return;
  try { localStorage.setItem(GAN_KEY, JSON.stringify([id].concat(a.filter(x => x !== id)).slice(0, 7))); } catch(e){}
}
function searchModal(){
  const san = document.getElementById('sq');
  if (san){ san.focus(); san.select(); return; }
  const el = openModal('Tìm nhanh',
    `<input class="inp" id="sq" placeholder="Tên trang, sản phẩm, KOC, từ khoá, bảng xây dựng…" autocomplete="off">
     <div id="sres" class="sres"></div>`, '', true);
  const q = el.querySelector('#sq'), box = el.querySelector('#sres');
  let i = 0;
  const trang = n => `<div class="li" data-act="nav" data-id="${n.id}"><span class="sr-i">${n.icon}</span>
      <div class="grow"><div class="li-t">${esc(n.label)}</div></div><span class="chip acc">Trang</span></div>`;
  /* một sản phẩm có tới ba trang riêng — cho nhảy thẳng vào trang cần */
  const sp = x => [['product', 'Quảng cáo', may('ads')], ['spgo', 'Sức khoẻ', may('improve')], ['costsp', 'Giá vốn', may('cost')]].filter(t => t[2]);
  const dong = x => {
    const t = x.kind === 'product' ? sp(x) : null;
    if (t && !t.length) return '';
    return `<div class="li ${t ? 'li-sp' : ''}" data-act="${t ? t[0][0] : x.kind}" data-id="${esc(x.id)}">
          <div class="grow"><div class="li-t">${esc(x.title)}</div><div class="li-s">${esc(x.sub||'')}</div></div>
          ${t ? t.map(k => `<button class="btn sm" data-act="${k[0]}" data-id="${esc(x.id)}">${k[1]}</button>`).join('')
              : `<span class="chip">${esc(x.nhan || KIND_LABEL[x.kind] || '')}</span>`}</div>`;
  };
  const chon = n => {
    const ds = [...box.querySelectorAll('.li')]; if (!ds.length) return;
    i = (n + ds.length) % ds.length;
    ds.forEach((d, k) => d.classList.toggle('dang', k === i));
    ds[i].scrollIntoView({block:'nearest'});
  };
  const run = () => {
    const k = q.value.trim();
    if (!k){
      const g = ganDoc().map(id => navDuoc().find(n => n.id === id)).filter(n => n && n.id !== route.page).slice(0, 6);
      box.innerHTML = (g.length ? `<div class="sr-h">Vừa mở gần đây</div>` + g.map(trang).join('') : '') +
        `<div class="dim" style="padding:12px 14px">Bỏ dấu vẫn tìm được: gõ “linh chi” ra “Linh Chi”. Mũi tên lên / xuống để chọn, Enter để mở.</div>`;
    } else {
      const h = trangTim(k).slice(0, 6).map(trang).join('') + searchAll(k, 30).map(dong).join('');
      box.innerHTML = h || `<div class="dim" style="padding:16px">Không tìm thấy gì.</div>`;
    }
    chon(0);
  };
  /* chọn xong thì đóng ô tìm (thao tác mở hộp mới thì chỉ gỡ đúng ô này) */
  box.addEventListener('click', e => { if (e.target.closest('[data-act]')) setTimeout(() => el.remove(), 0); });
  q.addEventListener('input', run);
  q.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown'){ e.preventDefault(); chon(i + 1); }
    else if (e.key === 'ArrowUp'){ e.preventDefault(); chon(i - 1); }
    else if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey){ e.preventDefault(); const d = box.querySelectorAll('.li')[i]; if (d) d.click(); }
  });
  run();
}

/* ============================================================
   XOÁ / XUẤT / NHẬP
   ============================================================ */
function delKol(id){
  const k = kolOf(id);
  /* Bản ghi có thể đã bị xoá ở máy khác rồi đồng bộ về, trong lúc nút cũ
     vẫn còn trên màn hình chưa vẽ lại. Không chặn ở đây thì bấm vào là ném
     lỗi và cả trang đứng im, không ai hiểu vì sao. */
  if (!k){ toast('Hồ sơ này không còn nữa'); render(); return false; }
  const n = bookingsOf(id).length, c = clipsOf(id).length;
  if (!confirm(`Xoá "${k.name}"?` + (n||c ? `\n${n} booking và ${c} clip gắn với người này vẫn giữ nguyên nhưng sẽ mất tên.` : ''))) return false;
  const rec = db.kols.find(x => x.id === id);
  rec.deleted = true; stamp(rec); save();
  closeAllModals(); toast('Đã xoá'); go('kols');
}
function delProduct(id){
  const p = productOf(id);
  if (!p){ toast('Sản phẩm này không còn nữa'); render(); return false; }
  const n = periodsOf(id).length, a = actionsOf(id).length, bk = productBookings(id).length;
  if (!confirm(`Xoá "${p.name}"?` +
    (n || a ? `\n${n} kỳ số liệu và ${a} hành động trong nhật ký cũng bị xoá.` : '') +
    (bk ? `\n${bk} booking vẫn giữ nguyên, chỉ mất liên kết tới sản phẩm.` : ''))) return false;
  db.adperiods.filter(w => w.productId === id).forEach(w => { w.deleted = true; stamp(w); });
  db.actions.filter(x => x.productId === id).forEach(x => { x.deleted = true; stamp(x); });
  const rec = db.products.find(x => x.id === id);
  rec.deleted = true; stamp(rec); save();
  closeAllModals(); toast('Đã xoá'); go('ads');
}
function exportJSON(){
  const blob = new Blob([JSON.stringify(db, null, 1)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'marketinghub-' + today() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Đã tải file sao lưu');
}
function importJSON(){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let raw;
      try { raw = JSON.parse(rd.result); } catch(e){ toast('File không đọc được'); return; }
      if (!raw || !COLLECTIONS.some(k => Array.isArray(raw[k]))){ toast('File này không phải sao lưu của Marketing Hub'); return; }
      const n = COLLECTIONS.reduce((s,k) => s + (raw[k]||[]).length, 0);
      if (!confirm(`Nhập ${n} bản ghi?\nBản ghi trùng id sẽ lấy bản MỚI HƠN theo thời gian sửa.`)) return;
      let changed = 0;
      COLLECTIONS.forEach(k => (raw[k]||[]).forEach(rec => {
        if (!rec || !rec.id) return;
        const i = db[k].findIndex(x => x.id === rec.id);
        if (i < 0){ db[k].push(rec); changed++; }
        else if ((db[k][i].updatedAt||'') < (rec.updatedAt||'')){ db[k][i] = rec; changed++; }
      }));
      if (raw.settings) db.settings = Object.assign(db.settings, raw.settings);
      ensure(); save(); render();
      toast('Đã nhập ' + changed + ' bản ghi');
    };
    rd.readAsText(f);
  };
  inp.click();
}

/* ============================================================
   SỰ KIỆN
   ============================================================ */
/* ============================================================
   DỰ ÁN ĐÁNH TỪ KHOÁ — các biểu mẫu

   Bốn biểu mẫu nhỏ thay vì một biểu mẫu to: dự án, một ô đối thủ, một ô của
   mình, một lần ghi hạng. Gộp cả vào một chỗ thì mỗi lần sửa giá của một đối
   thủ lại phải lướt qua hai chục ô không liên quan — mà đây là thứ nhân viên
   mở ra mỗi tuần.
   ============================================================ */
async function kwForm(k){
  const isNew = !k;

  await loadNames();
  const toi = Server.name() || '';
  const nguoi = nameCfg || [];
  const macDinh = k ? k.who : ((nguoi.find(u => u.name === toi) || {}).id || '');

  k = k || {stage:'scan', volume:0, volAt: today(), source:'Metric', who: macDinh};

  formModal({
    title: isNew ? 'Từ khoá mới' : (k.name || 'Sửa dự án'),
    values: k, wide: true,
    saveLabel: isNew ? 'Tạo dự án' : 'Lưu',
    extra: `<div class="explain">Ngưỡng bạn tự đặt là <b>${dem(KW_MIN_VOL)} lượt tìm mỗi tháng</b>.
      Dưới ngưỡng app vẫn lưu, chỉ gắn một cái nhãn — từ khoá nhỏ mà top ba chỉ bán vài trăm đơn
      nhiều khi đáng đánh hơn từ khoá 100K mà top ba đã bán mấy nghìn.</div>`,
    fields: [
      {k:'name', l:'Từ khoá', t:'text', req:true, ph:'sáp vuốt tóc'},
      {k:'stage', l:'Đang ở chặng', t:'select', half:true,
       opts: KW_STAGES.map(s => [s.id, s.icon + ' ' + s.label])},
      {k:'volume', l:'Lượt tìm mỗi tháng', t:'count', half:true, ph:'100000'},
      {k:'source', l:'Tra ở đâu', t:'text', half:true, ph:'Metric · Shopee · Google Keyword Planner'},
      {k:'volAt', l:'Tra ngày nào', t:'date', half:true,
       hint:'Lượt tìm đổi theo mùa — có ngày mới biết số này còn dùng được không'},
      nguoi.length
        ? {k:'who', l:'Ai phụ trách', t:'select',
           opts: [['', '— chưa giao cho ai —']].concat(nguoi.map(u => [u.id, u.name])),
           hint:'Tới hạn việc kế tiếp, tên người này hiện trong cảnh báo và trong tin Telegram'}
        : {k:'whoName', l:'Ai phụ trách', t:'text', ph:'gõ tên người phụ trách',
           hint:'Không đọc được danh sách tài khoản nên đành gõ tay'},
      {t:'sec', l:'Việc kế tiếp — không đặt thì dự án này sẽ nằm im'},
      {k:'nextNote', l:'Việc kế tiếp là gì', t:'text', half:true,
       ph:'tra lại hạng · đặt 3 KOC cho con Roug · chụp lại bảng top'},
      {k:'nextAt', l:'Hẹn ngày', t:'date', half:true,
       hint:'Có ngày này thì app và Telegram mới nhắc được'},
      {k:'note', l:'Ghi chú', t:'textarea', rows:3,
       ph:'top ba đều là hàng nội địa giá rẻ · mùa cao điểm tháng 11…'},
      {k:'dropReason', l:'Nếu bỏ qua thì vì sao', t:'text',
       ph:'top ba quá mạnh · không có con nào hợp · lời không đủ để đánh'}
    ],
    onSave(v){
      if (!v.name || !v.name.trim()){ toast('Nhập từ khoá đã'); return false; }
      const rec = isNew ? stamp({}) : db.keywords.find(x => x.id === k.id);
      if (!rec) return;
      Object.assign(rec, v);
      /* Chụp lại TÊN người phụ trách chứ không chỉ giữ id: danh sách tài khoản
         phải gọi máy chủ mới có, mà cảnh báo thì phải đọc được cả lúc mất mạng. */
      if (v.who){
        const u = (nameCfg || []).find(x => x.id === v.who);
        rec.whoName = u ? u.name : (rec.whoName || '');
      } else if (!v.whoName) rec.whoName = '';
      stamp(rec);
      if (isNew) db.keywords.push(rec);
      ensure(); save();
      toast(isNew ? 'Đã tạo dự án' : 'Đã lưu');
      if (isNew) setTimeout(() => go('kw', rec.id), 80);
    },
    onDelete: isNew ? null : () => {
      if (!confirm(`Xoá dự án từ khoá "${k.name}"? Hạng đã ghi cũng mất theo.`)) return false;
      const rec = db.keywords.find(x => x.id === k.id);
      rec.deleted = true; stamp(rec);
      kwRanksOf(k.id).forEach(r => {
        const x = db.kwranks.find(y => y.id === r.id);
        if (x){ x.deleted = true; stamp(x); }
      });
      save(); toast('Đã xoá'); go('keywords');
    }
  });
}

/* Một ô trong bảng top. Ngày chụp nằm ở đây chứ không ở biểu mẫu dự án: lúc
   sửa số của đối thủ mới là lúc biết bảng này chụp ngày nào. */
function kwTopForm(kwId, i){
  const k = keywordOf(kwId);
  if (!k || !(i >= 0 && i < KW_SLOTS)) return;
  const t = Object.assign({}, k.tops[i], {topAt: k.topAt || today()});

  formModal({
    title: 'Đối thủ hạng ' + (i + 1) + ' — ' + k.name,
    values: t, wide: true,
    extra: `<div class="explain">Chép từ Metric. Ô quan trọng nhất là <b>đơn mỗi tháng</b> — con
      bán ít nhất trong ba con này chính là ngưỡng mình phải vượt để chen vào.</div>`,
    fields: [
      {k:'name', l:'Tên sản phẩm', t:'text', ph:'Sáp vuốt tóc nam X-Men Clay 70g'},
      {k:'url',  l:'Link sản phẩm', t:'text', ph:'https://shopee.vn/…'},
      {k:'shop', l:'Shop nào bán', t:'text', half:true, ph:'X-Men Official Store'},
      {k:'price', l:'Giá đang bán', t:'money', half:true},
      {k:'orders', l:'Đơn mỗi tháng', t:'count', half:true,
       hint:'Cột "Đã bán" trong Metric, quy về một tháng'},
      {k:'revenue', l:'Doanh số mỗi tháng', t:'money', half:true,
       hint:'Để trống thì app tự lấy giá nhân số đơn'},
      {k:'reviews', l:'Số đánh giá', t:'count', half:true,
       hint:'Đánh giá nhiều là rào cản thật — không mua được bằng tiền quảng cáo'},
      {k:'topAt', l:'Bảng này chụp ngày nào', t:'date', half:true,
       hint:'Áp cho cả ba ô — top thay đổi liên tục, số cũ ba tháng là số sai'},
      {k:'note', l:'Ghi chú', t:'text', ph:'đang chạy flash sale · combo 2 hộp…'}
    ],
    onSave(v){
      const rec = db.keywords.find(x => x.id === kwId);
      if (!rec) return;
      rec.tops[i] = {name:v.name, url:v.url, shop:v.shop, note:v.note,
                     price:v.price, revenue:v.revenue, orders:v.orders, reviews:v.reviews};
      rec.topAt = v.topAt || '';
      stamp(rec); ensure(); save();
      toast('Đã lưu đối thủ hạng ' + (i + 1));
    }
  });
}

/* Một ô của mình. Đây là chỗ nối vào chiến dịch quảng cáo — nối rồi thì chi
   phí, ROAS và tiền mỗi đơn tự chảy vào, không phải gõ lại tháng nào. */
function kwMineForm(kwId, sid){
  const k = keywordOf(kwId);
  if (!k) return;
  const m = kwSlotOf(k, sid);
  if (!m) return;
  const ds = campKeyOptions();
  const con = ds.some(x => x[0] === m.campKey);

  formModal({
    title: 'Con của mình — ' + k.name,
    values: m, wide: true,
    extra: `<div class="explain">Số đơn mỗi tháng nên <b>gõ tay</b>, lấy từ trang bán hàng.
      Quảng cáo chỉ đếm phần đơn do quảng cáo mang về, còn bảng của Metric đếm TỔNG đơn của
      đối thủ — để app lấy số quảng cáo mà so với họ là tự dìm mình.</div>`,
    fields: [
      {k:'name', l:'Tên sản phẩm của mình', t:'text', ph:'Sáp vuốt tóc Roug Đen 90gr'},
      {k:'url',  l:'Link sản phẩm', t:'text', ph:'https://shopee.vn/…'},
      {k:'orders', l:'Đơn mỗi tháng (số thật)', t:'count', half:true,
       hint:'Cả đơn tự nhiên lẫn đơn từ quảng cáo — đây là số đem so với đối thủ'},
      {k:'sku', l:'Mã sản phẩm trên Shopee', t:'text', half:true},
      {k:'campKey', l:'Nối vào chiến dịch quảng cáo', t:'select',
       opts: [['', '— chưa nối —']]
              .concat(!con && m.campKey ? [[m.campKey, '(chiến dịch cũ không còn trong dữ liệu)']] : [])
              .concat(ds),
       hint: ds.length ? 'Xếp theo tiền đã chi, con tiêu nhiều đứng trước · nối rồi thì chi phí, ROAS và tiền mỗi đơn tự chảy vào'
                       : 'Chưa nạp file quảng cáo nào nên chưa có chiến dịch để chọn'},
      {k:'note', l:'Ghi chú', t:'text', ph:'vừa đổi ảnh bìa · đang chờ 5 clip KOC…'}
    ],
    onSave(v){
      const rec = db.keywords.find(x => x.id === kwId);
      if (!rec) return;
      const o = rec.mine.find(x => x.sid === sid);
      if (!o) return;
      Object.assign(o, {name:v.name, url:v.url, sku:v.sku, campKey:v.campKey,
                        orders:v.orders, note:v.note});
      stamp(rec); ensure(); save();
      toast('Đã lưu');
    }
  });
}

/* Ghi hạng. Một con số, hai phút: gõ từ khoá trên Shopee, tìm sản phẩm mình,
   đếm xem nó nằm thứ mấy. Đây là bảng điểm duy nhất không đoán được. */
function kwRankForm(kwId, sid){
  const k = keywordOf(kwId);
  if (!k) return;
  const m = kwSlotOf(k, sid);
  if (!m) return;
  if (!m.name && !m.campKey){ toast('Điền tên con này đã rồi mới ghi hạng'); kwMineForm(kwId, sid); return; }
  const truoc = kwRankNow(kwId, sid);

  formModal({
    title: 'Ghi hạng — ' + (m.name || 'ô ' + sid.slice(1)),
    values: {date: today(), rank:0, note:''},
    extra: `<div class="explain">Gõ <b>${esc(k.name)}</b> trên Shopee rồi đếm xem con này nằm thứ mấy.
      ${truoc ? `Lần trước ngày ${esc(fmtDate(truoc.date))}: <b>${
        truoc.rank ? 'hạng ' + truoc.rank : 'không thấy'}</b>.`
        : 'Chưa có lần nào để so — đây sẽ là mốc đầu tiên.'}
      Tìm hết mấy trang đầu mà không thấy thì để <b>0</b>: "không thấy" là một kết quả, nó khác
      hẳn "chưa đi tìm".</div>`,
    fields: [
      {k:'date', l:'Tra ngày', t:'date', half:true},
      {k:'rank', l:'Đứng hạng mấy', t:'number', half:true, ph:'0 = không thấy'},
      {k:'note', l:'Thấy gì đáng chú ý', t:'text',
       ph:'có 2 shop mới chen lên · đối thủ đang flash sale…'}
    ],
    onSave(v){
      if (!v.date){ toast('Chọn ngày tra'); return false; }
      /* Tra lại trong cùng một ngày thì ĐÈ lên, không thêm dòng mới: bảng hạng
         xếp theo ngày, hai dòng cùng ngày sẽ hiện ra như hai lần đo khác nhau. */
      const cu = kwranks().find(x => x.kwId === kwId && x.sid === sid && x.date === v.date);
      const rec = cu ? db.kwranks.find(x => x.id === cu.id) : stamp({kwId, sid});
      rec.date = v.date; rec.rank = Math.max(0, Math.round(+v.rank || 0)); rec.note = v.note || '';
      stamp(rec);
      if (!cu) db.kwranks.push(rec);
      ensure(); save();
      toast(rec.rank ? 'Đã ghi hạng ' + rec.rank : 'Đã ghi: không thấy');
    },
    onDelete: null
  });
}

/* Đổi lượt. Bấm đúng con đang được đánh thì bỏ lượt — không có "đang đánh cả
   ba", vì rải tiền ra ba con thì không con nào bật lên nổi, mà tới lúc đo
   cũng không tách được nhờ con nào. */
function kwSetTurn(kwId, sid){
  const rec = db.keywords.find(x => x.id === kwId && !x.deleted);
  if (!rec) return;
  const m = rec.mine.find(x => x.sid === sid);
  if (!m) return;
  if (!m.name && !m.campKey){ toast('Điền tên con này đã'); kwMineForm(kwId, sid); return; }
  rec.turn = rec.turn === sid ? '' : sid;
  /* Bắt đầu đánh thật thì chặng cũng phải nhảy sang "đang đánh", nếu không
     thẻ ngoài danh sách vẫn nằm ở "đang dò" trong khi tiền đã chạy.
     Một dòng chứ không phải hai bậc scan→ready→run: hai câu if liền nhau thì
     câu sau ăn ngay kết quả của câu trước, nhảy luôn hai bậc trong một cú bấm. */
  if (rec.turn && (rec.stage === 'scan' || rec.stage === 'ready')) rec.stage = 'run';
  stamp(rec); save(); render();
  toast(rec.turn ? 'Đang đánh ' + (m.name || 'ô ' + sid.slice(1)) : 'Đã bỏ lượt');
}

/* ============================================================
   TÍNH CHI PHÍ — biểu mẫu

   Một biểu mẫu ghi vào HAI bản ghi: giá bán và tên nằm ở `products` (ai cũng
   đọc được, giá bán vốn công khai trên Shopee), còn giá vốn nằm ở `costs`
   (quyền `cost`). Tách như vậy vì `products` không khai quyền nên nó chảy về
   máy mọi nhân viên — để giá vốn vào đó là lộ, mà lộ lặng lẽ, không báo gì.
   ============================================================ */
function costSpForm(id){
  const isNew = !id;
  const p  = id ? productOf(id) : null;
  if (id && !p){ toast('Không tìm thấy sản phẩm'); return; }
  const c  = p ? costOf(p.id) : null;
  const ds = shops().filter(s => !s.archived);
  const shopMacDinh = c ? c.shopId
                        : (ds.some(s => s.id === ui.costShop) ? ui.costShop : (ds[0] ? ds[0].id : ''));
  const Fmd = shopFees(shopOf(shopMacDinh));

  const v0 = {
    name: p ? p.name : '', brand: p ? p.brand : '', sku: p ? p.sku : '',
    price: p ? p.price : 0, roasTarget: p ? p.roasTarget : '',
    shopId: shopMacDinh,
    cost: c ? c.cost : 0, gift: c ? c.gift : 0,
    voucherPct: c ? c.voucherPct : Fmd.voucherPct,
    feePct: c ? c.feePct : 0, packCost: c ? c.packCost : 0,
    note: c ? c.note : '',
    /* Con mới của một brand đã khai "bắt giữ giá" thì bật sẵn 🔒 */
    giuGia: c ? !!c.giuGia : brandGiuGia(p ? p.brand : ''), giaHang: c ? c.giaHang : 0,
    /* Thêm sản phẩm từ chính tab Key SKU thì gần như chắc chắn là đang thêm
       một con hero — đánh dấu sẵn, khỏi phải bấm thêm một nút nữa. */
    hero: c ? !!c.hero : ui.costTab === 'hero'
  };

  const el = formModal({
    title: isNew ? 'Thêm sản phẩm để tính chi phí' : (p.name || 'Sửa giá vốn, giá bán'),
    values: v0, wide: true,
    saveLabel: isNew ? 'Thêm' : 'Lưu',
    fields: [
      {k:'name', l:'Tên sản phẩm', t:'text', req:true, list: allProductNames()},
      {k:'shopId', l:'Gian hàng', t:'select', half:true,
       opts: [['', '— chưa xếp —']].concat(ds.map(s => [s.id, s.name])),
       hint:'Bảng phí lấy theo gian hàng này'},
      {k:'brand', l:'Thương hiệu', t:'select', half:true,
       opts: [['', '— chưa gắn —']].concat(allBrands().map(b => [b, b]))},
      {t:'sec', l:'Ba con số cần điền'},
      {k:'giuGia', l:'', t:'check',
       ph:'🔒 Hãng bắt giữ giá niêm yết — khách dùng voucher shop xong phải trả đúng giá hãng'},
      /* con có size: giá hãng nằm ở từng size, ô ở đây không dùng tới */
      c && (c.sizes || []).length ? null :
      {k:'giaHang', l:'Giá niêm yết của hãng', t:'money', half:true, ph:'189.000',
       hint:'Khách trả đúng số này sau khi dùng voucher shop. Giá treo Shopee app tự tính.'},
      {k:'price', l:'Giá niêm yết', t:'money', half:true, ph:'189.000',
       hint:'Giá treo trên trang, chưa trừ gì cả'},
      {k:'voucherPct', l:'Voucher của shop', t:'number', half:true, ph:'0',
       hint:'Theo %, thường 5–10. Giá bán thực = giá niêm yết trừ khoản này.'},
      {k:'cost', l:'Giá vốn sản phẩm', t:'money', half:true, ph:'90.000',
       hint:'Mua vào, đã gồm ship về kho'},
      {k:'gift', l:'Quà tặng kèm', t:'money', half:true, ph:'0',
       hint:'Để tăng tỉ lệ chốt. Tính vào giá vốn như mọi khoản khác — bỏ quà là lãi thêm đúng khoản này.'},
      {k:'roasTarget', l:'ROAS đã tối ưu (nếu đã chốt)', t:'text', half:true, ph:'vd 8,5',
       hint:'App sẽ báo nếu mốc này nằm DƯỚI điểm hoà vốn'},
      /* nhãn nhìn thấy của ô tick nằm ở ph, không phải l */
      {k:'hero', l:'', t:'check', half:true,
       ph:'★ Key SKU — con gánh doanh số, theo giá đối thủ hằng tuần'},
      {t:'sec', l:'Riêng con này khác gian hàng — để 0 là theo bảng phí chung'},
      {k:'feePct', l:'Phí cố định ngành hàng riêng', t:'number', half:true, ph:'0',
       hint:'Kem đánh răng và sáp vuốt tóc là hai ngành hàng, hai mức phí'},
      {k:'packCost', l:'Phí đóng gói riêng', t:'money', half:true, ph:'0'},
      {k:'sku', l:'Mã SKU', t:'text', half:true},
      {k:'note', l:'Ghi chú', t:'textarea', rows:2}
    ],
    onSave(v){
      if (!v.name || !v.name.trim()){ toast('Chưa nhập tên sản phẩm'); return false; }
      /* ô giá treo đã bị khoá và điền sẵn, nhưng tính lại ở đây cho chắc —
         không tin vào một con số chỉ vì nó đang nằm trong ô */
      if (v.giuGia && v.giaHang && !(c && (c.sizes || []).length))
        v.price = giaShopee(v.giaHang, +String(v.voucherPct).replace(',','.') || 0);
      const pr = isNew ? stamp({archived:false}) : db.products.find(x => x.id === p.id);
      if (!pr) return false;
      pr.name = v.name.trim(); pr.brand = v.brand; pr.sku = v.sku;
      pr.price = v.price; pr.roasTarget = parseX(v.roasTarget);
      stamp(pr);
      if (isNew) db.products.push(pr);

      const cu = costs().find(x => x.productId === pr.id);
      const cr = cu ? db.costs.find(x => x.id === cu.id) : stamp({productId: pr.id});
      /* Con có size thì giá vốn gốc không dùng tới — đổi nó không phải là
         đổi giá nhập của thứ gì, nên không ghi sổ. */
      if (!(cr.sizes || []).length)
        costLogAuto(pr.id, '', cu ? cu.cost : 0, v.cost, isNew ? 'giá ban đầu' : 'sửa ở bảng giá vốn');
      cr.shopId = v.shopId; cr.cost = v.cost; cr.gift = v.gift; cr.voucherPct = v.voucherPct;
      cr.feePct = v.feePct; cr.packCost = v.packCost; cr.note = v.note; cr.hero = !!v.hero;
      cr.giuGia = !!v.giuGia; cr.giaHang = v.giaHang;
      /* Giá treo của từng size cũng tính lại theo voucher vừa lưu — voucher
         dùng chung cho cả sản phẩm, đổi nó mà để giá treo size đứng yên là
         size đó bán dưới giá hãng. */
      if (cr.giuGia) (cr.sizes || []).forEach(sz => { if (sz.giaHang) sz.price = giaShopee(sz.giaHang, v.voucherPct); });
      stamp(cr);
      if (!cu) db.costs.push(cr);

      linkProducts();
      ensure(); save();
      if (v.shopId) ui.costShop = v.shopId;
      toast(isNew ? 'Đã thêm ' + pr.name : 'Đã lưu');
      if (isNew) setTimeout(() => go('costsp', pr.id), 80);
    },
    onDelete: isNew ? null : () => {
      if (!confirm(`Xoá dòng giá vốn của "${p.name}"?\n\nSản phẩm vẫn còn trong Tài nguyên, chỉ mất phần giá vốn và bảng tính.`)) return false;
      const cu = costs().find(x => x.productId === p.id);
      if (cu){ const r = db.costs.find(x => x.id === cu.id); r.deleted = true; stamp(r); }
      save(); toast('Đã xoá'); go('cost');
    }
  });

  /* ---- ô xem trước, tính lại theo từng phím gõ ----
     Dò giá vốn là việc thử đi thử lại: gõ 90k xem ROAS min bao nhiêu, gõ 95k
     xem lại. Bắt bấm Lưu rồi mới thấy kết quả thì mỗi lần thử mất bốn cú
     bấm, và không ai thử quá hai lần. */
  const box = document.createElement('div');
  box.className = 'explain';
  box.style.marginTop = '4px';
  el.querySelector('.mbody').appendChild(box);
  const coSize = !!(c && (c.sizes || []).length);
  const doc = () => {
    const g = k => { const i = el.querySelector(`[data-f="${k}"]`); return i ? i.value : ''; };
    const vp = +String(g('voucherPct')).replace(',','.') || 0;
    const chk = el.querySelector('[data-f="giuGia"]');
    const khoa = !coSize ? giuGiaO(el, parseMoney(g('giaHang')), vp)
      : chk && chk.checked ? `<div style="margin-bottom:6px">🔒 Con này có size — giá hãng điền ở <b>từng size</b>,
          giá treo Shopee của mỗi size tự tính lại theo voucher ${ratePct(vp)} này khi bạn lưu.</div>` : '';
    const x = costFrom({gia: parseMoney(g('price')), F: shopFees(shopOf(g('shopId'))),
                        vPct: +String(g('voucherPct')).replace(',','.') || 0,
                        feePct: +String(g('feePct')).replace(',','.') || 0,
                        pack: parseMoney(g('packCost')), von: parseMoney(g('cost')),
                        gift: parseMoney(g('gift'))});
    if (!x){ box.innerHTML = khoa + 'Điền <b>giá niêm yết</b> thì ô này hiện kết quả ngay khi bạn gõ.'; return; }
    box.innerHTML = khoa + `Giá bán thực <b>${money(x.gbt)}</b> · Shopee giữ <b>${money(x.tongPhi)}</b> ·
      thực nhận <b>${money(x.thucNhan)}</b>${x.gift ? ' · quà tặng ' + money(x.gift) : ''}<br>` + (x.lo
        ? `<span class="bad"><b>Lỗ ${money(-x.lai)} mỗi đơn dù không chạy quảng cáo.</b></span>`
        : `Lãi mỗi đơn <b>${money(x.lai)}</b> · ACOS max <b>${pctText(x.acos, 1)}</b> ·
           <b>ROAS min ${xText(x.roas)}</b>` + (x.thieuVon
             ? ` <span class="bad">— chưa điền giá vốn nên con số này đang quá đẹp</span>` : ''));
  };
  el.addEventListener('input', doc);
  el.addEventListener('change', doc);
  doc();
}

/* ============================================================
   SỔ GIÁ VỐN — biểu mẫu cập nhật

   Hỏi đúng ba thứ: từ ngày nào, giá mới bao nhiêu, vì sao. "Vì sao" không
   bắt buộc nhưng là thứ đáng giá nhất sau sáu tháng — "NCC tăng 8%" hay
   "đổi sang hộp giấy mới" là hai chuyện rất khác khi ngồi tính lại giá bán.

   Ngày áp dụng được lùi về trước: nhiều người có sẵn lịch sử trong sổ tay
   hay trong Excel và muốn chép vào. Mốc lùi về trước KHÔNG kéo giá đang dùng
   theo — chỉ dòng mới nhất mới là giá đang dùng.
   ============================================================ */
function costLogForm(pid, sid, logId){
  const p = productOf(pid);
  if (!p){ toast('Không tìm thấy sản phẩm'); return; }
  const c = costOf(p.id);
  if (!c){ toast('Điền giá bán cho sản phẩm đã'); costSpForm(pid); return; }
  const sz = sid ? (c.sizes || []).find(x => x.sid === sid) : null;
  if (sid && !sz){ toast('Không tìm thấy size này'); return; }
  const log = logId ? costlogs().find(x => x.id === logId) : null;
  if (logId && !log){ toast('Không tìm thấy dòng này trong sổ'); return; }
  const ten = p.name + (sz ? ' · ' + (sz.name || 'size') : '');
  const now = costUnitNow(p.id, sid);
  const nCb = (c.combos || []).filter(cb => (cb.sid || '') === (sid || '')).length;

  /* Dòng vừa ghi có phải mới nhất của đơn vị này không — tính SAU khi đã ghi,
     để lùi ngày một dòng đang là mới nhất cũng được xét lại đúng. */
  const moiNhat = id => { const ls = costLogsOf(p.id, sid); return ls.length && ls[ls.length - 1].id === id; };

  const el = formModal({
    title: log ? 'Sửa dòng sổ — ' + ten : 'Cập nhật giá vốn — ' + ten,
    wide: true,
    saveLabel: log ? 'Lưu' : 'Ghi vào sổ',
    values: log ? {date: log.date, cost: log.cost, note: log.note}
                : {date: today(), cost: now || 0, note: ''},
    extra: `<div class="explain">Giá đang dùng: <b>${now ? money(now) : 'chưa có'}</b>.
      Dòng có ngày mới nhất trong sổ là giá bảng tính dùng — ghi bù một mốc cũ hơn chỉ thêm vào
      lịch sử, không đổi giá đang dùng.${nCb ? ` ${nCb} combo ghép từ ${sz ? 'size' : 'con'} này đổi theo.` : ''}</div>`,
    fields: [
      {k:'date', l:'Áp dụng từ ngày', t:'date', half:true, req:true},
      {k:'cost', l:'Giá vốn', t:'money', half:true, req:true, ph:'90.000',
       hint:'Mua vào, đã gồm ship về kho'},
      {k:'note', l:'Lý do / ghi chú', t:'text', ph:'NCC tăng giá, lô 500 hộp, đổi bao bì…'}
    ],
    onSave(v){
      const cost = parseMoney(v.cost);
      if (!cost){ toast('Chưa nhập giá vốn'); return false; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date || '')){ toast('Chưa chọn ngày áp dụng'); return false; }
      if (v.date > today()){ toast('Ngày áp dụng chưa tới — ghi vào sổ khi giá mới bắt đầu dùng'); return false; }
      let rec;
      const truocLaMoiNhat = log ? moiNhat(log.id) : false;
      if (log){
        rec = db.costlogs.find(x => x.id === log.id);
        if (!rec) return false;
        Object.assign(rec, {date: v.date, cost, note: v.note || ''});
        stamp(rec);
      } else {
        rec = costLogAdd(p.id, sid, cost, v.date, v.note || '');
        if (!rec) return false;
      }
      const dung = moiNhat(rec.id);
      if (dung) costUnitSet(p.id, sid, cost);
      /* Lùi ngày dòng đang mới nhất về trước một dòng khác: giá đang dùng
         phải theo dòng giờ đã thành mới nhất, không ở lại với dòng vừa lùi. */
      let lui = null;
      if (!dung && truocLaMoiNhat){ const ls = costLogsOf(p.id, sid); lui = ls[ls.length - 1].cost; costUnitSet(p.id, sid, lui); }
      ensure(); save();
      toast(dung ? 'Đã ghi sổ — giá vốn đang dùng: ' + money(cost)
           : lui != null ? 'Đã lưu — giá đang dùng chuyển về ' + money(lui) + ' theo dòng giờ là mới nhất'
           : 'Đã ghi vào lịch sử — giá đang dùng giữ nguyên vì sổ có mốc mới hơn');
    },
    onDelete: log ? () => {
      const dang = moiNhat(log.id);
      if (!confirm(`Xoá dòng ${money(log.cost)} ngày ${fmtDate(log.date)} khỏi sổ?` +
        (dang ? '\n\nĐây là dòng mới nhất: giá đang dùng sẽ lùi về dòng ngay trước nó (nếu có).' : ''))) return false;
      const r = db.costlogs.find(x => x.id === log.id);
      r.deleted = true; stamp(r);
      const con = costLogsOf(p.id, sid);
      if (dang && con.length) costUnitSet(p.id, sid, con[con.length - 1].cost);
      ensure(); save(); toast('Đã xoá khỏi sổ'); render();
    } : null
  });

  /* Xem trước: đổi giá vốn thì lãi mỗi đơn và ROAS min nhảy bao nhiêu. Đây
     là câu người ta cần trả lời ngay lúc nhận báo giá mới của nhà cung cấp —
     để còn báo bên chạy quảng cáo nâng ngưỡng. */
  const box = document.createElement('div');
  box.className = 'explain';
  box.style.marginTop = '4px';
  el.querySelector('.mbody').appendChild(box);
  const x0 = costCalc(p, sid ? {sid} : null);
  const doc = () => {
    const i = el.querySelector('[data-f="cost"]');
    const von = parseMoney(i ? i.value : 0);
    if (!x0){ box.innerHTML = 'Chưa có giá bán nên chưa tính được lãi — vẫn ghi sổ bình thường.'; return; }
    const x1 = costFrom({gia: x0.gia, F: x0.F, vPct: x0.vPct, feePct: x0.feePct, pack: x0.pack,
                         von, gift: x0.gift});
    if (!x1 || !von){ box.innerHTML = 'Gõ giá vốn để xem lãi mỗi đơn và ROAS min đổi thế nào.'; return; }
    const d = now ? von - now : 0;
    box.innerHTML = (d ? `So với giá đang dùng: <b class="${d > 0 ? 'bad' : 'ok'}">${d > 0 ? '+' : '−'}${
        money(Math.abs(d))} (${d > 0 ? '+' : '−'}${pctText(Math.abs(d) / now * 100, 1)})</b><br>` : '') +
      `Lãi mỗi đơn <b>${money(x0.lai)}</b> → <b class="${x1.lo ? 'bad' : ''}">${money(x1.lai)}</b> ·
       ROAS min <b>${x0.roas == null ? '—' : xText(x0.roas)}</b> →
       <b class="${x1.roas == null || (x0.roas && x1.roas > x0.roas) ? 'bad' : 'ok'}">${
         x1.roas == null ? 'lỗ sẵn' : xText(x1.roas)}</b>` +
      (p.roasTarget && x1.roas && p.roasTarget < x1.roas
        ? `<br><span class="bad"><b>ROAS đang đặt ${xText(p.roasTarget)} sẽ nằm dưới điểm hoà vốn mới</b> — báo bên chạy quảng cáo nâng lên.</span>` : '');
  };
  el.addEventListener('input', doc);
  doc();
}
/* ---- 🏷 Bảng giá sỉ: sửa một mã ----
   Ba giá trong một hộp. Giá vốn đổi thì ghi Sổ giá vốn như mọi chỗ khác (đổi
   luôn lãi Shopee, ROAS min); giá sỉ đổi thì ghi lịch sử giá sỉ. Gõ giá vốn
   mới là hộp tự gợi ý giá sỉ giữ nguyên % lãi cũ — bấm một nút là điền. */
function siForm(pid, sid){
  const u = siUnits().find(x => x.p.id === pid && x.sid === (sid || ''));
  if (!u){ toast('Không tìm thấy mã này'); return; }
  const ten = u.p.name + (u.sid ? ' · ' + u.nhan : '');
  const ls = u.siLogs.slice(-8).reverse();
  const el = formModal({
    title: 'Giá sỉ — ' + ten, wide: true, saveLabel: 'Lưu',
    values: {date: today(), cost: u.von || 0, si1: u.si1 || 0, si2: u.si2 || 0, ban: u.ban || 0, note: ''},
    extra: `<div class="explain">Đang dùng: vốn <b>${u.von ? money(u.von) : 'chưa có'}</b>${u.vonAt ? ' (từ ' + esc(fmtDate(u.vonAt)) + ')' : ''}
      · sỉ cấp 1 <b>${u.si1 ? money(u.si1) : '—'}</b> · sỉ thường <b>${u.si2 ? money(u.si2) : '—'}</b>${u.le ? ' · giá lẻ ' + money(u.le) : ''}.
      Đổi giá vốn ở đây là ghi vào Sổ giá vốn — bảng tính Shopee đổi theo.</div>`,
    fields: [
      {k:'date', l:'Áp dụng từ ngày', t:'date', half:true, req:true},
      {k:'cost', l:'Giá vốn (giá nhập của hãng)', t:'money', half:true, ph:'90.000'},
      {k:'si1', l:'Sỉ cấp 1 / nhân viên', t:'money', half:true, ph:'110.000', hint:'Giá đưa nhân viên bán sỉ'},
      {k:'si2', l:'Sỉ thường', t:'money', half:true, ph:'120.000'},
      {k:'ban', l:'Giá bán lẻ Shopee — khách trả sau voucher shop', t:'money', half:true, ph:'100.000',
        hint:'Giá treo mỗi shop = giá này ÷ (1 − voucher của shop) → ROAS cả 5 shop'},
      {k:'note', l:'Lý do / ghi chú', t:'text', half:true, ph:'Hãng tăng giá từ 01/12, lô mới…'}
    ],
    onSave(v){
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date || '')){ toast('Chưa chọn ngày áp dụng'); return false; }
      if (v.date > today()){ toast('Ngày áp dụng chưa tới — lưu khi giá mới bắt đầu dùng'); return false; }
      const cost = parseMoney(v.cost), s1 = parseMoney(v.si1), s2 = parseMoney(v.si2);
      let doi = [];
      if (siBanSet(pid, u.sid, v.ban, u.sid ? u.nhan : '', u.le)) doi.push('giá bán');
      if (cost && cost !== u.von){
        const rec = costLogAdd(pid, u.sid, cost, v.date, v.note || 'sửa ở bảng giá sỉ');
        const ls2 = costLogsOf(pid, u.sid);
        if (rec && ls2[ls2.length - 1].id === rec.id) costUnitSet(pid, u.sid, cost);
        doi.push('giá vốn');
      }
      if (siSet(pid, u.sid, s1, s2, v.date, v.note || '', u.sid ? u.nhan : '', u.le)) doi.push('giá sỉ');
      if (!doi.length){ toast('Không có gì thay đổi'); return; }
      ensure(); save(); toast('Đã lưu ' + doi.join(' và '));
    }
  });
  /* xem trước: % lãi từng mức + gợi ý giữ % lãi cũ khi vốn đổi */
  const box = document.createElement('div');
  box.className = 'explain'; box.style.marginTop = '4px';
  const g = k => parseMoney((el.querySelector(`[data-f="${k}"]`) || {}).value || 0);
  const dat = (k, n) => { const i = el.querySelector(`[data-f="${k}"]`); if (i) i.value = n ? n.toLocaleString('vi-VN') : ''; };
  const ve = () => {
    const von = g('cost'), s1 = g('si1'), s2 = g('si2'), ban = g('ban');
    const lai = (x, ten) => { const l = siLai(x, von); return l == null ? '' : `${ten} <b class="${l <= 0 ? 'bad' : ''}">${l <= 0 ? 'LỖ ' : 'lãi '}${pctText(l, 1)}</b> (${money(x - von)}/sp)`; };
    let t = [lai(s1, 'Sỉ cấp 1'), lai(s2, 'Sỉ thường')].filter(Boolean).join(' · ');
    const g1 = von && von !== u.von ? siGoiY(u.si1, u.von, von) : 0, g2 = von && von !== u.von ? siGoiY(u.si2, u.von, von) : 0;
    if ((g1 && g1 !== s1) || (g2 && g2 !== s2))
      t += `<div style="margin-top:6px">Vốn ${von > u.von ? 'tăng' : 'giảm'} ${pctText(Math.abs(von - u.von) / u.von * 100, 1)} — giữ % lãi cũ thì
        ${g1 ? 'sỉ cấp 1 <b>' + money(g1) + '</b>' : ''}${g1 && g2 ? ', ' : ''}${g2 ? 'sỉ thường <b>' + money(g2) + '</b>' : ''}
        <button type="button" class="btn sm" data-goiy="1" style="margin-left:6px">Dùng gợi ý</button></div>`;
    /* bán lẻ ở từng gian hàng: ROAS hoà vốn + lời mỗi đơn sau quảng cáo (ROAS thực tế
       tháng gần nhất của gian hàng) — đặt cạnh lời mỗi sp bán sỉ để chọn giá sỉ */
    const rs = von ? siRoasShops(u, von, ban).filter(r => r.gia) : [];
    if (!von) t += `<div class="dim" style="margin-top:8px">Gõ giá vốn để xem ROAS hoà vốn từng shop.</div>`;
    if (rs.length) t += `<div class="sec sm" style="margin-top:10px">Bán lẻ Shopee theo shop${ban ? ' — khách trả ' + money(ban) : ''}<span class="ln"></span></div>
      ${ban ? '' : '<div class="dim" style="margin-bottom:4px">Chưa gõ giá bán — đang tính theo giá treo đã lưu ở Giá vốn sản phẩm, chỉ các shop bán hãng này.</div>'}
      <div class="si-shops">${rs.map(r => `<div class="si-shop">
        <div class="si-shn">${esc(r.ten)}</div>
        <div><span>Giá treo</span><b>${money(r.gia)}</b>${r.vPct ? '<i>voucher ' + pctText(r.vPct, 1) + '</i>' : '<i>không voucher</i>'}</div>
        <div><span>ROAS hoà vốn</span>${r.lo ? '<b class="bad">lỗ sẵn</b>' : '<b class="' + (r.thuc && r.roas && r.thuc < r.roas ? 'bad' : '') + '">' + xText(r.roas) + '</b>'}</div>
        <div><span>Lời/đơn chưa QC</span><b class="${r.x && r.x.lai <= 0 ? 'bad' : ''}">${r.x ? money(r.x.lai) : '—'}</b></div>
        <div title="Với ROAS thực tế tháng gần nhất của gian hàng"><span>Lời/đơn sau QC</span>${r.sau ? '<b class="' + (r.sau.lai <= 0 ? 'bad' : '') + '">' + money(r.sau.lai) + '</b><i>ROAS ' + xText(r.thuc) + ' · T' + esc(r.ym.slice(5)) + '</i>'
                               : '<i>chưa có số QC</i>'}</div></div>`).join('')}</div>
      <div class="dim" style="margin-top:4px">So với bán sỉ: ${[s1 ? 'sỉ cấp 1 lời <b>' + money(s1 - von) + '</b>/sp' : '', s2 ? 'sỉ thường lời <b>' + money(s2 - von) + '</b>/sp' : ''].filter(Boolean).join(' · ') || 'gõ giá sỉ để so'}.</div>`;
    box.innerHTML = t || 'Gõ giá vốn và giá sỉ để xem lãi mỗi mức.';
    const b = box.querySelector('[data-goiy]');
    if (b) b.onclick = () => { if (g1) dat('si1', g1); if (g2) dat('si2', g2); ve(); };
  };
  const form = el.querySelector('#theform');
  form.appendChild(box);
  if (ls.length){
    const his = document.createElement('div');
    his.className = 'fwide';
    his.innerHTML = `<div class="sec sm">Lịch sử giá sỉ<span class="ln"></span></div><div class="tblwrap"><table class="tbl sm si-fit"><thead><tr>
      <th>Ngày</th><th class="r">Sỉ cấp 1</th><th class="r">Sỉ thường</th><th>Ghi chú</th></tr></thead><tbody>${
      ls.map(l => `<tr><td class="nw">${esc(fmtDate(l.date))}</td><td class="r">${l.si1 ? money(l.si1) : '—'}</td><td class="r">${l.si2 ? money(l.si2) : '—'}</td>
        <td>${esc(l.note || '')}</td></tr>`).join('')}</tbody></table></div>`;
    form.appendChild(his);
  }
  el.addEventListener('input', ve);
  ve();
}

/* ---- 🏷 Hãng đổi giá: sửa cả một thương hiệu trong một hộp ----
   Mỗi mã một dòng: vốn mới, sỉ cấp 1, sỉ thường. Ô "đổi tất cả %" điền vốn mới
   cho mọi dòng; tick "giữ % lãi" thì gõ vốn tới đâu giá sỉ tự tính theo tới
   đó (dòng nào đã tự sửa giá sỉ bằng tay thì thôi không đè). */
function siBrandForm(brand){
  const us = siUnits().filter(u => u.brand === (brand || ''));
  if (!us.length){ toast('Thương hiệu này chưa có mã nào'); return; }
  const o = v => v ? v.toLocaleString('vi-VN') : '';
  const body = `<div class="form">
    <div class="fld half"><label>Áp dụng từ ngày</label><input class="inp" type="date" id="siD" value="${today()}" max="${today()}"></div>
    <div class="fld half"><label>Lý do / ghi chú</label><input class="inp" id="siN" placeholder="Hãng tăng giá từ 01/12…"></div>
    <div class="fld half"><label>Đổi giá vốn tất cả theo %</label>
      <div style="display:flex;gap:6px"><input class="inp" id="siP" inputmode="decimal" placeholder="vd 5 hoặc -3">
      <button type="button" class="btn sm" id="siPOk">Điền vốn mới</button></div></div>
    <div class="fld half"><label>&nbsp;</label><label class="chk"><input type="checkbox" id="siK" checked> Giữ % lãi giá sỉ khi vốn đổi (tròn nghìn)</label></div>
  </div>
  <div class="tblwrap"><table class="tbl sm si-bulk"><thead><tr><th>Mã</th><th class="r">Vốn mới</th><th class="r">Sỉ cấp 1 / NV</th><th class="r">Sỉ thường</th>
    <th class="r" title="Khách trả sau voucher shop — để tính ROAS từng shop">Giá bán lẻ</th></tr></thead><tbody>${
    us.map((u, i) => `<tr data-i="${i}"><td><b>${esc(u.p.name)}</b>${u.sid ? ' <span class="dim">· ' + esc(u.nhan) + '</span>' : ''}
        <div class="dim">vốn ${u.von ? money(u.von) : '—'} · sỉ 1 ${u.si1 ? money(u.si1) : '—'} · sỉ thường ${u.si2 ? money(u.si2) : '—'}</div></td>
      <td class="r" data-h="Vốn mới"><input class="inp" data-sep="money" data-k="cost" value="${o(u.von)}"></td>
      <td class="r" data-h="Sỉ cấp 1 / NV"><input class="inp" data-sep="money" data-k="si1" value="${o(u.si1)}"><div class="dim" data-l="si1"></div></td>
      <td class="r" data-h="Sỉ thường"><input class="inp" data-sep="money" data-k="si2" value="${o(u.si2)}"><div class="dim" data-l="si2"></div></td>
      <td class="r" data-h="Giá bán lẻ"><input class="inp" data-sep="money" data-k="ban" value="${o(u.ban)}"></td></tr>`).join('')}</tbody></table></div>`;
  const el = openModal('Hãng đổi giá — ' + (brand || 'chưa gắn thương hiệu') + ' · ' + us.length + ' mã', body,
    `<div class="btns end"><div class="grow"></div><button class="btn" data-act="closem">Huỷ</button><button class="btn pri" id="siSave">Lưu cả bảng</button></div>`, true);
  const row = i => el.querySelector(`tr[data-i="${i}"]`);
  const gv = (i, k) => parseMoney(row(i).querySelector(`[data-k="${k}"]`).value);
  const sv = (i, k, n) => { row(i).querySelector(`[data-k="${k}"]`).value = o(n); };
  const nhan = i => {
    const von = gv(i, 'cost');
    ['si1', 'si2'].forEach(k => { const l = siLai(gv(i, k), von); row(i).querySelector(`[data-l="${k}"]`).innerHTML = l == null ? '' : `<span class="${l <= 0 ? 'bad' : ''}">${l <= 0 ? 'LỖ ' : 'lãi '}${pctText(l, 1)}</span>`; });
  };
  const theoVon = i => {
    const u = us[i], von = gv(i, 'cost');
    if (el.querySelector('#siK').checked && von && u.von && von !== u.von)
      ['si1', 'si2'].forEach(k => { if (!row(i).querySelector(`[data-k="${k}"]`).dataset.tay && u[k]) sv(i, k, siGoiY(u[k], u.von, von)); });
    nhan(i);
  };
  us.forEach((u, i) => nhan(i));
  el.addEventListener('input', e => {
    const tr = e.target.closest('tr[data-i]');
    if (!tr) return;
    const i = +tr.dataset.i;
    if (e.target.dataset.k === 'cost') theoVon(i); else { e.target.dataset.tay = '1'; nhan(i); }
  });
  el.querySelector('#siPOk').onclick = () => {
    const p = parseFloat(String(el.querySelector('#siP').value).replace(',', '.'));
    if (!isFinite(p) || !p){ toast('Gõ số % — vd 5 là tăng 5%, -3 là giảm 3%'); return; }
    us.forEach((u, i) => { if (u.von){ sv(i, 'cost', Math.round(u.von * (1 + p / 100) / 100) * 100); theoVon(i); } });
  };
  el.querySelector('#siSave').onclick = () => {
    const date = el.querySelector('#siD').value, note = el.querySelector('#siN').value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)){ toast('Chưa chọn ngày áp dụng'); return; }
    if (date > today()){ toast('Ngày áp dụng chưa tới'); return; }
    let nVon = 0, nSi = 0, nBan = 0;
    us.forEach((u, i) => {
      if (siBanSet(u.p.id, u.sid, gv(i, 'ban'), u.sid ? u.nhan : '', u.le)) nBan++;
      const cost = gv(i, 'cost');
      if (cost && cost !== u.von){
        const rec = costLogAdd(u.p.id, u.sid, cost, date, note || 'hãng đổi giá');
        const ls = costLogsOf(u.p.id, u.sid);
        if (rec && ls[ls.length - 1].id === rec.id) costUnitSet(u.p.id, u.sid, cost);
        nVon++;
      }
      if (siSet(u.p.id, u.sid, gv(i, 'si1'), gv(i, 'si2'), date, note, u.sid ? u.nhan : '', u.le)) nSi++;
    });
    if (!nVon && !nSi && !nBan){ toast('Không có gì thay đổi'); return; }
    ensure(); save(); closeModal(); render();
    toast('Đã lưu: ' + [nVon ? nVon + ' mã đổi giá vốn' : '', nSi ? nSi + ' mã đổi giá sỉ' : '', nBan ? nBan + ' mã đổi giá bán' : ''].filter(Boolean).join(', '));
  };
}
async function siCopy(lv){
  const us = giasiLoc(giasiUnits());
  const t = siText(us, lv);
  if (!t){ toast('Chưa mã nào có ' + (lv === 'si1' ? 'giá sỉ cấp 1' : 'giá sỉ thường')); return; }
  try { await navigator.clipboard.writeText(t); toast('Đã chép ' + t.split('\n').filter(x => x.startsWith('•')).length + ' mã — dán vào Zalo được rồi'); }
  catch(e){ openModal('Bảng giá để chép', `<textarea class="inp" rows="16" style="width:100%" data-no-list data-no-autocap>${esc(t)}</textarea>`, '', true); }
}

/* Ghi mốc hôm nay cho mọi đơn vị có giá vốn mà sổ chưa có dòng nào. Để sổ có
   điểm xuất phát — không có mốc đầu thì lần đổi giá tới không có gì để so. */
function costLogBase(shopId){
  const ds = costBook(shopId).filter(u => u.cost && (!u.logs.length || u.lech));
  if (!ds.length){ toast('Mọi mã đã có mốc trong sổ'); return; }
  if (!confirm(`Ghi mốc hôm nay (${fmtDate(today())}) cho ${ds.length} mã, bằng đúng giá vốn đang dùng?\n\n` +
    `Nếu biết ngày nhập thật của mã nào, bấm "Cập nhật" ở dòng đó và chọn ngày thay vì dùng nút này.`)) return;
  ds.forEach(u => costLogAdd(u.p.id, u.sid, u.cost, today(), u.lech ? 'khớp lại với giá đang dùng' : 'mốc đầu tiên'));
  ensure(); save(); render();
  toast('Đã ghi mốc cho ' + ds.length + ' mã');
}

/* Phần "giữ giá hãng" của biểu mẫu giá vốn / size, chạy theo từng phím gõ.

   Tick vào thì ô giá niêm yết (giá treo Shopee) bị KHOÁ và tự điền bằng giá
   hãng cộng voucher — để không ai gõ tay một giá treo khiến khách trả dưới
   giá hãng. Bỏ tick thì ô mở lại, ô giá hãng ẩn đi. giaHang = 0 ở đây nghĩa
   là con này có size (giá hãng nằm ở từng size), lúc đó chỉ bật/tắt ô.
   Trả về một đoạn giải thích để đặt lên đầu ô xem trước. */
function giuGiaO(el, giaHang, vPct, luonBat){
  const chk  = el.querySelector('[data-f="giuGia"]');
  const bat  = luonBat || !!(chk && chk.checked);
  const oHang = el.querySelector('[data-f="giaHang"]');
  const oGia  = el.querySelector('[data-f="price"]');
  if (oHang && !luonBat) oHang.closest('.fld').style.display = bat ? '' : 'none';
  if (!oGia) return '';
  /* Nhãn đổi theo: ô bị khoá mà vẫn ghi "Giá niêm yết" thì dễ tưởng đó là
     giá của hãng — hai con số khác nhau đúng bằng phần voucher. */
  const nhan = oGia.closest('.fld').querySelector('label');
  if (nhan && !nhan.dataset.goc) nhan.dataset.goc = nhan.innerHTML;
  if (nhan) nhan.innerHTML = bat && giaHang ? '🔒 Giá treo trên Shopee — app tự tính' : nhan.dataset.goc;
  if (!bat || !giaHang){
    oGia.readOnly = false; oGia.classList.remove('locked');
    return bat ? `<div class="warn" style="margin-bottom:6px">🔒 Điền <b>giá niêm yết của hãng</b> để app tính giá treo Shopee.</div>` : '';
  }
  const p = giaShopee(giaHang, vPct);
  oGia.value = p.toLocaleString('vi-VN');
  oGia.readOnly = true; oGia.classList.add('locked');
  const tra = p - Math.round(p * vPct / 100);
  return `<div style="margin-bottom:6px">🔒 Giá treo Shopee <b>${money(p)}</b> = giá hãng ${money(giaHang)}${
    vPct ? ` ÷ (1 − ${ratePct(vPct)} voucher)` : ''} · khách dùng voucher trả <b>${money(tra)}</b>${
    tra > giaHang ? ` <span class="dim">(cao hơn giá hãng ${money(tra - giaHang)} vì làm tròn lên nghìn)</span>` : ''}${
    vPct ? '' : ` <span class="dim">— chưa đặt voucher shop nên giá treo bằng đúng giá hãng</span>`}</div>`;
}

/* Combo dựng từ một sản phẩm chính.

   Chỉ hỏi ba thứ là của riêng combo: giá bán, voucher, và phần hàng kèm
   thêm. Giá vốn phần chính KHÔNG hỏi lại — nó đọc thẳng từ sản phẩm mẹ, nên
   sửa giá nhập một lần là mọi combo tính lại theo. Bảng phí và phí đóng gói
   cũng dùng chung: cùng ngành hàng, cùng cái hộp. */
function comboForm(pid, cid, sidMacDinh){
  const p = productOf(pid);
  if (!p){ toast('Không tìm thấy sản phẩm'); return; }
  const c = costOf(p.id);
  if (!c){ toast('Điền giá vốn cho sản phẩm chính đã'); costSpForm(pid); return; }
  const szs = c.sizes || [];
  const cu = cid ? (c.combos || []).find(x => x.cid === cid) : null;
  if (cid && !cu){ toast('Không tìm thấy combo này'); return; }
  const isNew = !cu;

  /* Vốn phần chính của combo phụ thuộc size nó ghép từ, mà size thì đổi được
     ngay trong biểu mẫu — nên tra lại mỗi lần vẽ ô xem trước, không chốt một
     con số lúc mở form. */
  const vonGoc = sid => { const z = sid ? szs.find(q => q.sid === sid) : null; return z ? z.cost : c.cost; };
  const tenGoc = sid => { const z = sid ? szs.find(q => q.sid === sid) : null;
                          return z ? p.name + ' — ' + (z.name || 'size') : p.name; };
  const sid0 = cu ? (cu.sid || '') : (sidMacDinh || (szs.length ? szs[0].sid : ''));

  const fields = [
    {k:'name', l:'Tên combo', t:'text', req:true, ph:'Sáp Roug + Gôm xịt'}
  ];
  /* Con có size thì BẮT chọn size, không cho rơi về "sản phẩm gốc": khi đã
     có size thì giá vốn gốc không còn là giá của thứ gì bán được, ghép từ nó
     là ra một con số không có thật. */
  if (szs.length) fields.push({k:'sid', l:'Ghép từ size nào', t:'select', req:true,
    opts: szs.map(z => [z.sid, (z.name || 'size') + ' — vốn ' + money(z.cost)]),
    hint:'Giá vốn phần chính lấy thẳng từ size này, không nhập lại'});
  fields.push(
    {k:'price', l:'Giá bán của combo', t:'money', half:true, ph:'279.000',
     hint:'Giá niêm yết của combo, chưa trừ gì'},
    {k:'voucherPct', l:'Voucher của shop', t:'number', half:true, ph:'0',
     hint:'Theo %, riêng cho combo này'},
    {k:'addCost', l:'Giá vốn hàng KÈM THÊM', t:'money', half:true, ph:'60.000',
     hint:'Chỉ phần thêm vào — đừng cộng cả giá vốn phần chính vào đây'},
    {k:'gift', l:'Quà tặng kèm', t:'money', half:true, ph:'0',
     hint:'Để tăng tỉ lệ chốt. Tính vào giá vốn như mọi khoản khác.'},
    {k:'note', l:'Ghi chú', t:'textarea', rows:2});

  const el = formModal({
    title: isNew ? 'Combo từ ' + tenGoc(sid0) : (cu.name || 'Sửa combo'),
    wide: true,
    saveLabel: isNew ? 'Thêm combo' : 'Lưu',
    values: cu || {name:'', sid: sid0, price:0, addCost:0, gift:0, voucherPct: c.voucherPct, note:''},
    extra: `<div class="explain">Giá vốn phần chính app <b>lấy thẳng</b> từ ${
      szs.length ? 'size bạn chọn' : '<b>' + esc(p.name) + '</b> (' + money(c.cost) + ')'},
      bạn chỉ điền thêm phần hàng kèm. Bảng phí và phí đóng gói dùng chung với sản phẩm chính.</div>`,
    fields,
    onSave(v){
      if (!v.name || !v.name.trim()){ toast('Đặt tên cho combo đã'); return false; }
      if (szs.length && !v.sid){ toast('Chọn size để ghép combo'); return false; }
      const rec = db.costs.find(x => x.id === c.id);
      if (!rec) return false;
      if (!Array.isArray(rec.combos)) rec.combos = [];
      const o = cu ? rec.combos.find(x => x.cid === cu.cid) : {cid: uid()};
      Object.assign(o, {name: v.name.trim(), sid: szs.length ? (v.sid || '') : '',
                        price: v.price, addCost: v.addCost,
                        gift: v.gift, voucherPct: v.voucherPct, note: v.note});
      if (!cu) rec.combos.push(o);
      stamp(rec); ensure(); save();
      ui.costOpen[p.id] = true;
      if (o.sid) ui.costOpen[p.id + '|' + o.sid] = true;
      ui.costSel = 'c:' + o.cid;
      toast(isNew ? 'Đã thêm combo' : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      if (!confirm(`Xoá combo "${cu.name}"?\n\nSản phẩm chính không đổi gì cả.`)) return false;
      const rec = db.costs.find(x => x.id === c.id);
      rec.combos = (rec.combos || []).filter(x => x.cid !== cu.cid);
      stamp(rec); save();
      if (ui.costSel === 'c:' + cu.cid) ui.costSel = '';
      toast('Đã xoá combo'); render();
    }
  });

  /* Ô xem trước, tính lại theo từng phím gõ — giống biểu mẫu sản phẩm. */
  const box = document.createElement('div');
  box.className = 'explain';
  box.style.marginTop = '4px';
  el.querySelector('.mbody').appendChild(box);
  const doc = () => {
    const g = k => { const i = el.querySelector(`[data-f="${k}"]`); return i ? i.value : ''; };
    const sid = szs.length ? g('sid') : '';
    const goc = costCalc(p, sid ? {sid} : null);
    const x = costFrom({gia: parseMoney(g('price')), F: shopFees(shopOf(c.shopId)),
                        vPct: +String(g('voucherPct')).replace(',','.') || 0,
                        feePct: c.feePct, pack: c.packCost,
                        von: vonGoc(sid), vonThem: parseMoney(g('addCost')), gift: parseMoney(g('gift'))});
    if (!x){ box.innerHTML = 'Điền <b>giá bán của combo</b> thì ô này hiện kết quả ngay khi bạn gõ.'; return; }
    box.innerHTML = `Ghép từ <b>${esc(tenGoc(sid))}</b> · giá bán thực <b>${money(x.gbt)}</b> ·
      Shopee giữ <b>${money(x.tongPhi)}</b> · thực nhận <b>${money(x.thucNhan)}</b><br>
      Vốn <b>${money(x.tongVon)}</b> = chính ${money(x.von)} + kèm ${money(x.vonThem)}${
        x.gift ? ' + quà ' + money(x.gift) : ''}<br>` + (x.lo
        ? `<span class="bad"><b>Lỗ ${money(-x.lai)} mỗi đơn dù không chạy quảng cáo.</b></span>`
        : `Lãi mỗi đơn <b>${money(x.lai)}</b> · ACOS max <b>${pctText(x.acos, 1)}</b> ·
           <b>ROAS min ${xText(x.roas)}</b>` + (goc && goc.roas
             ? ` <span class="dim">— ${esc(tenGoc(sid))} đứng một mình là ${xText(goc.roas)}</span>` : ''));
  };
  el.addEventListener('input', doc);
  el.addEventListener('change', doc);
  doc();
}

/* ============================================================
   DỰ ÁN SO GIÁ — ba biểu mẫu

   Dự án giữ giá con của đối thủ; phương án là một cách ghép hàng để đánh
   lại; phần là một dòng trong rổ đó, TRỎ tới thứ đã có trong bảng giá vốn.
   Không biểu mẫu nào ở đây hỏi lại giá vốn — hỏi lại là tạo ra bản sao thứ
   hai, và hai bản sao thì sớm muộn cũng lệch nhau mà không ai biết.
   ============================================================ */
/* ============================================================
   ★ KEY SKU — dấu hero và bảng giá đối thủ
   ============================================================ */
/* Bật/tắt dấu ★. Không hỏi lại: nó không xoá gì, chỉ quyết định con này có
   nằm trong tab Key SKU hay không, và bấm lại mất đúng một giây. */
function toggleHero(pid){
  const p = productOf(pid);
  if (!p){ toast('Không tìm thấy sản phẩm'); return; }
  const cu = costOf(pid);
  if (!cu){ toast('Điền giá vốn cho con này đã rồi hãy đánh dấu Key SKU'); costSpForm(pid); return; }
  const rec = db.costs.find(x => x.id === cu.id);
  rec.hero = !rec.hero;
  stamp(rec); ensure(); save(); render();
  toast(rec.hero ? '★ ' + p.name + ' vào Key SKU' : 'Đã bỏ dấu Key SKU của ' + p.name);
}

/* Một ô đối thủ. Năm ô có sẵn nên đây luôn là SỬA, không bao giờ là "thêm" —
   không có nút xoá dòng, xoá tên đi là ô trở lại trống.

   Ngày kiểm điền sẵn hôm nay: người ta mở biểu mẫu này đúng lúc vừa vào xem
   giá bên kia, nên mặc định đó gần như luôn đúng. Bắt gõ tay thì chín lần
   trên mười ô ngày sẽ bị bỏ trống, và bảng mất luôn cái mốc "còn đúng không". */
function rivalForm(pid, rid){
  const p = productOf(pid);
  if (!p){ toast('Không tìm thấy sản phẩm'); return; }
  const c = costOf(p.id);
  if (!c){ toast('Điền giá vốn cho con này đã'); costSpForm(pid); return; }
  const i = RIVAL_IDS.indexOf(rid);
  if (i < 0){ toast('Không tìm thấy ô đối thủ này'); return; }
  const cu = c.rivals[i];

  /* Mốc để so trong ô xem trước: đúng đơn vị đang mở ở trang chi tiết. */
  const sel = selParse(ui.costSel);
  const x = costCalc(p, sel) || costCalc(p) ||
            (costUnits(p)[0] ? costUnits(p)[0].x : null);
  const nhan = !x ? p.name
             : x.cb ? (x.cb.name || 'combo') : x.sz ? (x.sz.name || 'size') : p.name;

  const el = formModal({
    title: 'Đối thủ ' + (i + 1) + ' của ' + p.name,
    wide: true, saveLabel: 'Lưu',
    values: cu.name || cu.price
      ? Object.assign({}, cu, {at: cu.at || today()})
      : {name:'', shop:'', url:'', price:0, promo:'', at: today()},
    extra: x ? `<div class="explain">Giá bán thực của <b>${esc(nhan)}</b> đang là
      <b>${money(x.gbt)}</b>. Điền giá bán của đối thủ — <b>giá khách thật sự trả</b>, đã trừ
      voucher của shop bên đó — app so ngay và tính hộ hạ về giá đó thì lãi còn bao nhiêu.</div>`
      : `<div class="explain">Con này chưa có giá bán nên chưa so được. Điền giá đối thủ
         trước cũng không sao, so sánh sẽ hiện ra khi bạn điền giá bán của mình.</div>`,
    fields: [
      {k:'name', l:'Tên con hàng của đối thủ', t:'text', ph:'Sáp Akuma Matte 100gr',
       hint:'Để trống là ô này trở lại trống'},
      {k:'shop', l:'Tên gian hàng', t:'text', half:true, ph:'Akuma Official'},
      {k:'price', l:'Giá bán — giá khách trả', t:'money', half:true, ph:'199.000',
       hint:'Giá sau voucher của shop bên đó, không phải giá gạch ngang'},
      {k:'promo', l:'Chương trình khuyến mãi · ghi chú', t:'textarea', rows:3,
       ph:'Mua 2 tặng gôm mini · freeship extra · đang chạy livestream'},
      {k:'url', l:'Link', t:'text', half:true, ph:'https://shopee.vn/…'},
      {k:'at', l:'Ngày kiểm giá', t:'date', half:true,
       hint:'Quá ' + RIVAL_STALE + ' ngày là app báo bảng đã cũ'}
    ],
    onSave(v){
      const rec = db.costs.find(z => z.id === c.id);
      if (!rec) return false;
      rec.rivals[i] = {rid, name: (v.name || '').trim(), shop: v.shop, url: v.url,
                       price: v.price, promo: v.promo,
                       at: (v.name || v.price) ? (v.at || today()) : ''};
      /* Điền đối thủ cho một con nghĩa là đang theo dõi nó — bật luôn ★ để
         nó xuất hiện ở tab Key SKU, thay vì bắt nhớ bấm thêm một nút nữa. */
      if ((v.name || v.price) && !rec.hero) rec.hero = true;
      stamp(rec); ensure(); save();
      toast(v.name || v.price ? 'Đã lưu' : 'Đã xoá ô đối thủ này');
    }
  });

  /* Ô xem trước: hạ về đúng giá vừa gõ thì còn gì. */
  if (!x) return;
  const box = document.createElement('div');
  box.className = 'explain';
  box.style.marginTop = '4px';
  el.querySelector('.mbody').appendChild(box);
  const doc = () => {
    const g = k => { const z = el.querySelector(`[data-f="${k}"]`); return z ? z.value : ''; };
    const gia = parseMoney(g('price'));
    if (!gia){ box.innerHTML = 'Điền <b>giá bán</b> của đối thủ thì ô này hiện kết quả ngay khi bạn gõ.'; return; }
    const gap = x.gbt - gia;
    const d = costFrom({gia, F: x.F, vPct: 0, feePct: x.feePct, pack: x.pack,
                        von: x.von, vonThem: x.vonThem, gift: x.gift});
    box.innerHTML = (gap > 0
        ? `Mình đang <b class="bad">đắt hơn ${money(gap)}</b> (${pctText(gap / gia * 100, 0)})`
        : gap < 0 ? `Mình đang <b class="ok">rẻ hơn ${money(-gap)}</b> (${pctText(-gap / gia * 100, 0)})`
                  : `Hai bên <b>bằng giá nhau</b>`) + `<br>` +
      /* "Hạ về" chỉ đúng khi mình đang đắt hơn. Đối thủ bán cao hơn mà vẫn
         viết "hạ về" thì câu đó sai, và sai kiểu ai đọc cũng thấy. */
      (!d ? '' : (nhanGia => d.lo
        ? `<span class="bad"><b>${nhanGia} ${money(gia)} là lỗ ${money(-d.lai)} mỗi đơn</b> dù không chạy
           quảng cáo — con này không đuổi giá được.</span>`
        : `${nhanGia} ${money(gia)}: lãi ${gap > 0 ? 'còn' : 'thành'} <b>${money(d.lai)}</b> mỗi đơn ·
           <b>ROAS min ${xText(d.roas)}</b> <span class="dim">(đang là ${xText(x.roas)})</span>`
      )(gap > 0 ? 'Hạ về' : gap < 0 ? 'Bán ngang' : 'Ở'));
  };
  el.addEventListener('input', doc);
  el.addEventListener('change', doc);
  doc();
}

/* ============================================================
   DỰ ÁN — SẢN PHẨM TỔNG

   Hai biểu mẫu, không hơn: một để đặt tên dự án, một để chọn sản phẩm bỏ vào.
   Không biểu mẫu nào hỏi giá vốn — giá vốn ở bảng giá vốn, dự án chỉ giữ id.
   ============================================================ */
function pjForm(id){
  const pj = id ? projOf(id) : null;
  if (id && !pj){ toast('Không tìm thấy dự án'); return; }
  const isNew = !pj;
  const ds = shops().filter(s => !s.archived);
  const r = pj ? pj.rival : {name:'', price:0, url:''};

  formModal({
    title: isNew ? 'Sản phẩm tổng mới' : (pj.name || 'Sửa dự án'),
    wide: true,
    saveLabel: isNew ? 'Tạo' : 'Lưu',
    values: {
      name: pj ? pj.name : '',
      shopId: pj ? pj.shopId : (ds.some(x => x.id === ui.costShop) ? ui.costShop : (ds[0] ? ds[0].id : '')),
      stage: pj ? pj.stage : 'draft', note: pj ? pj.note : '',
      rname: r.name, rprice: r.price, rurl: r.url
    },
    extra: `<div class="explain">Dự án là một <b>sản phẩm tổng</b>: bên trong nó là vài sản phẩm
      thật, mỗi con vẫn giữ nguyên size và combo của mình. Sản phẩm không bị nhân bản —
      dự án chỉ trỏ tới chúng.</div>`,
    fields: [
      {k:'name', l:'Tên sản phẩm tổng', t:'text', req:true, ph:'Akuma — bộ tạo kiểu tóc'},
      {k:'shopId', l:'Bán ở gian hàng nào', t:'select', half:true,
       opts: [['', '— chưa chọn —']].concat(ds.map(x => [x.id, x.name])),
       hint:'Dự án nằm ở tab của gian hàng này'},
      {k:'stage', l:'Trạng thái', t:'select', half:true, opts: PJ_STAGES.map(x => [x.id, x.label])},
      {t:'sec', l:'Con của đối thủ đang phải đánh — để trống cũng được'},
      {k:'rname', l:'Tên con đó', t:'text', ph:'Sáp Akuma Matte 100gr'},
      {k:'rprice', l:'Nó đang bán bao nhiêu', t:'money', half:true, ph:'199.000',
       hint:'Chỉ để làm mốc nhìn cạnh ROAS min, không tham gia phép tính nào'},
      {k:'rurl', l:'Link', t:'text', half:true, ph:'https://shopee.vn/…'},
      {k:'note', l:'Ghi chú', t:'textarea', rows:2}
    ],
    onSave(v){
      if (!v.name || !v.name.trim()){ toast('Đặt tên cho dự án đã'); return false; }
      const rec = isNew ? stamp({productIds:[]}) : db.projects.find(x => x.id === pj.id);
      if (!rec) return false;
      Object.assign(rec, {name: v.name.trim(), shopId: v.shopId, stage: v.stage, note: v.note,
                          rival: {name: v.rname, price: v.rprice, url: v.rurl}});
      stamp(rec);
      if (isNew) db.projects.push(rec);
      ensure(); save();
      if (v.shopId) ui.costShop = v.shopId;
      ui.costTab = 'pj';
      toast(isNew ? 'Đã tạo' : 'Đã lưu');
      if (isNew) setTimeout(() => go('pj', rec.id), 80);
    },
    onDelete: isNew ? null : () => {
      if (!confirm(`Xoá dự án "${pj.name}"?\n\n${(pj.productIds || []).length} sản phẩm bên trong KHÔNG bị xoá — chúng vẫn nằm nguyên trong bảng giá vốn.`)) return false;
      const rec = db.projects.find(x => x.id === pj.id);
      rec.deleted = true; stamp(rec); save();
      toast('Đã xoá dự án'); ui.costTab = 'pj'; go('cost');
    }
  });
}

/* Chọn sản phẩm bỏ vào dự án. Tick nhiều con một lượt, vì dựng một sản phẩm
   tổng là việc gom vài con lại chứ không phải thêm từng cái một. */
function pjAddForm(id){
  const pj = projOf(id);
  if (!pj){ toast('Không tìm thấy dự án'); return; }
  const dang = new Set(pj.productIds || []);
  /* Bày MỌI sản phẩm có bảng giá vốn, không lọc theo gian hàng: một sản phẩm
     tổng hoàn toàn có thể ghép hàng từ gian hàng kia. */
  const ds = products().filter(p => !p.archived && costOf(p.id))
    .sort((a,b) => norm(a.name).localeCompare(norm(b.name), 'vi'));
  if (!ds.length){
    toast('Chưa con nào có giá vốn — thêm ở tab Giá vốn sản phẩm đã');
    return;
  }
  const val = {};
  ds.forEach(p => { if (dang.has(p.id)) val[p.id] = true; });

  formModal({
    title: 'Sản phẩm trong "' + (pj.name || 'dự án') + '"',
    wide: true, saveLabel: 'Lưu',
    values: {ds: val},
    extra: `<div class="explain">Bỏ tick là con đó rời khỏi dự án — <b>không</b> bị xoá khỏi
      bảng giá vốn. Muốn thêm một con chưa có ở đây thì tạo nó ở tab <b>Giá vốn sản phẩm</b> trước.</div>`,
    fields: [
      /* Nhãn kèm ROAS min để chọn mà không phải mở từng con ra xem. Con có
         size thì in cả DẢI, vì lúc đó không có một con số nào đại diện được
         cho nó — costCalc(p) trơn trả về giá bán 0 của bản ghi gốc. */
      {k:'ds', l:'', t:'checks', opts: ds.map(p => {
        const c = costOf(p.id);
        const n = (c.sizes || []).length, m = (c.combos || []).length;
        const ros = costUnits(p).map(u => u.x.roas).filter(Boolean);
        const lo  = costUnits(p).some(u => u.x.lo);
        return {id: p.id, label: p.name +
          (p.brand ? ' · ' + p.brand : '') +
          (n ? ' · ' + n + ' size' : '') + (m ? ' · ' + m + ' combo' : '') +
          (lo ? ' — CÓ CON ĐANG LỖ' : !ros.length ? ' — chưa có giá bán'
             : ' — ROAS min ' + xText(Math.min.apply(null, ros)) +
               (ros.length > 1 ? ' – ' + xText(Math.max.apply(null, ros)) : ''))};
      })}
    ],
    onSave(v){
      const rec = db.projects.find(x => x.id === pj.id);
      if (!rec) return false;
      rec.productIds = ds.filter(p => v.ds && v.ds[p.id]).map(p => p.id);
      stamp(rec); ensure(); save();
      toast(rec.productIds.length ? 'Đã lưu ' + rec.productIds.length + ' sản phẩm' : 'Dự án giờ trống');
    }
  });
}

/* Bỏ một con khỏi dự án từ nút ✕ trên bảng. Không hỏi lại: nó không xoá gì
   cả, con hàng vẫn nguyên trong bảng giá vốn, và tick lại mất đúng hai giây. */
function pjDrop(id){
  const [pjId, pid] = String(id).split('|');
  const pj = projOf(pjId);
  const p  = productOf(pid);
  if (!pj || !p) return;
  const rec = db.projects.find(x => x.id === pj.id);
  rec.productIds = (rec.productIds || []).filter(x => x !== pid);
  stamp(rec); save(); render();
  toast('Đã bỏ ' + p.name + ' khỏi dự án — sản phẩm vẫn còn trong bảng giá vốn');
}

/* Size của một sản phẩm — 50gr / 100gr / 150gr.

   Chỉ ba ô: tên, giá vốn, giá bán. Voucher, quà, phí ngành hàng và phí đóng
   gói đều lấy từ sản phẩm mẹ. Cho size ô riêng cho từng thứ nghe linh hoạt
   hơn, nhưng thực tế là bốn chỗ phải sửa mỗi lần Shopee đổi phí. */
function sizeForm(pid, sid){
  const p = productOf(pid);
  if (!p){ toast('Không tìm thấy sản phẩm'); return; }
  const c = costOf(p.id);
  if (!c){ toast('Điền giá vốn cho sản phẩm đã rồi hãy tách size'); costSpForm(pid); return; }
  const szs = c.sizes || [];
  const cu = sid ? szs.find(x => x.sid === sid) : null;
  if (sid && !cu){ toast('Không tìm thấy size này'); return; }
  const isNew = !cu;
  /* Size ĐẦU TIÊN mượn sẵn giá vốn và giá bán đang có ở bản ghi gốc. Không
     làm thế thì hai con số bạn đã điền bỗng thành vô dụng mà không ai nói,
     và bạn phải gõ lại đúng chúng. */
  const dau = isNew && !szs.length;

  const el = formModal({
    title: isNew ? (dau ? 'Tách ' + p.name + ' thành size' : 'Thêm size cho ' + p.name)
                 : (cu.name || 'Sửa size'),
    wide: true,
    saveLabel: isNew ? 'Thêm size' : 'Lưu',
    values: cu || {name:'', cost: dau ? c.cost : 0, price: dau ? parseMoney(p.price) : 0, note:'',
                   giaHang: dau && c.giuGia ? c.giaHang : 0},
    extra: dau
      ? `<div class="explain">Từ lúc có size, <b>giá vốn và giá bán ở bản ghi gốc không dùng tới nữa</b> —
         mỗi size tự mang số của nó. Hai ô dưới đã điền sẵn số đang có của ${esc(p.name)} để bạn
         không phải gõ lại; sửa lại nếu size này khác.</div>`
      : `<div class="explain">Voucher ${ratePct(c.voucherPct)}, quà ${money(c.gift)},
         phí đóng gói và bảng phí ngành hàng <b>dùng chung</b> với ${esc(p.name)} — sửa một lần
         là cả ${szs.length + 1} size đổi theo.</div>`,
    fields: [
      {k:'name', l:'Tên size', t:'text', req:true, ph:'100gr'},
      {k:'cost', l:'Giá vốn của size này', t:'money', half:true, ph:'90.000',
       hint:'Mua vào, đã gồm ship về kho'},
      c.giuGia ? {k:'giaHang', l:'Giá niêm yết của hãng cho size này', t:'money', half:true, ph:'189.000',
                  hint:'Sản phẩm này đang 🔒 giữ giá hãng — giá treo Shopee app tự tính'} : null,
      {k:'price', l:'Giá niêm yết của size này', t:'money', half:true, ph:'189.000'},
      {k:'note', l:'Ghi chú', t:'textarea', rows:2}
    ],
    onSave(v){
      if (!v.name || !v.name.trim()){ toast('Đặt tên cho size đã'); return false; }
      const rec = db.costs.find(x => x.id === c.id);
      if (!rec) return false;
      if (!Array.isArray(rec.sizes)) rec.sizes = [];
      const o = cu ? rec.sizes.find(x => x.sid === cu.sid) : {sid: uid()};
      const vonCu = cu ? cu.cost : 0;
      if (c.giuGia && v.giaHang) v.price = giaShopee(v.giaHang, c.voucherPct);
      Object.assign(o, {name: v.name.trim(), cost: v.cost, price: v.price, note: v.note,
                        giaHang: c.giuGia ? v.giaHang : (cu ? cu.giaHang || 0 : 0)});
      if (!cu) rec.sizes.push(o);
      /* Size đầu tiên kế thừa giá vốn gốc — nên kế thừa luôn lịch sử của nó.
         Dời các dòng sổ sang size này chứ không chép: chép là hai bản lịch sử
         của cùng một lần nhập hàng. */
      if (dau) costLogsOf(p.id, '').forEach(l => {
        const r = db.costlogs.find(x => x.id === l.id);
        if (r){ r.sid = o.sid; stamp(r); }
      });
      costLogAuto(p.id, o.sid, dau && costLogsOf(p.id, o.sid).length ? c.cost : vonCu, v.cost,
                  cu ? 'sửa ở size' : 'giá ban đầu của size');
      /* Combo đang treo thẳng dưới sản phẩm gốc: khi vừa có size đầu tiên,
         gắn chúng vào size đó. Bỏ mặc thì chúng thành combo mồ côi, tính bằng
         một giá vốn không còn ai bán. */
      if (dau) (rec.combos || []).forEach(cb => { if (!cb.sid) cb.sid = o.sid; });
      stamp(rec); ensure(); save();
      ui.costOpen[p.id] = true;
      ui.costSel = 's:' + o.sid;
      toast(isNew ? 'Đã thêm size' : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      const n = (c.combos || []).filter(x => x.sid === cu.sid).length;
      if (!confirm(`Xoá size "${cu.name}"?` +
        (n ? `\n\n${n} combo đang ghép từ size này sẽ rơi về giá vốn gốc của sản phẩm — mở lại và gắn size khác cho chúng.` : ''))) return false;
      const rec = db.costs.find(x => x.id === c.id);
      rec.sizes = (rec.sizes || []).filter(x => x.sid !== cu.sid);
      stamp(rec); ensure(); save();
      if (ui.costSel === 's:' + cu.sid) ui.costSel = '';
      toast('Đã xoá size'); render();
    }
  });

  const box = document.createElement('div');
  box.className = 'explain';
  box.style.marginTop = '4px';
  el.querySelector('.mbody').appendChild(box);
  const doc = () => {
    const g = k => { const i = el.querySelector(`[data-f="${k}"]`); return i ? i.value : ''; };
    const khoa = c.giuGia ? giuGiaO(el, parseMoney(g('giaHang')), c.voucherPct, true) : '';
    const x = costFrom({gia: parseMoney(g('price')), F: shopFees(shopOf(c.shopId)),
                        vPct: c.voucherPct, feePct: c.feePct, pack: c.packCost,
                        von: parseMoney(g('cost')), gift: c.gift});
    if (!x){ box.innerHTML = khoa + 'Điền <b>giá niêm yết</b> thì ô này hiện kết quả ngay khi bạn gõ.'; return; }
    box.innerHTML = khoa + `Giá bán thực <b>${money(x.gbt)}</b> · Shopee giữ <b>${money(x.tongPhi)}</b> ·
      thực nhận <b>${money(x.thucNhan)}</b><br>` + (x.lo
        ? `<span class="bad"><b>Lỗ ${money(-x.lai)} mỗi đơn dù không chạy quảng cáo.</b></span>`
        : `Lãi mỗi đơn <b>${money(x.lai)}</b> · ACOS max <b>${pctText(x.acos, 1)}</b> ·
           <b>ROAS min ${xText(x.roas)}</b>`);
  };
  el.addEventListener('input', doc);
  el.addEventListener('change', doc);
  doc();
}


/* Chép bảng phí sang gian hàng khác. Với hai gian hàng thì chép thẳng; nhiều
   hơn thì hỏi chép sang con nào. */
function costFeeCopy(fromId){
  const from = shopOf(fromId);
  if (!from) return;
  const khac = shops().filter(s => !s.archived && s.id !== fromId);
  if (!khac.length){ toast('Chỉ có một gian hàng'); return; }
  const chep = list => {
    list.forEach(s => {
      const r = db.shops.find(x => x.id === s.id);
      if (!r) return;
      /* Phí cố định ngành hàng KHÔNG chép: đó đúng là con số khác nhau giữa
         shop thường và shop mall, chép đè lên là xoá mất thứ người ta vừa
         ngồi tra. Các khoản còn lại Shopee áp chung nên chép được. */
      r.fees = Object.assign({}, shopFees(r), shopFees(from), {feePct: shopFees(r).feePct});
      stamp(r);
    });
    ensure(); save(); render();
    toast('Đã chép sang ' + list.length + ' gian hàng (giữ nguyên phí ngành hàng của từng shop)');
  };
  if (khac.length === 1){
    if (!confirm(`Chép bảng phí của "${from.name}" sang "${khac[0].name}"?\n\nPhí cố định theo ngành hàng của shop kia được GIỮ NGUYÊN.`)) return;
    chep(khac);
    return;
  }
  const el = openModal('Chép bảng phí sang', `<div class="list">` + khac.map(s =>
    `<div class="li" data-cp="${s.id}"><div class="grow"><div class="li-t">${esc(s.name)}</div>
      <div class="li-s">giữ nguyên phí ngành hàng ${ratePct(shopFees(s).feePct)}</div></div>
      <span class="chip acc">Chép →</span></div>`).join('') + `</div>`, '', false);
  el.addEventListener('click', e => {
    const li = e.target.closest('[data-cp]');
    if (!li) return;
    closeModal();
    chep(khac.filter(s => s.id === li.dataset.cp));
  });
}

/* ============================================================
   HÀNG MỚI VỀ — biểu mẫu
   ============================================================ */
const myName = () => (window.Server && Server.name && Server.name()) || '';

/* Ô chọn người phụ trách. Không đọc được danh sách tài khoản thì gõ tay,
   giống bên việc làm trên chiến dịch. */
function whoField(k, l, macDinh){
  const nguoi = nameCfg || [];
  return nguoi.length
    ? {k, l, t:'select', half:true,
       opts: [['', macDinh || '— chưa giao cho ai —']].concat(nguoi.map(u => [u.id, u.name]))}
    : {k: k + 'Name', l, t:'text', half:true, ph:'gõ tên người phụ trách'};
}
/* Đọc lại ô trên thành {who, whoName}. Giữ cả tên chứ không chỉ id: nhắc
   việc phải đọc được lúc mất mạng, và tin Telegram cần tên chứ không cần id. */
function whoRead(v, k){
  if (v[k] !== undefined){
    const u = (nameCfg || []).find(x => x.id === v[k]);
    return {who: v[k] || '', whoName: u ? u.name : ''};
  }
  return {who: '', whoName: String(v[k + 'Name'] || '').trim()};
}

/* Mã sản phẩm Shopee nằm ngay trong link: …-i.<shop>.<item> hoặc
   /product/<shop>/<item>. Đó chính là "Mã sản phẩm" trong file Shopee Ads,
   nên lấy được mã là quảng cáo về sau tự khớp vào sản phẩm. */
function shopeeItemId(url){
  const s = String(url || '');
  const m = s.match(/-i\.(\d+)\.(\d+)/) || s.match(/\/product\/(\d+)\/(\d+)/);
  if (m) return m[2];
  const q = s.match(/[?&]itemid=(\d+)/i);
  return q ? q[1] : '';
}

function launchForm(L){
  const isNew = !L;
  const chu = isOwner();
  const ds = (may('ads') || may('cost')) ? shops().filter(s => !s.archived) : [];
  L = L || {name:'', date: today(), brand:'', shopId: ds.length === 1 ? ds[0].id : '',
            pids:[], newBrand:false, note:'', closed:false, who:{}, whoName:{}};
  const ps = products().filter(x => !x.archived || L.pids.includes(x.id))
    .sort((a,b) => norm((a.brand || '~') + a.name).localeCompare(norm((b.brand || '~') + b.name), 'vi'));
  const steps = launchSteps();
  const values = Object.assign({}, L, {productIds: L.pids});
  steps.forEach(st => { values['who_' + st.id] = L.who[st.id] || ''; values['who_' + st.id + 'Name'] = L.whoName[st.id] || ''; });

  formModal({
    title: isNew ? 'Đợt hàng mới về' : 'Sửa đợt ' + launchName(L),
    values, wide: true,
    saveLabel: isNew ? 'Tạo đợt' : 'Lưu',
    extra: `<div class="explain">Mỗi sản phẩm trong đợt sẽ có các bước:
      ${steps.filter(s => s.scope === 'sp').map(s => s.icon + ' ' + esc(s.label) +
        ' <span class="dim">(' + (s.days ? '+' + s.days + ' ngày' : 'ngay hôm về') + ')</span>').join(' · ')}.
      Hạn tính từ <b>ngày hàng về</b>. Bước nào quá hạn thì app nhắc ở trang Hôm nay và qua Telegram —
      gộp theo đợt, không nhắc từng sản phẩm.</div>`,
    fields: [
      {k:'brand', l:'Thương hiệu', t:'text', half:true, list: allBrands(),
       ph:'chọn hoặc gõ tên brand mới'},
      {k:'date', l:'Ngày hàng về', t:'date', half:true, req:true},
      {k:'name', l:'Tên đợt', t:'text', half:true, ph:'để trống = Brand · ngày về'},
      ds.length ? {k:'shopId', l:'Gian hàng', t:'select', half:true,
                   opts: [['', '— không ghi —']].concat(ds.map(s => [s.id, s.name]))} : null,
      {k:'newBrand', l:'', t:'check',
       ph:'Brand mới — thêm các bước làm một lần cho cả brand (giữ giá, uỷ quyền, voucher)',
       hint:'Gõ một brand chưa có trong app thì app tự tick ô này'},
      {k:'productIds', l:'Sản phẩm trong đợt', t:'pick', allowNew:true, newLabel:'sản phẩm',
       brands: allBrands(),
       opts: ps.map(x => ({id:x.id, name:x.name, brand:x.brand || '',
                           label:(x.brand ? x.brand + ' · ' : '') + x.name,
                           sub: x.sku || x.shopeeSku || ''})),
       ph:'Gõ tên để tìm — chưa có thì gõ tên rồi bấm Enter',
       emptyHint:'Chưa chọn sản phẩm nào',
       hint:'sản phẩm gõ thêm mà không chọn thương hiệu thì lấy thương hiệu của đợt'},
      {k:'paste', l:'Hoặc dán cả danh sách', t:'textarea', rows:4,
       ph:'mỗi dòng một sản phẩm — copy thẳng từ file báo giá của hãng',
       hint:'tên đã có trong app thì nối vào, không tạo trùng · dán từ Excel thì lấy cột đầu'},
      chu ? {t:'sec', l:'Giao riêng cho đợt này (để trống = theo mặc định)'} : null,
      ...(chu ? steps.map(st => whoField('who_' + st.id, st.icon + ' ' + st.label,
                 '— mặc định' + (st.whoName ? ': ' + st.whoName : ': chưa giao') + ' —')) : []),
      {k:'note', l:'Ghi chú', t:'textarea', rows:2, ph:'số lượng về · điều kiện của hãng…'},
      isNew ? null : {k:'closed', l:'', t:'check',
        ph:'Khép đợt này — thôi nhắc, chuyển xuống mục đã khép'}
    ],
    onSave(v){
      if (!v.date){ toast('Chọn ngày hàng về'); return false; }
      const bCu = brandByName(String(v.brand || '').trim());
      const brand = bCu ? bCu.name : String(v.brand || '').trim();
      const sp = v.productIds || {ids:[], moi:[]};
      /* Dán từ file báo giá: bỏ gạch đầu dòng, số thứ tự, và các cột sau
         dấu tab. KHÔNG bỏ mọi chữ số đầu dòng — "3CE Velvet" là tên thật. */
      const dong = String(v.paste || '').split(/\r?\n/)
        .map(x => x.split('\t')[0].replace(/^\s*(?:[-•*+]|\d+[.)])\s+/, '').trim())
        .filter(Boolean);
      const moi = sp.moi.map(m => ({name: m.name, brand: m.brand || brand}))
        .concat(dong.map(n => ({name: n, brand})));
      if (!sp.ids.length && !moi.length){ toast('Chưa có sản phẩm nào trong đợt'); return false; }

      let brandMoi = false;
      if (brand && !bCu){ db.brands.push(stamp({name: brand, note:'', color:''})); brandMoi = true; }
      const ids = sp.ids.slice(), taoMoi = [];
      moi.forEach(m => {
        const cu = products().find(x => norm(x.name) === norm(m.name) && (!m.brand || x.brand === m.brand));
        if (cu){ ids.push(cu.id); return; }
        const pr = stamp({name: m.name, brand: m.brand, archived:false});
        db.products.push(pr); ids.push(pr.id); taoMoi.push(pr.name);
      });
      if (taoMoi.length) linkProducts();

      const rec = isNew ? stamp({who:{}, whoName:{}, dueOv:{}}) : db.launches.find(x => x.id === L.id);
      if (!rec) return;
      rec.name = String(v.name || '').trim();
      rec.date = v.date;
      rec.brand = brand;
      if (v.shopId !== undefined) rec.shopId = v.shopId;
      rec.newBrand = !!v.newBrand || brandMoi;
      rec.pids = [...new Set(ids)];
      rec.note = v.note || '';
      if (!isNew) rec.closed = !!v.closed;
      if (chu){
        rec.who = {}; rec.whoName = {};
        steps.forEach(st => {
          const w = whoRead(v, 'who_' + st.id);
          if (w.who || w.whoName){ rec.who[st.id] = w.who; rec.whoName[st.id] = w.whoName; }
        });
      }
      stamp(rec);
      if (isNew) db.launches.push(rec);
      ensure(); save();
      toast((isNew ? 'Đã tạo đợt · ' + rec.pids.length + ' sản phẩm' : 'Đã lưu') +
            (taoMoi.length ? ' · thêm mới ' + taoMoi.length + ' sản phẩm' : '') +
            (brandMoi ? ' · brand mới ' + brand : ''));
      if (isNew) setTimeout(() => go('launch', rec.id), 80);
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá đợt "' + launchName(L) + '"?\n\nSản phẩm vẫn giữ nguyên, chỉ mất bảng việc của đợt này.')) return false;
      const rec = db.launches.find(x => x.id === L.id);
      rec.deleted = true; stamp(rec); save(); toast('Đã xoá đợt'); go('launch');
    }
  });
}

/* Ghi / bỏ dấu một ô. Bỏ dấu dùng `off` chứ không dùng `deleted`: nhân viên
   không được xoá gì trên máy chủ, mà bỏ nhầm một dấu thì chính họ phải sửa
   lại được. */
function lmarkSet(L, pid, st, o){
  const id = lmarkId(L.id, pid, st.id);
  let m = db.lmarks.find(x => x.id === id);
  if (!m){ m = {id}; db.lmarks.push(m); }
  Object.assign(m, {launchId: L.id, pid, step: st.id, auto:false, pending:false, off:false,
    deleted:false, val:null, at: today(), whoName: myName(), note:''}, o || {});
  stamp(m);
  return m;
}
function launchKey(key){
  const [lid, pid, sid] = String(key).split('|');
  const L = launchOf(lid);
  const st = launchSteps(true).find(s => s.id === sid);
  if (!L || !st) return null;
  const p = pid === 'brand' ? null : productOf(pid);
  if (pid !== 'brand' && !p){ toast('Sản phẩm này đã bị xoá'); return null; }
  return {L, pid, st, p, c: launchCell(L, pid, st), key};
}
/* Hộp thoại chỉ để đọc, kèm vài nút */
function infoModal(title, body, btns){
  openModal(title, body, `<div class="btns end">${btns || ''}<div class="grow"></div>
    <button class="btn sm" data-act="closem">Đóng</button></div>`);
}
const lmarkLine = m => m ? 'Đánh dấu ngày ' + fmtDate(m.at) + (m.whoName ? ' · ' + esc(m.whoName) : '') +
  (m.auto ? ' · app tự ghi khi thấy bằng chứng' : '') + (m.note ? '<br>' + esc(m.note) : '') : '';

function launchCellOpen(key){
  const k = launchKey(key);
  if (!k) return;
  const {L, st, p, c} = k;
  const tieuDe = st.icon + ' ' + st.label + (p ? ' — ' + p.name : L.brand ? ' — ' + L.brand : '');

  switch (st.kind){
    case 'roas': {
      if (may('cost')){ if (c.s === 'done') go('costsp', p.id); else costSpForm(p.id); return; }
      const r = c.val;
      infoModal(tieuDe, `<div class="explain">${c.s === 'done'
        ? (r && r.lo ? '<b class="bad">Đang lỗ ở giá bán hiện tại.</b> Đừng chạy quảng cáo con này trước khi chủ xem lại giá.'
                     : 'ROAS hoà vốn: <b>' + xText(r && r.roas) + '</b>. Chạy quảng cáo thì đặt ROAS mục tiêu ' +
                       '<b>cao hơn</b> số này — thấp hơn là mỗi đơn từ quảng cáo đều lỗ.')
        : 'Bước này cần người có quyền <b>Tính chi phí</b> nhập giá vốn. Nhập xong ô này tự đóng.'}
        ${launchWho(L, st).whoName ? '<br>Phụ trách: <b>' + esc(launchWho(L, st).whoName) + '</b>' : ''}</div>`);
      return;
    }
    case 'up': return launchUpForm(k, tieuDe);
    case 'ads': return launchAdsOpen(k, tieuDe);
    case 'post': {
      const flow = may('posttt') ? 'tt' : may('postfb') ? 'fb' : '';
      if (c.s === 'done'){
        const bs = postsOfProduct(p.id);
        infoModal(tieuDe, `<div class="explain">${bs.length ? bs.length + ' bài đã gắn sản phẩm này' : 'Đã xong'}</div>` +
          (bs.length ? `<div class="list">${bs.slice(0, 8).map(b => `<div class="li"><div class="grow">
            <div class="li-t">${POST_FLOWS[b.flow].icon} ${esc(b.title || 'bài ngày ' + fmtDate(b.date))}</div>
            <div class="li-s">${esc(fmtDate(b.date))}${b.poster ? ' · ' + esc(b.poster) : ''}</div></div></div>`).join('')}</div>` : ''),
          flow ? `<button class="btn pri sm" data-act="lpost" data-id="${esc(p.id)}">+ Ghi thêm bài</button>` : '');
        return;
      }
      if (!flow){ toast('Cần quyền Bài TikTok hoặc Bài Facebook để ghi bài'); return; }
      postForm(null, flow, [p.id]);
      return;
    }
    case 'giugia': return launchGiuGiaForm(k, tieuDe);
  }

  /* Bước tự đánh dấu */
  if (c.s === 'done'){
    infoModal(tieuDe, `<div class="explain">✓ Đã xong. ${lmarkLine(c.m)}</div>`,
      `<button class="btn sm" data-act="lunmark" data-id="${esc(key)}">Bỏ đánh dấu</button>`);
    return;
  }
  const conLai = p ? launchProducts(L).filter(x => x.id !== p.id && launchCell(L, x.id, st).s === 'open') : [];
  formModal({
    title: tieuDe,
    values: {note:'', all:false},
    saveLabel: '✅ Đã xong',
    extra: `<div class="explain">${esc(st.hint || '')}${
      launchWho(L, st).whoName ? '<br>Phụ trách: <b>' + esc(launchWho(L, st).whoName) + '</b>' : ''}</div>`,
    fields: [
      {k:'note', l:'Ghi chú', t:'textarea', rows:2, ph:'để trống cũng được'},
      conLai.length ? {k:'all', l:'', t:'check',
        ph:'Đánh dấu luôn cho ' + conLai.length + ' sản phẩm còn lại trong đợt'} : null
    ],
    onSave(v){
      [p ? p.id : 'brand'].concat(v.all ? conLai.map(x => x.id) : [])
        .forEach(pid => lmarkSet(L, pid, st, {note: v.note || ''}));
      save();
      toast('Đã ghi ' + (v.all ? conLai.length + 1 + ' sản phẩm' : ''));
    }
  });
}

function launchUpForm(k, tieuDe){
  const {p, c} = k;
  formModal({
    title: tieuDe,
    values: {url: p.url, shopeeSku: p.shopeeSku},
    saveLabel: 'Lưu',
    extra: `<div class="explain">${c.s === 'done' ? '✓ Sản phẩm đã có trên Shopee. Sửa link hoặc mã ở đây nếu sai.<br>' : ''}
      Đăng xong thì dán <b>link sản phẩm</b> vào — app tự lấy mã sản phẩm từ link, và ô này tự đóng.
      Mã này cũng là thứ file Shopee Ads dùng để khớp, nên có nó thì bước chạy quảng cáo về sau
      cũng tự đóng.</div>`,
    fields: [
      {k:'url', l:'Link sản phẩm trên Shopee', t:'url', ph:'https://shopee.vn/…-i.123456.789012'},
      {k:'shopeeSku', l:'Mã sản phẩm trên Shopee', t:'text', ph:'để trống thì lấy từ link',
       hint:'là dãy số cuối trong link'}
    ],
    onSave(v){
      const url = String(v.url || '').trim();
      const ma = String(v.shopeeSku || '').trim() || shopeeItemId(url);
      if (!url && !ma){ toast('Dán link hoặc mã sản phẩm Shopee'); return false; }
      const trung = ma && products().find(x => x.id !== p.id && norm(x.shopeeSku) === norm(ma));
      if (trung){ toast('Mã ' + ma + ' đang gắn với "' + trung.name + '"'); return false; }
      const rec = db.products.find(x => x.id === p.id);
      rec.url = url; rec.shopeeSku = ma;
      stamp(rec); ensure(); save();
      toast('Đã lưu' + (ma ? ' · mã Shopee ' + ma : ''));
    }
  });
}

function launchAdsOpen(k, tieuDe){
  const {L, p, st, c, key} = k;
  const rSt = launchSteps(true).find(s => s.id === 'roas');
  const r = rSt ? launchCell(L, p.id, rSt).val : null;
  const roasDong = r ? (r.lo
      ? '<b class="bad">Sản phẩm đang lỗ ở giá bán hiện tại</b> — chạy quảng cáo là lỗ thêm. Báo chủ xem lại giá trước.'
      : 'ROAS hoà vốn: <b>' + xText(r.roas) + '</b> — đặt ROAS mục tiêu <b>cao hơn</b> số này.')
    : 'Chưa tính được ROAS hoà vốn (chưa có giá vốn) — hỏi chủ trước khi đặt ROAS mục tiêu.';
  const coMa = !!(p.shopeeSku || p.shopeeName);

  if (c.s === 'done'){
    const cs = may('ads') ? campsOfProduct(p) : [];
    infoModal(tieuDe, `<div class="explain">✓ File Shopee Ads đã có quảng cáo của sản phẩm này.
      ${cs.length ? '<br>Chiến dịch: ' + [...new Set(cs.map(x => x.name))].slice(0, 4).map(esc).join(' · ') : ''}
      <br>${roasDong}</div>`);
    return;
  }
  if (c.s === 'pending'){
    infoModal(tieuDe, `<div class="explain">⏳ Đã báo bật quảng cáo. ${lmarkLine(c.m)}<br>
      Ô này thành ✓ khi file Shopee Ads nạp vào có chiến dịch của sản phẩm.${coMa ? ''
        : '<br><b class="warn">Sản phẩm chưa có mã Shopee</b> nên file Ads chưa khớp được — làm bước Up (dán link) trước.'}
      <br>${roasDong}</div>`,
      `<button class="btn sm" data-act="lunmark" data-id="${esc(key)}">Bỏ đánh dấu</button>`);
    return;
  }
  formModal({
    title: tieuDe,
    values: {note:''},
    saveLabel: '✅ Đã bật quảng cáo',
    extra: `<div class="explain">${roasDong}<br>Bấm nút dưới đây sau khi đã bật. Ô chuyển sang
      <b>⏳ chờ số liệu</b>, và thành ✓ khi file Shopee Ads nạp vào có chiến dịch của sản phẩm này.${
      coMa ? '' : '<br><b class="warn">Sản phẩm chưa có mã Shopee</b> — làm bước Up (dán link) trước, không thì file Ads không khớp được.'}</div>`,
    fields: [
      {k:'note', l:'Đã đặt thế nào', t:'textarea', rows:2,
       ph:'tên chiến dịch · ROAS mục tiêu · ngân sách ngày'}
    ],
    onSave(v){
      lmarkSet(L, p.id, st, {pending:true, note: v.note || ''});
      save(); toast('Đã ghi · chờ file Shopee Ads');
    }
  });
}

function launchGiuGiaForm(k, tieuDe){
  const {L, st} = k;
  if (!L.brand){ toast('Đợt này chưa ghi thương hiệu — sửa đợt rồi chọn brand trước'); return; }
  const b = brandByName(L.brand);
  formModal({
    title: tieuDe,
    values: {ans: b ? b.giuGia : ''},
    extra: `<div class="explain">Hãng bắt giữ giá thì giá treo trên Shopee phải là
      <b>giá niêm yết + voucher shop</b>, để khách dùng voucher xong trả đúng giá hãng.
      Chọn <b>Có</b> là mọi sản phẩm của ${esc(L.brand)} bật 🔒 trong Tính chi phí —
      kể cả con thêm sau này.</div>`,
    fields: [
      {k:'ans', l:'Hãng ' + L.brand + ' có bắt bán đúng giá niêm yết không?', t:'select',
       opts: [['', '— chưa hỏi được —'], ['yes', '🔒 Có — không được bán thấp hơn giá hãng'],
              ['no', 'Không bắt']]}
    ],
    onSave(v){
      const rec = b ? db.brands.find(x => x.id === b.id) : null;
      if (rec){ rec.giuGia = v.ans; stamp(rec); }
      if (!v.ans){
        const m = lmarkOf(L.id, 'brand', st.id);
        if (m){ m.off = true; stamp(m); }
        save(); return;
      }
      lmarkSet(L, 'brand', st, {val: {yes: v.ans === 'yes'}});
      /* Bật luôn cho những con đã có giá vốn. Chỉ bật, không tắt: "không
         bắt" mà con nào đó bạn đã tự bật thì đó là chủ ý của bạn. */
      let n = 0;
      if (v.ans === 'yes' && may('cost'))
        products().filter(x => norm(x.brand) === norm(L.brand)).forEach(x => {
          const c = db.costs.find(y => y.productId === x.id && !y.deleted);
          if (c && !c.giuGia){ c.giuGia = true; stamp(c); n++; }
        });
      ensure(); save();
      toast(v.ans === 'yes' ? 'Đã ghi · ' + L.brand + ' giữ giá' +
              (n ? ' · bật 🔒 cho ' + n + ' sản phẩm — nhớ điền giá niêm yết' : '')
            : 'Đã ghi · ' + L.brand + ' không bắt giữ giá');
    }
  });
}

/* ---- các bước & phân công (chủ) ---- */
const LDAY_OPTS = [0,1,2,3,4,5,7,10,14,21,30].map(n => [String(n), n ? '+' + n + ' ngày sau khi về' : 'ngay ngày hàng về']);
function launchStepsForm(){
  const steps = launchSteps(true);
  const values = {};
  steps.forEach(st => {
    values['on_' + st.id] = !st.off; values['days_' + st.id] = String(st.days);
    values['who_' + st.id] = st.who; values['who_' + st.id + 'Name'] = st.whoName;
  });
  const dong = st => [
    {t:'sec', l: st.icon + ' ' + st.label + (st.scope === 'brand' ? ' · làm một lần cho brand mới' : '')},
    whoField('who_' + st.id, 'Ai làm'),
    {k:'days_' + st.id, l:'Hạn', t:'select', half:true,
     opts: LDAY_OPTS.some(o => o[0] === String(st.days)) ? LDAY_OPTS : LDAY_OPTS.concat([[String(st.days), '+' + st.days + ' ngày']])},
    {k:'on_' + st.id, l:'', t:'check', ph:'Dùng bước này' + (st.hint ? ' — ' + st.hint : '')}
  ];
  formModal({
    title: 'Các bước & phân công',
    values, wide: true,
    extra: `<div class="explain">Người được giao thấy việc của mình ở trang Hôm nay, và tên họ hiện trong
      tin Telegram. Đổi ở đây là áp cho mọi đợt — đợt nào cần giao khác thì sửa riêng trong đợt đó.
      Nhân viên cần quyền <b>Hàng mới về</b> (Cài đặt → Tài khoản) mới mở được trang này.</div>
      <div class="btns" style="margin-top:10px">${steps.filter(s => s.custom).map(s =>
        `<button class="btn sm" data-act="lstepedit" data-id="${esc(s.id)}">✏ ${esc(s.label)}</button>`).join('')}
        <button class="btn sm" data-act="lstepnew">+ Thêm bước</button></div>`,
    fields: steps.flatMap(dong),
    onSave(v){
      let n = 0;
      steps.forEach(st => {
        const w = whoRead(v, 'who_' + st.id);
        const moi = {days: +v['days_' + st.id] || 0, off: !v['on_' + st.id],
                     who: w.who, whoName: w.whoName, order: st.order};
        if (moi.days === st.days && moi.off === st.off && moi.who === st.who && moi.whoName === st.whoName) return;
        let rec = db.lsteps.find(x => x.id === st.id);
        if (!rec){ rec = {id: st.id, scope: st.scope}; db.lsteps.push(rec); }
        Object.assign(rec, moi, {deleted:false});
        stamp(rec); n++;
      });
      ensure(); save();
      toast(n ? 'Đã lưu ' + n + ' bước' : 'Không có gì thay đổi');
    }
  });
}
function launchStepCustomForm(id){
  const isNew = !id;
  const cu = id ? db.lsteps.find(x => x.id === id && !x.deleted) : null;
  if (id && !cu) return;
  const st = cu || {label:'', icon:'✅', scope:'sp', days:2, who:'', whoName:''};
  formModal({
    title: isNew ? 'Thêm bước' : 'Sửa bước',
    values: Object.assign({}, st, {days: String(st.days), who_x: st.who, who_xName: st.whoName}),
    fields: [
      {k:'label', l:'Tên bước', t:'text', req:true, ph:'vd Viết mô tả chuẩn SEO · Đăng ký Flash Sale'},
      {k:'icon', l:'Biểu tượng', t:'text', half:true, ph:'✅'},
      {k:'scope', l:'Làm cho', t:'select', half:true,
       opts: [['sp', 'từng sản phẩm'], ['brand', 'cả brand (chỉ đợt brand mới)']]},
      {k:'days', l:'Hạn', t:'select', half:true, opts: LDAY_OPTS},
      whoField('who_x', 'Ai làm')
    ],
    onSave(v){
      if (!String(v.label || '').trim()){ toast('Đặt tên cho bước'); return false; }
      const w = whoRead(v, 'who_x');
      const rec = cu || {id: 'c_' + uid(), order: 900 + db.lsteps.length};
      Object.assign(rec, {label: v.label.trim(), icon: (v.icon || '✅').trim().slice(0, 4),
        scope: v.scope, days: +v.days || 0, who: w.who, whoName: w.whoName, off:false});
      stamp(rec);
      if (!cu) db.lsteps.push(rec);
      ensure(); save(); closeAllModals();
      toast(isNew ? 'Đã thêm bước' : 'Đã lưu');
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá bước "' + st.label + '"? Dấu đã tick ở bước này cũng không hiện nữa.')) return false;
      cu.deleted = true; stamp(cu); save(); closeAllModals(); toast('Đã xoá bước');
    }
  });
}

const ACTIONS = {
  /* đẩy nốt bản sửa còn trên máy lên máy chủ rồi mới tải lại */
  'ban-tai': async (id, el) => {
    el.disabled = true; el.textContent = 'Đang tải…';
    /* mạng chậm thì cũng chỉ chờ 4 giây: bản sửa còn nằm trong máy, mở lại là đẩy tiếp */
    try { await Promise.race([Sync.run(true), new Promise(r => setTimeout(r, 4000))]); } catch(e){}
    location.reload();
  },
  'ban-an': () => { banAn = Date.now(); const b = document.getElementById('banmoi'); if (b) b.remove(); },
  nav:  id => go(id),
  navg: id => { menuDoi('dong', id); renderSide(); },
  /* bảng gian hàng ở Tổng quan → Tổng quan QC lọc sẵn gian hàng đó */
  dqshop: id => { ui.atShop = id; ui.atOpen = ''; go('adtong'); },
  /* 🩺 Tình trạng */
  ttgo: id => { const x = (ttv.ds || []).find(t => t.id === id); if (!x) return; if (x.go === 'rival') ui.rvTab = 'lich'; go(x.go); },
  ttan: id => {
    const x = (ttv.ds || []).find(t => t.id === id); if (!x) return;
    const o = ttAnDoc(), nay = Date.now();
    Object.keys(o).forEach(k => { if (!(o[k].den > nay)) delete o[k]; });
    o[id] = {muc:x.muc, den:nay + TT_AN_NGAY * 864e5};
    try { localStorage.setItem(TT_AN_KEY, JSON.stringify(o)); } catch(e){}
    render();
  },
  tthien: () => { try { localStorage.removeItem(TT_AN_KEY); } catch(e){} render(); },
  /* 📥 nhắc nạp số liệu tuần: hoãn cả nhóm / thôi nhắc từng sản phẩm / nhắc lại hết */
  naphoan: () => {
    const ds = spDueImport().filter(x => x.due <= today()); if (!ds.length) return;
    ds.forEach(x => { const p = productOf(x.product.id); p.spSnoozeUntil = addDays(today(), 7); stamp(p); });
    save(); render(); toast('Sẽ nhắc lại ngày ' + fmtDate(addDays(today(), 7)));
  },
  napthoi: () => napThoiModal(),
  naplai: () => {
    const ds = products().filter(p => !p.archived && spDaThoi(p)); if (!ds.length) return;
    ds.forEach(p => { p.spThoiNhac = ''; stamp(p); });
    save(); render(); toast('Đã bật lại nhắc cho ' + ds.length + ' sản phẩm');
  },
  menusua: () => menuModal(),
  /* ---- Theo dõi đối thủ ---- */
  rvkw:     id => { ui.rvKw = id; ui.rvDate = ''; ui.rvAll = false; render(); },
  rvdate:   id => { ui.rvDate = id; render(); },
  rvall:    () => { ui.rvAll = !ui.rvAll; render(); },
  rvnew:    () => isOwner() && rvKwForm(null),
  rvedit:   id => isOwner() && rvKwForm(id),
  rvprod:   id => rvProdOpen(id),
  rvreload: () => { rv.asked = false; rv.scans = {}; rv.vols = {}; rv.sp = {}; rv.desc = {}; rv.state = null; rv.shops = null; rv.shLuc = 0; render(); },
  /* ---- Bảng xây dựng sản phẩm ---- */
  bnew:     () => buildForm(null),
  bopen:    id => { ui.bTab = 'all'; ui.bLog = ''; go('build', id); },
  bedit:    id => buildForm(buildOf(id)),
  btab:     id => { ui.bTab = id; render(); },
  blog:     id => { ui.bLog = id; render(); },
  bshowall: () => { ui.bShowAll = true; render(); },
  btask:    id => btaskModal(id),
  btasknew: id => { const [bid, sec] = id.split('|'); btaskForm(bid, sec, null); },
  bprice:   id => bPriceEdit(id),
  bpol:     id => bPolEdit(id),
  bimg:     id => bImgModal(id),
  bimgpick: () => { const f = document.getElementById('bdFile'); if (f) f.click(); },
  bcmt:     id => bComment(id),
  bref:     id => { const [bid, rid] = id.split('|'); bRefModal(bid, rid); },
  bpin:     () => bPinPick(),
  bpinto:   id => bPinTo(id),
  bpinadd:  id => may('rival') ? bPinMany(id) : bPinAdd(id),
  bimgref:  id => { ui.bImgRef = id; render(); },
  ntick:    (id, el) => noteTick(id, el),
  blad:     k => { ui.bLad = k === 'shop' ? 'shop' : ''; try { localStorage.setItem('kolhub.bLad', ui.bLad); } catch(e){} render(); },
  bladhet:  () => { ui.bLadHet = !ui.bLadHet; render(); },
  bthukhop: id => bThuKhop(id),
  bthuapply: id => bThuApply(id),
  bthureset: id => { delete ui.bThu[id]; render(); },
  bshop:    id => { const [bid, sid] = id.split('|'); ui.bShop[bid] = sid; render(); },
  bgocost:  sid => { closeAllModals(); ui.costTab = 'sp'; ui.costShop = sid; ui.costBrand = null; ui.costFee = true; go('cost'); },
  bvshop:   (id, el) => bVShopSet(id, el.value),
  brs:      (id, el) => bRoasSet(id, el.value),
  brsx:     (id, el) => bRoasSet(id, 'tay', parseX(el.value)),
  bunpin:   id => { const [bid, rid] = id.split('|'); bUnpin(bid, rid); },
  btst:     (id, el) => { const [tid, st] = id.split('|'); btaskSet(tid, st); },
  bist:     id => { const [iid, st] = id.split('|'); bImgSet(iid, st); },
  /* ---- thẻ Gian hàng đối thủ ---- */
  rvtab:    id => { ui.rvTab = id === 'shop' || id === 'lich' ? id : 'kw'; render(); },
  /* ⏰ Lịch quét: chép sẵn yêu cầu quét (nút chỉ chủ thấy) */
  rvchep:   async () => {
    const t = rvLichCau();
    try { await navigator.clipboard.writeText(t); toast('Đã chép yêu cầu quét'); }
    catch(e){ openModal('Câu nhờ quét', `<textarea class="inp" style="width:100%;min-height:140px">${esc(t)}</textarea>`, '', false); }
  },
  /* bấm một dòng từ khoá ở Lịch quét → mở thẻ Theo từ khoá ở đúng từ khoá đó */
  rvlichkw: id => { ui.rvTab = 'kw'; ui.rvKw = id; ui.rvDate = ''; ui.rvAll = false; render(); },
  rvshop:   id => { ui.rvShop = ui.rvShop === id ? '' : id; render(); },
  rvshdate: id => { ui.rvShDate = id; render(); },
  rvshall:  () => { ui.rvShAll = !ui.rvShAll; render(); },
  /* tần suất quét sâu của một gian hàng */
  rvshtan:  async (id, el) => {
    if (!isOwner()) return;
    try { await Server.rivalShopSave(id, +el.value); }
    catch(e){ toast('Không lưu được: ' + (e.message || e)); return render(); }
    await loadRivalShops(); toast(+el.value ? 'Đã lưu — ' + RV_SH_SAU_TAN[+el.value].toLowerCase() : 'Đã tắt quét sâu cho gian hàng này');
  },
  rvshopdel: async id => {
    if (!isOwner()) return;
    const sh = rvShops().find(x => x.id === id);
    if (!sh || !confirm('Bỏ gian hàng "' + sh.name + '" cùng ' + sh.scans.length + ' lần quét đã lưu khỏi Hub? Không lấy lại được.\n\n' +
                        'Nếu gian hàng này còn trong danh sách Theo dõi đối thủ trên Metric thì lần quét sau nó sẽ về lại — muốn bỏ hẳn thì xoá cả ở Metric.')) return;
    try { await Server.rivalShopDel(id); }
    catch(e){ return toast('Không bỏ được: ' + (e.message || e)); }
    ui.rvShop = ''; await loadRivalShops(); toast('Đã bỏ gian hàng');
  },
  rvmode:   id => { ui.rvMode = id === 'img' ? 'img' : 'tbl'; render(); },
  /* đổi ảnh lớn trong hộp chi tiết đối thủ */
  dzip:     (id, el) => anhZip(id, el),
  brefdesc: id => bRefFill(id, true),
  rvimg:    (id, el) => {
    const big = document.getElementById('rvBig');
    if (!big) return;
    big.src = rvImg(id, 'md'); big.parentNode.href = rvImg(id);
    el.parentNode.querySelectorAll('.on').forEach(x => x.classList.remove('on')); el.classList.add('on');
  },
  rvcopy:   () => { const v = rvView(); if (v.cur) copyText(rvReportText(v.kw, v.cur, v.cmp, v.vol)); },
  /* thêm một từ khoá liên quan vào danh sách theo dõi — mở biểu mẫu điền sẵn */
  rvnewfrom: id => isOwner() && rvKwForm(null, id),
  rvmine:   async (id, el) => {
    if (!isOwner()) return;
    try { await Server.rivalMine(id, el.dataset.name || '', !!el.dataset.on); }
    catch(e){ return toast('Không lưu được: ' + (e.message || e)); }
    closeAllModals();
    try { rv.state = await Server.rivalState(); } catch(e){}
    toast(el.dataset.on ? 'Đã đánh dấu là shop của mình' : 'Đã bỏ đánh dấu');
    render();
  },
  rvscandel: async () => {
    if (!isOwner()) return;
    const v = rvView();
    if (!v.cur || !confirm('Xoá lần quét ngày ' + fmtDate(v.cur.date) + ' của "' + v.kw.kw + '"?')) return;
    try { await Server.rivalScanDel(v.kw.id, v.cur.date, v.cur.src); }
    catch(e){ return toast('Không xoá được: ' + (e.message || e)); }
    ui.rvDate = ''; delete rv.scans[v.kw.id];
    await loadRival(); toast('Đã xoá lần quét');
  },
  /* Cảnh báo "chưa nạp file ngày/tháng" mở thẳng đúng tab của Báo cáo Ads,
     không rơi vào Radar (tab mặc định) rồi phải tự tìm. */
  adgo: id => { ui.adTab = id; go('adreport'); },
  kol:  id => go('kol', id),
  product: id => go('product', id),
  booking: id => { const b = bookingOf(id); if (b) bookingForm(b); },
  clip:    id => { const c = clipOf(id); if (c) clipForm(c); },
  stage:   id => { go('pipeline'); },
  movestage: id => stagePicker(id),
  setstage:  id => { const [bid, st] = id.split('|'); closeModal(); setStage(bid, st); },

  /* tính chi phí */
  costsp:      id => go('costsp', id),
  newcostsp:   () => costSpForm(null),
  editcostsp:  id => costSpForm(id),
  costshop:    id => { ui.costShop = id; ui.costBrand = null; render(); },
  costfee:     () => { ui.costFee = !ui.costFee; render(); },
  costfeecopy: id => costFeeCopy(id),
  costbrand:   id => { ui.costBrand = id; render(); window.scrollTo(0,0); },
  costbrandback: () => { ui.costBrand = null; render(); },
  costtoggle:  id => { ui.costOpen[id] = !ui.costOpen[id]; render(); },
  siedit:      id => { const [pid, sid] = String(id).split('|'); siForm(pid, sid || ''); },
  sibrand:     id => siBrandForm(id),
  sicopy:      id => siCopy(id),
  costlognew:  id => { const [pid, sid] = String(id).split('|'); costLogForm(pid, sid || ''); },
  costlogedit: id => { const l = costlogs().find(x => x.id === id);
                       if (l) costLogForm(l.productId, l.sid, l.id); },
  costlogbase: id => costLogBase(id || ''),
  costsel:     id => { ui.costSel = id; render(); },
  costtab:     id => { if (id === 'si'){ go('giasi'); return; } ui.costTab = id; ui.costBrand = null; render(); },
  sitab:       id => { ui.siTab = id === 'nv' ? 'nv' : ''; render(); },
  /* khối thương hiệu ở trang Giá sỉ: mở / thu gọn, mở hết, nhảy tới một hãng */
  sigrp:       id => { siMoRa(id); const k = siKhoa(id); if (ui.siMo[k]) delete ui.siMo[k]; else ui.siMo[k] = 1; siMoGhi(); render(); },
  simo:        id => { siMoRa(''); const nv = !may('cost') || ui.siTab === 'nv';
                       const bs = [...new Set((nv ? giasiUnits() : siUnits()).map(u => u.brand || ''))];
                       if (id === 'all') bs.forEach(b => { ui.siMo[siKhoa(b)] = 1; }); else ui.siMo = {};
                       siMoGhi(); render(); },
  sijump:      id => { siMoRa(id); ui.siMo[siKhoa(id)] = 1; siMoGhi(); render();
                       const el = [...document.querySelectorAll('.si-grp')].find(x => x.dataset.b === id);
                       if (el) el.scrollIntoView({behavior: 'smooth', block: 'start'}); },
  siloc:       id => { ui.siLoc = ['chua', 'du', 'xem'].includes(id) ? id : ''; render(); },
  siqclear:    () => { ui.siQ = ''; render(); },
  /* Xoá ô tìm. Trả luôn về màn thẻ thương hiệu: đang xem một bảng kết quả mà
     xoá ô tìm thì thứ hợp lý để thấy tiếp theo là màn ngoài, không phải
     thương hiệu nào đó mở dở từ trước lúc gõ. */
  costqclear:  () => { ui.costQ = ''; ui.costBrand = null; render(); window.scrollTo(0,0); },
  costtabgo:   id => { ui.costTab = id; go('cost'); },
  /* data-id là "pid" hoặc "pid|sid" — sid là size sẽ gắn combo mới vào. */
  newcombo:    id => { const [a, b] = id.split('|'); comboForm(a, '', b || ''); },
  editcombo:   id => { const [a, b] = id.split('|'); comboForm(a, b); },
  newsize:     id => sizeForm(id, ''),
  editsize:    id => { const [a, b] = id.split('|'); sizeForm(a, b); },

  /* dự án so giá */
  pj:          id => go('pj', id),
  newpj:       () => pjForm(null),
  editpj:      id => pjForm(id),
  pjadd:       id => pjAddForm(id),
  pjdrop:      id => pjDrop(id),

  /* ★ Key SKU */
  costhero:    id => toggleHero(id),
  editrival:   id => { const [a, b] = id.split('|'); rivalForm(a, b); },

  /* dự án đánh từ khoá */
  kwgo:    id => go('kw', id),
  newkw:   () => kwForm(null),
  editkw:  id => kwForm(keywordOf(id)),
  kwdead:  () => { ui.kwShowDead = !ui.kwShowDead; render(); },
  kwtop:   id => { const [a, b] = id.split('|'); kwTopForm(a, +b); },
  kwmine:  id => { const [a, b] = id.split('|'); kwMineForm(a, b); },
  kwrank:  id => { const [a, b] = id.split('|'); kwRankForm(a, b); },
  kwturn:  id => { const [a, b] = id.split('|'); kwSetTurn(a, b); },

  newkol:     id => kolForm(null),
  editkol:    id => kolForm(kolOf(id)),
  delkol:     id => delKol(id),
  newbooking: id => bookingForm(null, id),
  newclip:    id => clipForm(null),
  /* Mở thẳng biểu mẫu khi biết luồng (nút ở trong trang luồng đó), hoặc khi
     người này chỉ được vào một luồng — hỏi "luồng nào" trong lúc chỉ có một
     lựa chọn là bắt bấm thừa một nhịp. */
  newpost:    id => {
    const fs = myFlows();
    const f = POST_FLOWS[id] && fs.includes(id) ? id : (fs.length === 1 ? fs[0] : '');
    if (f) postForm(null, f); else askPostFlow();
  },
  newpostflow:id => { closeModal(); postForm(null, id); },
  editpost:   id => { const p = postOf(id); if (p) postForm(p); },
  postmonthonly: () => { ui.postMonthOnly = !ui.postMonthOnly; render(); },
  addclipfor: id => { closeModal(); clipForm(null, id); },
  newproduct: () => productForm(null),
  editproduct:id => productForm(productOf(id)),
  delproduct: id => delProduct(id),
  pastead:    id => pasteAdsModal(id),
  search:     () => searchModal(),

  /* vòng lặp tối ưu quảng cáo */
  newperiod:  id => periodForm(null, {product:id}),
  editperiod: id => periodForm(db.adperiods.find(x => x.id === id)),
  newaction:  id => actionForm(null, id),
  editaction: id => actionForm(actionOf(id)),
  review:     id => { const a = actionOf(id); if (a) periodForm(null, {action:id}); },
  skipaction: id => {
    const a = db.actions.find(x => x.id === id);
    if (!a || !confirm('Bỏ qua lần đánh giá này? Hành động vẫn nằm trong nhật ký.')) return;
    a.done = true; stamp(a); save(); render(); toast('Đã bỏ qua');
  },

  /* cải thiện sản phẩm */
  sp:          id => go('sp', id),
  spstatus:   (id, el) => {
    const p = db.products.find(x => x.id === id && !x.deleted);
    if (!p) return;
    /* bấm lại đúng trạng thái đang chọn = bỏ chọn */
    const v = el.dataset.s || '';
    p.spStatus = (p.spStatus === v) ? '' : v;
    stamp(p); save(); render();
    toast(p.spStatus ? SP_STATUS[p.spStatus].label : 'Đã bỏ trạng thái');
  },
  spgo:        id => go('sp', id),
  spimport:    id => spImportModal(id),
  adimport:    () => adImportModal(),
  roastarget:  id => roasTargetForm(id),
  admonth:     id => { ui.adYm = id; ui.adIssue = ''; ui.adOnlyBad = false; render(); },
  adissue:     id => { ui.adIssue = id || ''; ui.adOnlyBad = false; render(); },
  adonlybad:  (id) => { ui.adOnlyBad = id ? id === 'on' : !ui.adOnlyBad; ui.adIssue = ''; render(); },
  botreload:   () => { ensureBot(true); toast('Đang tải lại…'); },
  fsreload:    () => { ensureFs(true); toast('Đang tải lại…'); },
  fstab:       id => { fsv.tab = ['sap','dang','xong'].includes(id) ? id : 'sap'; fsv.mo = ''; render(); },
  fsmo:        id => { fsv.mo = fsv.mo === id ? '' : id; render(); },
  /* ---- 📈 Tổng quan QC ---- */
  atreload: () => { ensureAdTong(true); toast('Đang tải lại…'); },
  atshop:   id => { ui.atShop = id || ''; ui.atOpen = ''; render(); },
  atky:     id => { ui.atKy = +id || 30; render(); },
  /* ---- 📈 Biểu đồ chỉ số (Tổng quan QC) ---- */
  mctog: id => { const c = mcCfg(); if (!MC.some(m => m.k === id)) return;
    c.sel = c.sel.includes(id) ? c.sel.filter(k => k !== id) : MC.filter(m => c.sel.includes(m.k) || m.k === id).map(m => m.k);
    mcGhi(); render(); },
  mcset: id => { const [k, v] = String(id).split(':'), c = mcCfg();
    if (k === 'gran') c.gran = v === 'tuan' ? 'tuan' : 'ngay';
    else if (k === 'ky') c.ky = MC_KY.includes(+v) ? +v : 30;
    else if (k === 'cach') c.cach = v === 'gop' ? 'gop' : 'tach';
    else if (k === 'bang') c.bang = v === '1';
    else if (k === 'sel') c.sel = v === 'bo' ? [] : MC_MAC_DINH.sel.slice();
    mcGhi(); render(); },
  mccamp: (id, el) => { mcCfg().camp = el.value || ''; mcGhi(); render(); },
  atloc:    id => { ui.atLoc = id || ''; render(); },
  atskip:   () => { ui.atSkip = !(ui.atSkip !== false); render(); },
  atall:    () => { ui.atAll = !ui.atAll; render(); },
  atsort:   id => { ui.atSort = id || 'chi'; render(); },
  atopen:   id => atMoChiTiet(id),
  /* chọn nhanh ngày sửa / việc đã sửa — đổi thẳng trong ô, không vẽ lại */
  atmocngay: (id, el) => {
    const f = el.closest('.at-moc-f'); if (!f) return;
    f.querySelector('[name="date"]').value = id;
    f.querySelectorAll('[data-act="atmocngay"]').forEach(b => b.classList.toggle('pri', b === el));
  },
  atmocgoi: (id, el) => { el.classList.toggle('pri'); },
  atmocadd: async (id, el) => {
    const f = el.closest('.at-moc-f'); if (!f) return;
    const date = f.querySelector('[name="date"]').value;
    const chon = [...f.querySelectorAll('.at-goi.pri')].map(b => b.dataset.id);
    const them = f.querySelector('[name="note"]').value.trim();
    const note = (chon.join(', ') + (chon.length && them ? ' — ' : '') + them).slice(0, 160);
    if (!date) return toast('Chọn ngày đã sửa sản phẩm');
    if (!note) return toast('Chọn hoặc ghi ngắn đã sửa gì — vd. Đổi ảnh bìa');
    el.disabled = true;
    try { const r = await Server.adMoc({key:id, date, note}); if (atv.data) atv.data.moc = r.moc; atVeLaiChiTiet(id); render(); toast('Đã ghi mốc ' + fmtDate(date)); }
    catch(e){ el.disabled = false; toast(e.message || 'Không lưu được'); }
  },
  atmocxoa: async (id, el) => {
    if (!confirm('Xoá mốc cải tiến này?')) return;
    const k = el.dataset.k;
    try { const r = await Server.adMoc({key:k, del:id}); if (atv.data) atv.data.moc = r.moc; atVeLaiChiTiet(k); render(); }
    catch(e){ toast(e.message || 'Không xoá được'); }
  },
  botshop:     id => { botv.shop = id; ui.botAdN = 0; render(); },
  /* 1.9 Tất cả quảng cáo: lọc / sắp xếp / xem thêm / giao hoặc bỏ khỏi bot */
  botadf:      id => { ui.botAdF = id; ui.botAdN = 0; render(); },
  botadsort:   (id, el) => { ui.botAdSort = el.value; render(); },
  botadmore:   () => { ui.botAdN = Math.max(40, +ui.botAdN || 40) + 60; render(); },
  botad:       id => { if (!botv.data) return;
    const m = openModal('Quảng cáo', botAdHtml(id), '', true); m.dataset.ba = id; m.querySelector('.mbox').classList.add('at-mbox'); },
  /* 🔬 mở thẳng tab Khám chuyên sâu (nút trong hộp chi tiết bot của sản phẩm) */
  botkham:     id => { ui.bkTab = 'kham'; ACTIONS.botad(id); },
  botadtab:    id => { ui.bkTab = id === 'kham' ? 'kham' : 'xu';
    $$('#modals .modal').forEach(m => { if (m.dataset.ba) botVeLaiAd(m.dataset.ba); }); },
  bksale:      id => { ui.bkSale = bkSkip(); botVeLaiAd(id); },
  bkreload:    id => { bkv[id] = null; botVeLaiAd(id); },
  /* 1.10 bật/tắt Đẩy Nhanh — bot làm ở lượt tới */
  botdn:       async (id, el) => {
    const d = botv.data; if (!d) return;
    const on = el && el.dataset.on === '1';
    const a = (d.ads || []).find(x => x.shop + '|' + x.cid === id) || {};
    const ten = a.title || 'chiến dịch ' + id.split('|').pop();
    const msg = on
      ? `BẬT Đẩy Nhanh cho:\n«${ten}»\n\nShopee sẽ tự thử mục tiêu thấp hơn ~30% để tìm thêm đơn — chi thường tăng, ROAS có thể giảm trong thời gian thử.` +
        (a.quan ? `\nBot đang quản con này: bot tự chia mức Giữ cho 0,7 khi Đẩy Nhanh bật.` : '') + `\n\nBot làm trong lượt tới (≤ 5 phút). Đồng ý?`
      : `TẮT Đẩy Nhanh cho:\n«${ten}»\n\nShopee thôi tự hạ mục tiêu.` + (a.quan ? ` Bot sẽ tính lại mức Giữ = chuẩn × 1,1 (không chia 0,7).` : '') + `\n\nBot làm trong lượt tới (≤ 5 phút). Đồng ý?`;
    if (!await hoiOk(on ? 'Bật Đẩy Nhanh' : 'Tắt Đẩy Nhanh', msg.replace(/\n\nĐồng ý\?$/, ''), on ? 'Bật Đẩy Nhanh' : 'Tắt Đẩy Nhanh')) return;
    try { const r = await Server.botDn(id, on); d.cfg = r.cfg;
          toast((on ? 'Đã gửi lệnh bật' : 'Đã gửi lệnh tắt') + ' Đẩy Nhanh — bot làm trong 5 phút'); render(); }
    catch(e){ toast(e.message || 'Không lưu được'); }
  },
  botpick:     async (id, el) => {
    const d = botv.data; if (!d) return;
    const on = el && el.dataset.on === '1';
    const a = (d.ads || []).find(x => x.shop + '|' + x.cid === id) || {};
    const c = d.camps.find(x => x.shop + '|' + x.cid === id);
    const ten = a.title || (c && c.title) || 'chiến dịch ' + id.split('|').pop();
    const kDN = a.dn ? 0.7 : 1, std = a.r30;
    const msg = on
      ? `Giao cho bot quản:\n«${ten}»\n\nTừ lượt tới (trong 5 phút) bot đổi ROAS mục tiêu theo giờ trên Shopee:\n` +
        (std ? `• Giữ = chuẩn 30N ${botR(std)} × 1,1${a.dn ? ' ÷ 0,7 (Đẩy Nhanh)' : ''} ≈ ${botR(std * 1.1 / kDN)}\n• Đẩy −15%, Siết +15% theo lịch giờ\n• Không bao giờ dưới sàn ≈ ${botR(std * 0.7 / kDN)}\n`
             : `• Chưa có ROAS 30 ngày — bot chưa chỉnh cho tới khi có số\n`) +
        `• Có thể tự nới ngân sách ngày khi ROAS tốt (sang ngày trả về gốc)\n` +
        (std && std < 6 ? `\n⚠️ ROAS 30N chỉ ${botR(std)} (dưới 6): bot sẽ CHỈ BÁO, chưa sửa thật — vì hạ mục tiêu cho con ROAS thấp là chi thêm cho con đang lỗ. Muốn chạy thật: điền ROAS biên rồi tick Chạy thật trong ⚙ Cài đặt từng sản phẩm.\n`
          : std && a.cur && std * 1.1 / kDN < a.cur * 0.75 ? `\n⚠️ Mức Giữ ≈ ${botR(std * 1.1 / kDN)} thấp hơn nhiều so với mục tiêu đang đặt ${botR(a.cur)} — Shopee sẽ chi mạnh hơn hẳn. Nên điền ROAS biên trước (⚙ Cài đặt từng sản phẩm).\n` : '') +
        (a.dn ? `\nℹ️ Quảng cáo đang bật Đẩy Nhanh — nên tắt trên Shopee như các SP bot đang quản.\n` : '') + `\nĐồng ý?`
      : `Bỏ khỏi bot:\n«${ten}»\n\nLượt tới bot trả ROAS mục tiêu về mức Giữ${c && c.base ? ' (' + botR(c.base) + ')' : ''}, ngân sách về gốc nếu hôm nay đã nới, rồi thôi chỉnh.\n\nĐồng ý?`;
    if (!await hoiOk(on ? 'Giao cho bot' : 'Bỏ khỏi bot', msg.replace(/\n\nĐồng ý\?$/, ''), on ? 'Giao bot' : 'Bỏ khỏi bot', !on)) return;
    if (el && el.disabled !== undefined) el.disabled = true;
    try { const r = await Server.botPick(id, on, ten); d.cfg = r.cfg;
          toast(on ? 'Đã giao cho bot — bot nhận trong vòng 5 phút' : 'Đã bỏ khỏi bot — lượt tới bot trả về mức Giữ'); render(); }
    catch(e){ toast(e.message || 'Không lưu được'); if (el) el.disabled = false; }
  },
  botlogopen:  id => { ui.botLogOpen = Object.assign({}, ui.botLogOpen); ui.botLogOpen[id] = !ui.botLogOpen[id]; render(); },
  botguide:    id => botGuideOpen(id),
  botcamp:     id => { if (!botv.data) return;
    const m = openModal('Chi tiết sản phẩm', botCampHtml(id), '', true); m.dataset.bc = id; m.querySelector('.mbox').classList.add('at-mbox'); },
  /* Dừng / chạy lại: data-id rỗng = cả bot, "shop|cid" = một chiến dịch; data-on 1 = dừng */
  /* Bảng cài đặt từng sản phẩm: ROAS biên + cho bot chỉnh thật. ✎ ở ô sàn cũng mở bảng này. */
  botsan:      () => botSetupOpen(),
  botsetup:    () => botSetupOpen(),
  botsetupsave: async () => {
    const box = $$('#modals .modal').pop();
    if (!box) return;
    const items = [...box.querySelectorAll('tr[data-k]')].map(tr => ({key: tr.dataset.k,
      san: tr.querySelector('input[name="san"]').value.trim(), live: tr.querySelector('input[name="live"]').checked,
      hs: tr.querySelector('input[name="hs"]').value.trim(), ct: tr.querySelector('input[name="ct"]').value.trim(),
      dy: tr.querySelector('input[name="dy"]').value.trim().replace('%', '')}));
    const so = x => +String(x).replace(',', '.');
    if (items.find(it => it.san && !(so(it.san) >= 1 && so(it.san) <= 50))){ toast('ROAS biên phải là số từ 1 đến 50'); return; }
    if (items.find(it => it.hs && !(so(it.hs) >= 0.5 && so(it.hs) <= 5))){ toast('Hệ số Giữ phải là số từ 0,5 đến 5'); return; }
    if (items.find(it => it.ct && !(so(it.ct) >= 1 && so(it.ct) <= 100))){ toast('ROAS chuẩn tự đặt phải là số từ 1 đến 100'); return; }
    if (items.find(it => it.dy !== '' && !(so(it.dy) >= 0 && so(it.dy) <= 30))){ toast('Mức Đẩy phải là số % từ 0 đến 30'); return; }
    try { const r = await Server.botSetup(items); botv.data.cfg = r.cfg; closeModal(); render();
          toast('Đã lưu — bot dùng cài đặt mới từ lượt tới (trong 5 phút)'); }
    catch(e){ toast(e.message || 'Không lưu được'); }
  },
  /* Cài đặt riêng trong chi tiết SP: chuẩn tự đặt / hệ số Giữ / ROAS biên — cùng API với bảng cài đặt, giữ nguyên Chạy thật */
  botcaisave:  async id => {
    const box = [...document.querySelectorAll('#modals .bt-cai')].find(x => x.dataset.k === id);
    if (!box) return;
    const g = n => box.querySelector('input[name="' + n + '"]').value.trim(), so = x => +String(x).replace(',', '.');
    const it = {key:id, ct:g('ct'), hs:g('hs'), san:g('san'), dy:g('dy').replace('%', '')};
    if (it.dy !== '' && !(so(it.dy) >= 0 && so(it.dy) <= 30)){ toast('Mức Đẩy phải là số % từ 0 đến 30'); return; }
    if (it.ct && !(so(it.ct) >= 1 && so(it.ct) <= 100)){ toast('ROAS chuẩn tự đặt phải là số từ 1 đến 100'); return; }
    if (it.hs && !(so(it.hs) >= 0.5 && so(it.hs) <= 5)){ toast('Hệ số Giữ phải là số từ 0,5 đến 5'); return; }
    if (it.san && !(so(it.san) >= 1 && so(it.san) <= 50)){ toast('ROAS biên phải là số từ 1 đến 50'); return; }
    try { const r = await Server.botSetup([it]); botv.data.cfg = r.cfg; botVeLaiCamp(); render();
          toast('Đã lưu — bot dùng cài đặt mới từ lượt tới (trong 5 phút)'); }
    catch(e){ toast(e.message || 'Không lưu được'); }
  },
  /* nút "Điền X vào ô hệ số" trong đánh giá hệ số Giữ: chỉ điền, chủ bấm Lưu mới lưu */
  botdungnen:  (id, el) => {
    const box = [...document.querySelectorAll('#modals .bt-cai')].find(x => x.dataset.k === id);
    const inp = box && box.querySelector('input[name="hs"]');
    if (!inp || !el) return;
    inp.value = String(el.dataset.v).replace('.', ','); inp.focus(); toast('Đã điền — bấm Lưu để áp dụng');
  },
  botpause:    async (id, el) => {
    const on = el && el.dataset.on === '1';
    if (on && !await hoiOk('Tạm dừng bot', id ? 'Tạm dừng bot ở chiến dịch này? Bot sẽ không chỉnh ROAS của nó nữa cho tới khi bạn chạy lại.'
                          : 'Tạm dừng TOÀN BỘ bot? Bot sẽ giữ nguyên ROAS mục tiêu đang đặt, không chỉnh gì thêm.', 'Tạm dừng', true)) return;
    try { const r = await Server.botPause(on, id); if (botv.data) botv.data.cfg = r.cfg;
          toast(on ? 'Đã tạm dừng — bot nhận lệnh trong vòng 5 phút' : 'Đã cho chạy lại'); render(); botVeLaiCamp(); }
    catch(e){ toast(e.message || 'Không lưu được'); }
  },
  adtab:       id => { ui.adTab = ['radar','month','gio','day','now','bot'].includes(id) ? id : 'radar'; ui.adQ = '';
                       ui.adIssue = ''; ui.adOnlyBad = false; ui.adSoSanh = ''; render(); },
  adgioym:     id => { ui.adGioYm = id; ui.adGioSp = ''; render(); },
  giosp:       id => { ui.adGioSp = (ui.adGioSp === id) ? '' : (id || ''); render(); window.scrollTo(0,0); },
  /* Mỗi ngày là một bộ bản ghi mang id riêng, nên phạm vi đang chọn không
     mang sang ngày khác được — giữ lại thì ô chọn trỏ vào một id không còn
     tồn tại và bảng lặng lẽ quay về "toàn gian hàng". */
  addate:      id => { ui.adDate = id; ui.adSoSanh = ''; render(); },
  /* Đổi mốc so sánh của báo cáo ngày. Bấm vào một tháng là BẬT/TẮT tháng đó,
     không phải "chỉ tháng đó" — chọn nhiều tháng là chuyện thường, mà bắt
     giữ phím trên điện thoại thì không giữ được. Tắt hết thì quay về mặc
     định thay vì để lại một báo cáo không có mốc nào. */
  adnen:       id => {
    if (id === 'gan') ui.adNen = null;
    else if (id === 'moi') ui.adNen = 'moi';
    else {
      const cu = Array.isArray(ui.adNen) ? ui.adNen : [];
      ui.adNen = cu.includes(id) ? cu.filter(m => m !== id) : cu.concat([id]);
      if (!ui.adNen.length) ui.adNen = null;
    }
    render();
  },
  adtg:        id => sendDayReport(id),
  adshop:      id => { ui.adShop = id || ''; ui.adYm = ''; ui.adIssue = '';
                       ui.adOnlyBad = false; ui.adSoSanh = ''; render(); },
  adcamp:      id => go('adcamp', id),
  adgon:       () => { ui.adGon = !ui.adGon; render(); window.scrollTo(0, 0); },
  adfix:       id => adFixForm(id, ''),
  adfixedit:   id => adFixForm('', id),
  adfixjudge:  id => adFixJudge(id),
  newspweek:   id => spWeekForm(null, id),
  editspweek:  id => spWeekForm(db.spweeks.find(x => x.id === id)),
  newimpact:  (id, el) => impactForm(null, id, el.dataset.m || ''),
  editimpact:  id => impactForm(impactOf(id)),
  judgeimpact: id => judgeImpactModal(id),
  skipimpact:  id => {
    const im = db.impacts.find(x => x.id === id);
    if (!im || !confirm('Bỏ qua lần đo này? Hành động vẫn nằm trong nhật ký.')) return;
    im.done = true; stamp(im); save(); render(); toast('Đã bỏ qua');
  },

  /* sản phẩm mới */
  newidea:  () => ideaForm(null),

  /* nhận số liệu quảng cáo tự động */
  ingreload: () => loadIng(),
  ingok:  id => ingAct(id, 'ok', 'Đã cho phép — từ lần gửi tới số sẽ tự vào'),
  ingoff: id => { if (confirm('Thu hồi? Thiết bị này sẽ không gửi số vào được nữa.')) ingAct(id, 'off', 'Đã thu hồi'); },
  ingrm:  id => { if (confirm('Xoá thiết bị này khỏi danh sách? Nếu nó gửi lại sẽ hiện ra ở trạng thái chờ.')) ingAct(id, 'del', 'Đã xoá'); },

  /* hàng mới về */
  newlaunch:  async () => { await loadNames(); launchForm(null); },
  editlaunch: async id => { const L = launchOf(id); if (!L) return; await loadNames(); launchForm(L); },
  lcell:      id => launchCellOpen(id),
  lunmark:    id => {
    const k = launchKey(id);
    const m = k && k.c.m;
    if (!m){ closeModal(); return; }
    m.off = true; stamp(m); save(); closeModal(); render(); toast('Đã bỏ đánh dấu');
  },
  lpost:      id => { closeModal(); postForm(null, may('posttt') ? 'tt' : 'fb', [id]); },
  lsteps:     async () => { await loadNames(); launchStepsForm(); },
  lstepnew:   async () => { await loadNames(); launchStepCustomForm(null); },
  lstepedit:  async id => { await loadNames(); launchStepCustomForm(id); },
  lmine:      () => { ui.lMine = !ui.lMine; render(); },
  lclosed:    () => { ui.lShowClosed = !ui.lShowClosed; render(); },
  editidea: id => ideaForm(ideaOf(id)),
  idea:     id => ideaForm(ideaOf(id)),
  ideadead: () => { ui.ideaShowDead = !ui.ideaShowDead; render(); },
  idealive: id => ideaGoLive(id),

  /* tài nguyên */
  restab:     id => { ui.resTab = id; render(); },
  newbrand:   () => brandForm(null),
  editbrand:  id => brandForm(brandOf(id)),
  newstatus:  () => statusForm(null),
  editstatus: id => statusForm(statusOf(id)),
  statusup:   id => moveStatus(id, -1),
  statusdown: id => moveStatus(id, +1),
  setstatus:  id => statusPicker(id),
  newtpl:     () => templateForm(null),
  edittpl:    id => templateForm(templateOf(id)),
  usetpl:     id => messageModal({tplId:id}),
  msgkol:     id => messageModal({kolId:id}),

  /* trang Hôm nay */
  ahead: id => { ui.todayAhead = +id || 0; render(); },
  taskdone: async id => {
    /* việc máy chủ tự dựng (gợi ý nâng ROAS mục tiêu): "xong" là bảo máy chủ
       ngừng nhắc — không có bản ghi nào dưới máy để sửa */
    if (serverTasks().some(x => x.id === id)){
      try { await Server.adTgMute(id); }
      catch(e){ return toast('Không ghi được: ' + (e.message || e)); }
      adTg.tasks = (adTg.tasks || []).filter(x => x.id !== id);
      render();
      return toast('Đã ghi nhận — không nhắc lại tới khi mục tiêu đổi, hoặc sau 14 ngày');
    }
    const t = reminderTasks().find(x => x.id === id);
    if (!t) { toast('Việc này không còn nữa'); render(); return; }
    if (!taskDone(t)){ toast('Không tìm thấy bản ghi'); return; }
    save(); render(); toast('Đã ghi nhận');
  },
  taskpush: (id, el) => {
    const t = reminderTasks().find(x => x.id === id);
    if (!t) { toast('Việc này không còn nữa'); render(); return; }
    const n = +el.dataset.n || 1;
    if (!taskPush(t, n)){ toast('Việc này không dời hạn được'); return; }
    save(); render(); toast('Đã dời hạn sang ' + fmtDate(addDays(today(), n)));
  },
  taskopen: id => {
    const t = reminderTasks().find(x => x.id === id) || serverTasks().find(x => x.id === id);
    if (!t || !t.ref) return;
    if (t.ref.kind === 'radar') return radarMo(t.ref.shop, t.ref.cid);
    if (t.ref.kind === 'rvlich'){ ui.rvTab = 'lich'; return go('rival'); }
    if (t.ref.kind === 'kols')     go('kol', t.ref.id);
    else if (t.ref.kind === 'bookings'){ const b = bookingOf(t.ref.id); if (b) go('kol', b.kolId); }
    else if (t.ref.kind === 'actions'){ const a = db.actions.find(x => x.id === t.ref.id); if (a) go('product', a.productId); }
    else if (t.ref.kind === 'impacts'){ const im = impactOf(t.ref.id); if (im) go('sp', im.productId); }
    else if (t.ref.kind === 'products'){ go('sp', t.ref.id); setTimeout(() => spImportModal(t.ref.id), 150); }
    else if (t.ref.kind === 'ideas'){ go('newprod'); setTimeout(() => ideaForm(ideaOf(t.ref.id)), 120); }
    else if (t.ref.kind === 'launches'){ go('launch', t.ref.id); }
    else if (t.ref.kind === 'posts'){
      const p = postOf(t.ref.id);
      go(p ? POST_FLOWS[p.flow].page : 'postfb');
      if (p) setTimeout(() => postForm(p), 120);
    }
    else if (t.ref.kind === 'page'){ go(t.ref.id); }
  },

  /* cần bạn duyệt */
  nav2: id => { const [p, i] = id.split(':'); go(p, i); },
  seen: id => {
    const [kind, rid] = id.split(':');
    const rec = (db[kind] || []).find(x => x.id === rid);
    if (!rec) return;
    rec.seen = now(); touch(rec); save(); render();
  },
  seenall: () => {
    const list = pendingReview();
    if (!list.length) return;
    if (!confirm('Đánh dấu đã xem cho cả ' + list.length + ' thay đổi?')) return;
    list.forEach(x => { x.rec.seen = now(); touch(x.rec); });
    save(); render(); toast('Đã xem hết ' + list.length + ' thay đổi');
  },

  /* tài khoản */
  newuser:     () => userForm(null),
  edituser:    id => { const u = (usersCfg||[]).find(x => x.id === id); if (u) userForm(u); },
  /* 🛡 thay đổi của nhân viên */
  revdays:     id => { revV.days = +id || 7; revV.rows = null; revV.err = ''; render(); ensureRev(true); },
  revmo:       key => { revV.mo[key] = !revV.mo[key]; render(); },
  revreload:   () => { revV.rows = null; revV.err = ''; render(); ensureRev(true); },
  revcmp:      async id => {
    try { const d = await Server.revGet(+id);
      const m = openModal('So sánh bản cũ', revCmpHtml(d), '', true); m.querySelector('.mbox').classList.add('at-mbox'); }
    catch(e){ toast('Không đọc được: ' + e.message); }
  },
  revundo:     id => revHoanTac([+id]),
  revundoday:  key => {
    const g = revNhom().find(x => x.key === key); if (!g) return;
    revHoanTac(g.rows.filter(revCon).map(r => r.id), g.by, g.ngay);
  },
  reloadusers: () => { usersCfg = null; cfgErr.users = ''; render(); loadUsers(false); },

  /* nhắc qua Telegram */
  tgsetup: () => telegramModal(),
  tgtest:  () => telegramTest(),

  closem: () => closeModal(),
  formsave: (id, el) => doFormSave(el.closest('.modal')),
  formdel:  async (id, el) => {
    const m = el.closest('.modal');
    let ok;
    try { ok = await m._spec.onDelete(); }
    catch(e){ toast(e.message || 'Xoá không được'); ok = false; }
    if (ok !== false) closeModal();
  },

  month: d => { ui.month = shiftMonth(ui.month, +d); render(); },
  theme: () => {
    db.settings.theme = db.settings.theme === 'light' ? 'dark' : 'light';
    applyTheme(); save(); render();
  },
  syncnow: () => Sync.run(false),
  export:  () => exportJSON(),
  import:  () => importJSON(),
  logout:  async () => {
    /* Dọn luôn bản sao dưới máy. Máy này có thể là máy dùng chung — người
       đăng nhập sau mà thấy dữ liệu của người trước thì màn đăng nhập chẳng
       để làm gì. Đăng nhập lại sẽ kéo về, chỉ tốn một lượt. */
    try { await Server.logout(); } catch(e){}
    wipeLocal();
    location.reload();
  },
  logoutall: async () => {
    if (!confirm('Đăng xuất khỏi mọi thiết bị? Bạn sẽ phải nhập lại mật khẩu ở tất cả máy.')) return;
    try { await Server.logoutAll(); } catch(e){ toast(e.message); return; }
    location.reload();
  },
  resetweights: () => {
    db.settings.weights = Object.assign({}, DEFAULT_WEIGHTS);
    save(); render(); toast('Đã đưa trọng số về mặc định');
  },
  burger: () => { $('#side').classList.toggle('open'); $('#scrim').classList.toggle('on'); },
  scrim:  () => { $('#side').classList.remove('open'); $('#scrim').classList.remove('on'); },
  fab:    () => {
    const p = route.page;
    if (p === 'kols' || p === 'kol') kolForm(null);
    else if (p === 'clips') clipForm(null);
    else if (p === 'product') periodForm(null, {product: route.id});
    else if (p === 'ads') productForm(null);
    else if (p === 'sp') spImportModal(route.id);
    else if (p === 'improve') spImportModal('');
    else if (p === 'newprod') ideaForm(null);
    else if (p === 'build') { if (route.id && buildOf(route.id)) btaskForm(route.id, BUILD_SECS[ui.bTab] ? ui.bTab : 'other', null); else buildForm(null); }
    else if (p === 'launch') ACTIONS.newlaunch();
    else if (p === 'rival') { if (isOwner()) rvKwForm(null); }
    else if (p === 'keywords' || p === 'kw') kwForm(null);
    else if (p === 'pj') pjAddForm(route.id);
    else if (p === 'cost') { if (ui.costTab === 'pj') pjForm(null); else costSpForm(null); }
    else if (p === 'costsp') costSpForm(null);
    else if (p === 'resources') {
      ({brands: brandForm, products: productForm, statuses: statusForm,
        templates: templateForm}[ui.resTab] || brandForm)(null);
    }
    else bookingForm(null);
  }
};

document.addEventListener('click', e => {
  /* chấm sao trong biểu mẫu */
  const star = e.target.closest('.stars .st');
  if (star){
    const box = star.closest('.stars');
    box.dataset.v = star.dataset.star;
    box.querySelectorAll('.st').forEach(b => {
      if (b.classList.contains('clr')) return;
      b.classList.toggle('on', +b.dataset.star <= +star.dataset.star);
    });
    return;
  }
  /* Bấm thẳng vào một đường dẫn thật thì để trình duyệt mở nó ra, đừng chạy
     thao tác của cái hàng bọc bên ngoài. Thiếu chỗ này thì mọi link nằm
     trong một hàng bấm được đều chết: hàng nuốt cú bấm rồi preventDefault,
     nên bấm link chỉ thấy hộp thoại sửa mở lên. */
  const link = e.target.closest('a[href]');
  if (link && !link.dataset.act) return;

  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (!act || !ACTIONS[act]) return;
  e.preventDefault();
  e.stopPropagation();
  /* Một cửa duy nhất cho mọi thao tác, nên chặn quyền ở đây là đủ — khỏi
     phải nhớ vá từng chỗ xoá rải khắp file. Nhân viên bấm nhầm (nút cũ còn
     trong trang đang mở chẳng hạn) thì dừng ngay tại máy, không đánh dấu
     xoá rồi mới bị máy chủ từ chối — như thế hai bên sẽ lệch nhau. */
  if (!isOwner() && (act === 'formdel' || act.startsWith('del'))){
    toast('Tài khoản nhân viên không xoá được. Nhờ chủ tài khoản làm giúp.');
    return;
  }
  ACTIONS[act](el.dataset.id || '', el);
  if (['nav','kol','product'].includes(act)){
    $('#side').classList.remove('open'); $('#scrim').classList.remove('on');
  }
});

/* ---- ô tiền / ô đếm: chen dấu chấm ngay lúc gõ ---- */
document.addEventListener('input', e => {
  const el = e.target;
  if (!el.matches || !el.matches('input[data-sep]')) return;
  const out = groupDigits(el.value);
  if (out == null || out === el.value) return;
  /* đếm số chữ số đứng trước con trỏ, chèn xong thì đặt con trỏ lại sau đúng chừng ấy */
  const keep = el.value.slice(0, el.selectionStart).replace(/\D/g, '').length;
  el.value = out;
  let i = 0, seen = 0;
  while (i < out.length && seen < keep){ if (out[i] >= '0' && out[i] <= '9') seen++; i++; }
  try { el.setSelectionRange(i, i); } catch(x){}
});
/* rời ô thì đổi luôn cách viết tắt thành số đầy đủ: "1tr2" → 1.200.000 */
document.addEventListener('focusout', e => {
  const el = e.target;
  if (!el.matches || !el.matches('input[data-sep]') || !el.value.trim()) return;
  const n = el.dataset.sep === 'count' ? parseCount(el.value) : parseMoney(el.value);
  el.value = n ? n.toLocaleString('vi-VN') : '';
});

/* ---- 📈 Biểu đồ chỉ số: rê chuột / chạm → đường dọc + ô số chạy qua mọi khung cùng lúc ----
   Bắt ở document vì render() thay cả DOM. Chữ trong ô số gán bằng textContent. */
function mcAn(){ document.querySelectorAll('.mc-tip').forEach(t => { t.hidden = true; });
  document.querySelectorAll('.mc-x.on').forEach(l => l.classList.remove('on')); }
document.addEventListener('pointermove', e => {
  const sv = e.target.closest && e.target.closest('.mc-svg');
  if (!sv){ if (document.querySelector('.mc-x.on')) mcAn(); return; }
  const D = mcVt.data, root = sv.closest('.mc-plot');
  if (!D || !root) return;
  const r = sv.getBoundingClientRect(), W = +sv.dataset.w, pl = +sv.dataset.pl, pw = +sv.dataset.pw, n = +sv.dataset.n;
  const xv = (e.clientX - r.left) / r.width * W;
  const k = Math.max(0, Math.min(n - 1, Math.floor((xv - pl) / pw * n)));
  const x = (pl + pw * (k + 0.5) / n).toFixed(1);
  root.querySelectorAll('.mc-x').forEach(l => { l.setAttribute('x1', x); l.setAttribute('x2', x); l.classList.add('on'); });
  const tip = root.querySelector('.mc-tip');
  tip.textContent = '';
  const t = document.createElement('div'); t.className = 'mc-tt'; t.textContent = D.o[k] ? D.o[k].ten : ''; tip.appendChild(t);
  D.s.forEach(s => {
    const row = document.createElement('div'); row.className = 'mc-tr';
    const key = document.createElement('i'); key.className = 'mc-k mc-c' + s.c + (s.d ? ' d' : '');
    const v = document.createElement('b'); v.textContent = s.v[k];
    const l = document.createElement('span'); l.textContent = s.l;
    row.append(key, v, l); tip.appendChild(row);
  });
  tip.hidden = false;
  const rr = root.getBoundingClientRect(), tw = tip.offsetWidth, px = e.clientX - rr.left;
  tip.style.left = Math.max(4, px + 16 + tw > rr.width ? px - tw - 16 : px + 16) + 'px';
  tip.style.top = Math.max(0, Math.min(e.clientY - rr.top - 20, rr.height - tip.offsetHeight)) + 'px';
});
document.addEventListener('pointerleave', mcAn);

/* ---- ô lọc trên các trang ---- */
document.addEventListener('input', e => {
  const el = e.target.closest('[data-inp]');
  if (!el || el.tagName === 'SELECT') return;
  ui[el.dataset.inp] = el.value;
  const key = el.dataset.inp, pos = el.selectionStart;
  clearTimeout(el._t);
  el._t = setTimeout(() => {
    render();
    /* vẽ lại là thay cả DOM → phải trả con trỏ về đúng ô vừa gõ */
    const back = document.querySelector(`[data-inp="${key}"]`);
    if (back){ back.focus(); try { back.setSelectionRange(pos, pos); } catch(x){} }
  }, 260);
});
document.addEventListener('change', e => {
  /* Ô chọn gọi thẳng một ACTION: <select data-chact="ten" data-id="…"> → ACTIONS.ten(id, el) */
  const ca = e.target.closest('[data-chact]');
  if (ca && ACTIONS[ca.dataset.chact]){ ACTIONS[ca.dataset.chact](ca.dataset.id || '', ca); return; }
  const el = e.target.closest('[data-inp]');
  if (el){
    ui[el.dataset.inp] = el.value;
    /* Đổi ngày ở báo cáo ngày bằng ô chọn phải dọn đúng những gì nút addate
       dọn: phạm vi đang so là id của bản ghi ngày cũ, mang sang ngày khác là
       trỏ vào một id không còn tồn tại. */
    if (el.dataset.inp === 'adDate') ui.adSoSanh = '';
    render(); return;
  }

  const w = e.target.closest('[data-w]');
  if (w){ db.settings.weights[w.dataset.w] = clamp(+w.value || 0, 0, 100); save(); render(); return; }

  const a = e.target.closest('[data-a]');
  if (a){ db.settings.alerts[a.dataset.a] = Math.max(1, +a.value || 1); save(); render(); return; }

  const pt = e.target.closest('[data-pt]');
  if (pt){
    db.settings.postTargets = db.settings.postTargets || {};
    db.settings.postTargets[pt.dataset.pt] = Math.max(0, +pt.value || 0);
    save(); render(); return;
  }

  /* bảng phí của gian hàng — data-fee="shopId|khoá" */
  const fee = e.target.closest('[data-fee]');
  if (fee){
    const [sid, k] = fee.dataset.fee.split('|');
    const sh = db.shops.find(x => x.id === sid && !x.deleted);
    const spec = FEE_FIELDS.find(x => x.k === k);
    if (sh && spec){
      sh.fees = Object.assign({}, DEFAULT_FEES, sh.fees);
      sh.fees[k] = Math.min(Math.max(0, +fee.value || 0), spec.max);
      sh.fees.at = today();
      stamp(sh); save(); render();
    }
    return;
  }

  const ar = e.target.closest('[data-ar]');
  if (ar){
    db.settings.adRules = Object.assign({}, DEFAULT_AD_RULES, db.settings.adRules);
    db.settings.adRules[ar.dataset.ar] = Math.max(0, +ar.value || 0);
    save(); render(); return;
  }

  const my = e.target.closest('[data-my]');
  if (my){ db.settings[my.dataset.my] = my.value.trim(); save(); return; }
});

/* Bấm ô ☐ / ☑ trong chữ đang xem (xem LS.html): đổi đúng dòng đó trong bản ghi rồi lưu.
   Dùng touch() chứ không stamp() — tích việc không đổi người viết ra ghi chú. */
function noteTick(id, el){
  const p = id.split('|'), n = +p.pop(), [kind, rid, f] = p;
  const rec = (db[kind] || []).find(x => x.id === rid && !x.deleted);
  if (!rec || !f){ toast('Không tìm thấy ghi chú này'); return; }
  const path = f.split('.'), last = path.pop();
  let o = rec;
  for (const k of path) o = o && o[k];
  if (!o || typeof o[last] !== 'string'){ toast('Không tìm thấy ghi chú này'); return; }
  const ls = o[last].split('\n'), it = LS.parse(ls[n] || '');
  if (!it || (it.mark !== '☐' && it.mark !== '☑')){ toast('Ghi chú vừa đổi, mở lại trang rồi tích'); render(); return; }
  const moi = it.mark === '☑' ? '☐' : '☑';
  ls[n] = ls[n].replace(/[☐☑]/, moi);
  o[last] = ls.join('\n');
  touch(rec); save();
  /* sửa ngay chỗ đang bấm (kể cả trong hộp thoại đang mở), rồi vẽ lại trang phía sau */
  if (el){ el.textContent = moi; el.title = moi === '☑' ? 'Bỏ tích' : 'Tích xong'; const li = el.closest('.nt-li'); if (li) li.classList.toggle('nt-done', moi === '☑'); }
  render();
}

/* ---- gõ danh sách trong mọi ô chữ nhiều dòng (xem LS ở state.js) ---- */
document.addEventListener('keydown', LS.onKey);
document.addEventListener('input', AC.onInput);
document.addEventListener('compositionend', AC.onCompEnd);

/* ---- phím tắt ---- */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape'){ closeModal(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'){ e.preventDefault(); searchModal(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter'){
    const m = $$('#modals .modal').pop();
    if (m && m._spec){ e.preventDefault(); doFormSave(m); }
  }
});

/* ---- kéo thả thẻ booking giữa các cột ---- */
let dragId = '';
document.addEventListener('dragstart', e => {
  const c = e.target.closest('.bcard');
  if (!c) return;
  dragId = c.dataset.id;
  c.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', dragId); } catch(x){}
});
document.addEventListener('dragend', () => {
  dragId = '';
  $$('.bcard.dragging').forEach(c => c.classList.remove('dragging'));
  $$('.col.over').forEach(c => c.classList.remove('over'));
});
document.addEventListener('dragover', e => {
  const col = e.target.closest('.col');
  if (!col || !dragId) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  $$('.col.over').forEach(c => { if (c !== col) c.classList.remove('over'); });
  col.classList.add('over');
});
document.addEventListener('drop', e => {
  const col = e.target.closest('.col');
  if (!col || !dragId) return;
  e.preventDefault();
  const id = dragId; dragId = '';
  col.classList.remove('over');
  setStage(id, col.dataset.col);
});

/* ============================================================
   KHỞI ĐỘNG
   ============================================================ */
function applyTheme(){
  const t = db.settings.theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('kolhub.theme', t); } catch(e){}
  radarTheme();
  const tc = document.getElementById('tc');
  if (tc) tc.content = t === 'light' ? '#f4f6fa' : '#0e1014';
}

/* ============================================================
   KIỂM TRA BỘ TỆP CÓ CÙNG MỘT BẢN DỰNG KHÔNG

   6 tệp JS là 6 lượt tải riêng. Nếu trình duyệt còn giữ một tệp cũ trong
   nhớ đệm mà năm tệp kia đã mới, app sẽ hỏng theo kiểu tệ nhất: một hàm
   chưa tồn tại làm renderSide() ném lỗi, thanh bên trống trơn, bấm nút
   không thấy gì xảy ra — nhìn như app "treo" chứ không như một lỗi.

   build.js dán mã phiên bản vào cuối mỗi tệp. Ở đây so lại. Lệch thì tự
   tải lại một lần kèm tham số phá nhớ đệm; vẫn lệch thì nói thẳng ra thay
   vì để người dùng ngồi đoán.
   ============================================================ */
function checkBuild(){
  const list = window.__KH_BUILD;
  /* Chạy từ thư mục nguồn (node serve.js --src) thì không có dấu này —
     đúng như thiết kế, chỉ bản dựng mới có. Nhưng nếu đang ở trên một tên
     miền thật thì nghĩa là thư mục NGUỒN bị upload thay cho dist/: app vẫn
     chạy, nhưng css/js không có ?v= nên lần cập nhật sau trình duyệt sẽ giữ
     bản cũ — đúng cái bẫy đã làm hỏng một lần rồi. Nói ra ngay. */
  if (!Array.isArray(list) || !list.length){
    const laMayThat = /^https?:$/.test(location.protocol)
      && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    const thieuV = ![...document.querySelectorAll('script[src^="js/"]')]
      .some(s => s.getAttribute('src').includes('?v='));
    if (laMayThat && thieuV) setTimeout(() => srcUploadWarning(), 1200);
    return true;
  }

  const vers = Array.from(new Set(list.map(x => x[1])));
  /* Đếm từ chính các thẻ <script> trong trang, không viết cứng con số. Viết
     cứng thì thêm một tệp JS là bộ kiểm tra này báo lệch trên một bản dựng
     hoàn toàn đúng — nó tự dựng ra đúng cái lỗi nó sinh ra để bắt. */
  const dsPhaiCo = document.querySelectorAll('script[src^="js/"]').length || list.length;
  if (vers.length === 1 && list.length >= dsPhaiCo) return true;

  const KEY = 'kolhub.reloaded';
  let daThu = false;
  try { daThu = sessionStorage.getItem(KEY) === '1'; } catch(e){}

  if (!daThu){
    try { sessionStorage.setItem(KEY, '1'); } catch(e){}
    const u = location.href.replace(/[?&]_kh=\d+/, '');
    location.replace(u + (u.includes('?') ? '&' : '?') + '_kh=' + Date.now());
    return false;
  }

  /* Tải lại rồi vẫn lệch → nhớ đệm của máy chủ, không phải của trình duyệt.
     Người dùng không tự sửa được, nên phải chỉ đúng việc cần làm. */
  document.body.innerHTML = `
    <div style="max-width:460px;margin:12vh auto;padding:24px;font:15px/1.65 -apple-system,
                BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e8ebf1">
      <div style="font-size:19px;font-weight:750;margin-bottom:10px">Bản cập nhật tải chưa đủ</div>
      <p style="color:#9aa3b4">App gồm 6 tệp mã, và máy chủ đang trả về lẫn cũ với mới nên
        app không chạy được. Đây là chuyện của bản upload, không phải dữ liệu — dữ liệu của bạn
        vẫn nguyên trên máy chủ.</p>
      <p style="color:#9aa3b4">Cách sửa: upload lại <b style="color:#e8ebf1">toàn bộ nội dung
        thư mục dist/</b> (kể cả <code>index.html</code> và <code>.htaccess</code>), rồi mở lại trang.</p>
      <pre style="background:#1d222b;padding:11px 13px;border-radius:10px;font-size:12px;
                  color:#9aa3b4;overflow-x:auto">${list.map(x => x[0] + '  →  ' + x[1]).join('\n')}</pre>
    </div>`;
  return false;
}

/* ============================================================
   WEB VỪA CÓ BẢN MỚI

   Nhiều người để tab mở cả tuần: máy chủ đã lên bản sửa lỗi mà tab đó vẫn
   chạy mã cũ. Mỗi lượt đồng bộ máy chủ báo kèm mã bản đang có; lệch thì hiện
   một thanh nhỏ ở đáy. Chỉ báo, KHÔNG tự tải lại: người ta có thể đang gõ dở.
   Bấm ✕ thì nghỉ một tiếng rồi nhắc lại.
   ============================================================ */
let banAn = 0;
function banMoi(ban){
  const dang = window.__KH_BUILD && window.__KH_BUILD[0] && window.__KH_BUILD[0][1];
  const cu = document.getElementById('banmoi');
  if (!ban || !dang || ban === dang){ if (cu) cu.remove(); return; }
  if (cu || Date.now() - banAn < 3600e3) return;
  const b = document.createElement('div');
  b.id = 'banmoi'; b.className = 'banmoi'; b.setAttribute('role', 'status');
  b.innerHTML = `<span>Web có bản mới. Lưu việc đang làm rồi bấm</span>
    <button class="btn sm pri" data-act="ban-tai">Tải lại</button>
    <button class="btn sm" data-act="ban-an" aria-label="Để sau" title="Để sau, một tiếng nữa nhắc lại">✕</button>`;
  document.body.appendChild(b);
}
window.banMoi = banMoi;

(async function boot(){
  /* Chờ mọi tệp JS chạy xong rồi mới kiểm phiên bản. Dấu phiên bản nằm ở
     CUỐI mỗi tệp, nên đúng lúc app.js bắt đầu chạy thì dấu của chính nó chưa
     được đẩy vào — danh sách mới có 5/6. Bỏ bước chờ này thì bộ kiểm tra báo
     lệch trong khi cả sáu tệp đều đúng phiên bản, tức là nó tự tạo ra đúng
     cái lỗi mà nó sinh ra để bắt. */
  if (document.readyState === 'loading')
    await new Promise(r => document.addEventListener('DOMContentLoaded', r, {once:true}));
  if (!checkBuild()) return;
  load();
  applyTheme();
  route = parseHash();
  if (!location.hash) location.hash = '#dash';

  const mode = await Server.probe();
  if (mode === 'anon'){ render(); Gate.show(); return; }

  /* Người mở app không phải người của bản sao đang nằm đây, hoặc quyền của
     họ vừa bị đổi → bỏ hết đi rồi kéo lại theo quyền mới. */
  if (Server.takeWhoChanged()) wipeLocal();
  route = parseHash();
  render();
  if (mode === 'authed'){
    Sync.start();
    Sync.onChange(() => renderSide());
    loadTg(true);
    loadUsers(true);
  } else {
    /* Không có thư mục api/ (mở bằng file:// chẳng hạn) — vẫn dùng được,
       nhưng dữ liệu chỉ nằm trong trình duyệt của máy này. */
    toast('Đang chạy chế độ chỉ lưu trên máy này');
  }
})();

/* ============================================================
   BẢNG XÂY DỰNG SẢN PHẨM — thao tác
   Mọi thay đổi có ý nghĩa (giá, phân loại, chính sách, trạng thái việc, duyệt
   ảnh, ghim đối thủ) ghi một dòng `hist` vào nhật ký, kèm tên người làm. Giá
   vốn thì KHÔNG ghi vào nhật ký: nhật ký ai có quyền Xây dựng SP cũng đọc
   được, còn giá vốn chỉ người có quyền Tính chi phí mới được thấy.
   ============================================================ */
let rvPinSnap = null;                 // sản phẩm đối thủ đang mở trong hộp chi tiết — để ghim
const bWho = () => myName() || (whoAmI() === 'owner' ? 'Chủ' : 'Nhân viên');
function bNote(bid, kind, text, extra){
  const n = stamp(Object.assign({buildId: bid, kind, text: String(text || '').slice(0, 4000), byName: bWho(),
                                 at: now(), taskId: '', sec: ''}, extra || {}));
  db.bnotes.push(n);
  return n;
}
const bHist = (bid, text, extra) => bNote(bid, 'hist', text, extra);
const bTien = v => v ? money(v) : '—';
const bNhay = s => '“' + cut(String(s || '').replace(/\s+/g, ' ').trim() || '(trống)', 120) + '”';

/* Chụp lại một sản phẩm đối thủ lúc ghim: số Metric + bảng giá Shopee nếu có.
   Chụp chứ không trỏ: dữ liệu đối thủ nằm ở máy chủ, không đồng bộ về máy,
   nhân viên không có quyền Theo dõi đối thủ vẫn phải xem được mốc so. */
function bRefFrom(x, sp, sum){
  if (!x) return null;
  const g = sum && sum.re;
  return {id: String(x.id), sid: x.sid || '', n: x.n || '', shop: x.shop || '', img: (sp && sp.img) || x.img || '', url: x.url || '',
    p: x.p || 0, pmin: x.pmin || 0, pmax: x.pmax || 0, r: x.r || 0, o: x.o || 0, sold: x.sold || 0, ra: x.ra || 0, rc: x.rc || 0,
    created: x.created || '', mall: !!x.mall, gc: g ? g.f : 0, gpb: g ? g.pb : 0,
    models: sum ? sum.rows.slice(0, 40).map(r => ({n: r.n, p: r.p, pb: r.pb, f: r.f, ok: r.ok})) : [],
    imgs: sp && sp.imgs ? sp.imgs.slice(0, 12) : [],
    dimgs: rv.desc[x.id] ? rv.desc[x.id].dimgs.slice(0, 40) : [], desc: rv.desc[x.id] ? rv.desc[x.id].desc : '',
    dAt: rv.desc[x.id] ? rv.desc[x.id].date : '',
    vouchers: sp ? (sp.vouchers || []).filter(v => !v.coin).slice(0, 8).map(rvVoucherTen) : [],
    tags: sp ? (sp.tags || []).slice(0, 6) : [], spDate: sp ? sp.date || '' : '', at: today()};
}

/* ---- tạo / sửa một bảng ---- */
async function buildForm(b, preset){
  const isNew = !b;
  await loadNames();
  const v0 = b ? Object.assign({}, b) : Object.assign({mode:'new', st:'dang', name:'', goal:'', productId:'', ideaId:''}, preset || {});
  v0.shopId = bShopMain(b || v0);
  if (isNew && !v0.who){ const u = (nameCfg || []).find(x => x.name === myName()); if (u) v0.who = u.id; }
  formModal({
    title: isNew ? 'Bảng xây dựng sản phẩm mới' : 'Sửa bảng', values: v0, wide: true,
    saveLabel: isNew ? 'Tạo bảng' : 'Lưu',
    extra: isNew && preset && preset.refs ? `<div class="explain">Bảng mới sẽ ghim sẵn đối thủ <b>${esc(preset.refs[0].shop)}</b> — ${esc(cut(preset.refs[0].n, 80))}.</div>` : '',
    fields: [
      {k:'name', l:'Tên bảng', t:'text', req:true, ph:'Sáp vuốt tóc mờ 90g — dựng theo Roug Matte'},
      {k:'mode', l:'Loại', t:'select', half:true, opts: Object.entries(BUILD_MODE)},
      {k:'st', l:'Trạng thái', t:'select', half:true, opts: Object.entries(BUILD_ST)},
      {k:'productId', l:'Gắn sản phẩm đang bán', t:'select', half:true,
       opts: [['', '— không gắn —']].concat(products().filter(p => !p.archived).map(p => [p.id, p.name]))},
      may('newprod') ? {k:'ideaId', l:'Gắn ý tưởng (Sản phẩm mới)', t:'select', half:true,
       opts: [['', '— không gắn —']].concat(ideas().map(i => [i.id, i.name]))} : null,
      bShopList().length ? {k:'shopId', l:'Bán ở gian hàng (tính phí theo shop này)', t:'select', half:true,
       opts: bShopList().map(s => [s.id, s.name])} : null,
      whoField('who', 'Ai phụ trách chính'),
      {k:'goal', l:'Định hướng / mục tiêu', t:'textarea', rows:3,
       ph:'Đánh vào phân khúc 150–200k, ảnh bìa nền trắng chữ to, phân loại 90g + combo 2 hộp…'}
    ],
    async onSave(v){
      if (!String(v.name || '').trim()){ toast('Đặt tên cho bảng'); return false; }
      const rec = isNew ? stamp({refs: (preset && preset.refs) || [], vars: [], vPct: +shopFees(shopOf(v.shopId)).voucherPct || 0, vShop: {}, pol: {},
                                 shopId: v.shopId || '', created: today()}) : db.builds.find(x => x.id === b.id);
      if (!rec) return;
      const cu = Object.assign({}, rec);
      const w = whoRead(v, 'who');
      Object.assign(rec, {name: v.name.trim(), mode: v.mode, st: v.st, productId: v.productId || '', goal: v.goal || '',
                          who: w.who, whoName: w.whoName});
      if (v.ideaId !== undefined) rec.ideaId = v.ideaId || '';
      /* Đổi gian hàng chính: voucher shop đi theo gian hàng — mức của gian hàng
         cũ cất vào vShop, gian hàng mới có mức riêng thì lấy lên làm mức chính */
      const sm0 = isNew ? '' : bShopMain(cu);
      if (v.shopId !== undefined && v.shopId !== rec.shopId){
        rec.vShop = Object.assign({}, rec.vShop || {});
        if (sm0 && rec.vShop[sm0] == null) rec.vShop[sm0] = rec.vPct || 0;
        if (rec.vShop[v.shopId] != null){ rec.vPct = +rec.vShop[v.shopId] || 0; delete rec.vShop[v.shopId]; }
        rec.shopId = v.shopId || '';
      }
      stamp(rec);
      if (isNew){
        db.builds.push(rec);
        bHist(rec.id, 'Tạo bảng' + (rec.refs.length ? ', ghim đối thủ ' + rec.refs[0].shop + ' — ' + cut(rec.refs[0].n, 60) : ''));
      } else {
        const doi = [];
        if (cu.name !== rec.name) doi.push('đổi tên ' + bNhay(cu.name) + ' → ' + bNhay(rec.name));
        if (cu.st !== rec.st) doi.push('trạng thái ' + BUILD_ST[cu.st] + ' → ' + BUILD_ST[rec.st]);
        if ((cu.whoName || '') !== (rec.whoName || '')) doi.push('phụ trách ' + (cu.whoName || 'chưa ai') + ' → ' + (rec.whoName || 'chưa ai'));
        if ((cu.goal || '') !== (rec.goal || '')) doi.push('định hướng ' + bNhay(cu.goal) + ' → ' + bNhay(rec.goal));
        if (sm0 !== bShopMain(rec)) doi.push('gian hàng ' + (sm0 ? shopName(sm0) : 'chưa chọn') + ' → ' + shopName(bShopMain(rec)));
        if (doi.length) bHist(rec.id, 'Sửa bảng: ' + doi.join(' · '));
      }
      ensure(); save();
      if (isNew){ ui.bTab = 'all'; go('build', rec.id); }
      toast(isNew ? 'Đã tạo bảng' : 'Đã lưu');
    },
    onDelete: isNew ? null : async () => {
      const im = bimgsOf(b.id);
      if (!confirm('Xoá bảng "' + b.name + '" cùng ' + btasksOf(b.id).length + ' việc, ' + im.length + ' ảnh và cả nhật ký? Không lấy lại được.')) return false;
      for (const i of im){ try { await Server.bimgDel(i.id); } catch(e){} }
      [db.btasks, db.bnotes, db.bimgs, db.bcosts].forEach(arr => arr.forEach(x => { if (x.buildId === b.id && !x.deleted){ x.deleted = true; stamp(x); } }));
      const rec = db.builds.find(x => x.id === b.id); rec.deleted = true; stamp(rec);
      save(); go('build'); toast('Đã xoá bảng');
    }
  });
}

/* ---- việc ---- */
async function btaskForm(bid, sec, t){
  const isNew = !t;
  await loadNames();
  formModal({
    title: isNew ? 'Giao việc' : 'Sửa việc',
    values: t ? Object.assign({}, t) : {sec: BUILD_SECS[sec] ? sec : 'other', st: 'todo', due: addDays(today(), 3)},
    fields: [
      {k:'title', l:'Việc gì', t:'text', req:true, ph:'Chụp lại ảnh bìa nền trắng, chữ "Giữ nếp 12h" to bằng nửa ảnh'},
      {k:'sec', l:'Thuộc mục', t:'select', half:true, opts: Object.entries(BUILD_SECS).map(([k, x]) => [k, x.icon + ' ' + x.label])},
      {k:'due', l:'Hạn', t:'date', half:true},
      whoField('who', 'Giao cho ai'),
      {k:'st', l:'Trạng thái', t:'select', half:true, opts: Object.entries(BTASK_ST)},
      {k:'note', l:'Chi tiết / yêu cầu', t:'textarea', rows:3}
    ],
    onSave(v){
      if (!String(v.title || '').trim()){ toast('Ghi việc cần làm'); return false; }
      const rec = isNew ? stamp({buildId: bid, byName: bWho()}) : db.btasks.find(x => x.id === t.id);
      if (!rec) return;
      const cu = Object.assign({}, rec), w = whoRead(v, 'who');
      Object.assign(rec, {title: v.title.trim(), sec: v.sec, due: v.due || '', st: v.st, note: v.note || '', who: w.who, whoName: w.whoName});
      if (rec.st === 'done' && !rec.doneAt) rec.doneAt = today();
      if (rec.st !== 'done') rec.doneAt = '';
      stamp(rec);
      if (isNew){
        db.btasks.push(rec);
        bHist(bid, 'Giao việc ' + bNhay(rec.title) + (rec.whoName ? ' cho ' + rec.whoName : '') + (rec.due ? ', hạn ' + fmtDate(rec.due) : ''), {taskId: rec.id, sec: rec.sec});
      } else {
        const doi = [];
        if (cu.title !== rec.title) doi.push('tên ' + bNhay(cu.title) + ' → ' + bNhay(rec.title));
        if ((cu.whoName || '') !== (rec.whoName || '')) doi.push('giao ' + (cu.whoName || 'chưa ai') + ' → ' + (rec.whoName || 'chưa ai'));
        if ((cu.due || '') !== (rec.due || '')) doi.push('hạn ' + (cu.due ? fmtDate(cu.due) : 'không') + ' → ' + (rec.due ? fmtDate(rec.due) : 'không'));
        if (cu.st !== rec.st) doi.push(BTASK_ST[cu.st] + ' → ' + BTASK_ST[rec.st]);
        if ((cu.note || '') !== (rec.note || '')) doi.push('sửa chi tiết');
        if (doi.length) bHist(bid, 'Việc ' + bNhay(rec.title) + ': ' + doi.join(' · '), {taskId: rec.id, sec: rec.sec});
      }
      save();
      toast(isNew ? 'Đã giao việc' : 'Đã lưu');
      if (!isNew) setTimeout(() => btaskModal(rec.id), 200);
    },
    onDelete: isNew ? null : () => {
      if (!confirm('Xoá việc ' + bNhay(t.title) + '?')) return false;
      const rec = db.btasks.find(x => x.id === t.id); rec.deleted = true; stamp(rec);
      bHist(bid, 'Xoá việc ' + bNhay(t.title), {sec: t.sec});
      save(); closeAllModals(); render(); toast('Đã xoá việc');
    }
  });
}
/* Hộp một việc: trạng thái, chi tiết, trao đổi riêng của việc đó */
function btaskModal(id){
  const t = alive(db.btasks).find(x => x.id === id);
  if (!t) return;
  $$('#modals .modal[data-btask]').forEach(m => m.remove());
  const b = buildOf(t.buildId);
  const cm = alive(db.bnotes).filter(n => n.taskId === t.id).sort((a, c) => (a.at || '').localeCompare(c.at || ''));
  const tre = t.due && btaskOpen(t) ? -dayDiff(t.due) : 0;
  const body = `<div class="dim">${b ? esc(b.name) + ' · ' : ''}${BUILD_SECS[t.sec].icon} ${esc(BUILD_SECS[t.sec].label)}</div>
    <h3 style="margin:6px 0 4px">${esc(t.title)}</h3>
    <div class="dim">${t.whoName ? 'Giao cho <b>' + esc(t.whoName) + '</b>' : 'Chưa giao cho ai'}${t.due ? ' · hạn ' + esc(fmtDate(t.due)) + (tre > 0 ? ` <b class="bad">· trễ ${tre} ngày</b>` : '') : ''}${
      t.byName ? ' · ' + esc(t.byName) + ' tạo' : ''}</div>
    ${t.note ? `<div class="explain" style="margin-top:10px">${nlr(t.note, 'btasks', t, 'note')}</div>` : ''}
    <div class="chips" style="margin:12px 0">${Object.entries(BTASK_ST).map(([k, l]) =>
      `<button class="btn sm ${t.st === k ? 'pri' : ''}" data-act="btst" data-id="${t.id}|${k}">${k === 'done' ? '✅ ' : k === 'review' ? '👀 ' : ''}${esc(l)}</button>`).join('')}</div>
    <div class="sec sm">Trao đổi về việc này<span class="ln"></span></div>
    ${bNoteList(cm.slice().reverse())}
    <div class="bd-cmt" style="margin-top:10px"><textarea class="inp" id="bdTCmt" rows="2" placeholder="Hỏi, báo xong, gửi link ảnh…"></textarea>
      <button class="btn pri sm" data-act="bcmt" data-id="${t.buildId}|${t.id}">Gửi</button></div>`;
  const el = openModal('Việc', body, `<div class="btns end"><button class="btn sm" data-act="btaskedit" data-id="${t.id}">✎ Sửa việc</button>
      <div class="grow"></div><button class="btn sm" data-act="closem">Đóng</button></div>`, true);
  el.dataset.btask = t.id;
}
ACTIONS.bgorival = () => { closeAllModals(); go('rival'); };
ACTIONS.btaskedit = id => { const t = alive(db.btasks).find(x => x.id === id); if (t){ closeAllModals(); btaskForm(t.buildId, t.sec, t); } };
function btaskSet(tid, st){
  const t = db.btasks.find(x => x.id === tid && !x.deleted);
  if (!t || t.st === st) return;
  const cu = t.st;
  t.st = st; t.doneAt = st === 'done' ? today() : '';
  stamp(t);
  bHist(t.buildId, 'Việc ' + bNhay(t.title) + ': ' + BTASK_ST[cu] + ' → ' + BTASK_ST[st], {taskId: t.id, sec: t.sec});
  save(); render(); btaskModal(tid);
}
function bComment(id){
  const [bid, tid] = id.split('|');
  const el = document.getElementById(tid ? 'bdTCmt' : 'bdCmt');
  const text = el ? el.value.trim() : '';
  if (!text){ toast('Gõ nội dung trước đã'); return; }
  const t = tid ? alive(db.btasks).find(x => x.id === tid) : null;
  bNote(bid, 'cmt', text, {taskId: tid || '', sec: t ? t.sec : ''});
  save(); render();
  if (tid) btaskModal(tid);
}

/* ---- giá & phân loại ---- */
function bPriceEdit(bid){
  const b = buildOf(bid);
  if (!b) return;
  const coVon = may('cost'), von = (bcostOf(bid) || {}).von || {};
  const dong = v => `<tr data-vk="${esc(v.vk || '')}">
      <td><input class="inp sm" data-f="n" value="${esc(v.n || '')}" placeholder="90g · Combo 2 hộp"></td>
      <td><input class="inp sm" data-f="pb" data-sep="money" value="${v.pb ? v.pb.toLocaleString('vi-VN') : ''}" placeholder="giá gốc"></td>
      <td><input class="inp sm" data-f="p" data-sep="money" value="${v.p ? v.p.toLocaleString('vi-VN') : ''}" placeholder="giá bán"></td>
      ${coVon ? `<td><input class="inp sm" data-f="von" data-sep="money" value="${von[v.vk] ? (+von[v.vk]).toLocaleString('vi-VN') : ''}" placeholder="giá vốn"></td>` : ''}
      ${cmpOpts.length ? `<td><select class="inp sm" data-f="mk"><option value="">Tự đoán (cùng tên, không thì rẻ nhất)</option>${cmpOpts.map(o =>
        `<option value="${esc(o.k)}" ${v.mk === o.k ? 'selected' : ''}>${esc(cut(bCmpTen(o), 46))} · ${moneyShort(o.f)}</option>`).join('')}</select></td>` : ''}
      <td><button class="btn sm" data-x title="Bỏ phân loại này">×</button></td></tr>`;
  const cmpOpts = bCmpOpts(b);
  const min = bRefMin(b);
  const body = `<div class="explain">Giá gốc là giá gạch ngang, giá bán là giá sau giảm giá sản phẩm. Voucher shop tính riêng ở ô bên dưới.${
      min ? ' Đối thủ đã ghim rẻ nhất: <b>' + money(min) + '</b> sau voucher.' : ''}${coVon ? ' Giá vốn chỉ người có quyền Tính chi phí thấy, không ghi vào nhật ký.' : ''}</div>
    <div class="tblwrap"><table class="tbl sm bd-pe"><thead><tr><th>Phân loại</th><th>Giá gốc</th><th>Giá bán</th>${coVon ? '<th>Giá vốn</th>' : ''}${cmpOpts.length ? '<th>Đặt cạnh đối thủ</th>' : ''}<th></th></tr></thead>
      <tbody>${(b.vars.length ? b.vars : [{vk: uid()}]).map(dong).join('')}</tbody></table></div>
    <button class="btn sm" data-add style="margin-top:8px">+ Phân loại</button>
    <div class="form" style="margin-top:12px">
      <div class="fld half"><label>Voucher shop (%)${bShopList().length > 1 && bShopMain(b) ? ' — ' + esc(shopName(bShopMain(b))) : ''}</label><input class="inp" id="bdVp" type="number" min="0" max="90" step="0.5" value="${bV(b, bShopMain(b)) || ''}" placeholder="0"></div>
      <div class="fld"><label>Ghi chú về giá</label><textarea class="inp" id="bdPn" rows="2" placeholder="Vì sao chọn mức này, mốc giá sale…">${esc(b.priceNote || '')}</textarea></div>
    </div>`;
  const el = openModal('Giá & phân loại — ' + b.name, body, `<div class="btns end"><div class="grow"></div>
      <button class="btn sm" data-act="closem">Huỷ</button><button class="btn pri" data-save>Lưu</button></div>`, true);
  el.addEventListener('click', e => {
    if (e.target.closest('[data-add]')) el.querySelector('tbody').insertAdjacentHTML('beforeend', dong({vk: uid()}));
    const x = e.target.closest('[data-x]');
    if (x) x.closest('tr').remove();
    if (!e.target.closest('[data-save]')) return;
    const rows = [...el.querySelectorAll('tbody tr')].map(tr => {
      const g = f => { const i = tr.querySelector(`[data-f="${f}"]`); return i ? i.value : ''; };
      return {vk: tr.dataset.vk || uid(), n: g('n').trim(), pb: parseMoney(g('pb')), p: parseMoney(g('p')), von: parseMoney(g('von')), mk: g('mk')};
    }).filter(r => r.n || r.p || r.pb);
    const rec = db.builds.find(x => x.id === bid);
    const cu = new Map(rec.vars.map(v => [v.vk, v])), moi = new Set(rows.map(r => r.vk));
    const doi = [];
    rows.forEach(r => {
      const o = cu.get(r.vk);
      if (!o) return doi.push('thêm ' + bNhay(r.n) + ' giá bán ' + bTien(r.p) + (r.pb && r.pb !== r.p ? ' (gốc ' + bTien(r.pb) + ')' : ''));
      const ten = r.n || o.n;
      if (o.n !== r.n) doi.push('đổi tên ' + bNhay(o.n) + ' → ' + bNhay(r.n));
      if (o.p !== r.p) doi.push(ten + ': giá bán ' + bTien(o.p) + ' → ' + bTien(r.p));
      if (o.pb !== r.pb) doi.push(ten + ': giá gốc ' + bTien(o.pb) + ' → ' + bTien(r.pb));
      if ((o.mk || '') !== (r.mk || '')){ const c = cmpOpts.find(x => x.k === r.mk); doi.push(ten + ': đặt cạnh ' + (c ? bCmpTen(c) : 'đối thủ rẻ nhất')); }
    });
    rec.vars.filter(v => !moi.has(v.vk)).forEach(v => doi.push('bỏ ' + bNhay(v.n)));
    const vp = Math.max(0, Math.min(90, +(el.querySelector('#bdVp').value || 0)));
    const vm0 = bV(rec, bShopMain(rec));
    if (vp !== vm0) doi.push('voucher shop ' + vm0 + '% → ' + vp + '%');
    if (rec.vShop) delete rec.vShop[bShopMain(rec)];
    const pn = el.querySelector('#bdPn').value;
    if ((rec.priceNote || '') !== pn) doi.push('ghi chú giá ' + bNhay(pn));
    rec.vars = rows.map(r => Object.assign({vk: r.vk, n: r.n, pb: r.pb, p: r.p}, r.mk ? {mk: r.mk} : {}));
    if (ui.bThu[bid]) rows.forEach(r => { const cu0 = cu.get(r.vk); if (cu0 && cu0.p !== r.p) delete ui.bThu[bid][r.vk]; });
    rec.vPct = vp; rec.priceNote = pn;
    stamp(rec);
    if (coVon){
      let c = db.bcosts.find(x => x.buildId === bid && !x.deleted);
      const v2 = Object.fromEntries(rows.filter(r => r.von).map(r => [r.vk, r.von]));
      if (!c && Object.keys(v2).length){ c = stamp({buildId: bid, von: {}}); db.bcosts.push(c); }
      if (c && JSON.stringify(c.von || {}) !== JSON.stringify(v2)){ c.von = v2; stamp(c); }
    }
    if (doi.length) bHist(bid, 'Giá & phân loại: ' + doi.join(' · '), {sec: 'price'});
    save(); closeModal(); render(); toast('Đã lưu giá & phân loại');
  });
}

/* ---- chính sách ---- */
function bPolEdit(bid){
  const b = buildOf(bid);
  if (!b) return;
  const vals = {}; BUILD_POL.forEach(x => vals['pol.' + x.k] = b.pol[x.k] || '');
  formModal({
    title: 'Chính sách — ' + b.name, values: vals, wide: true,
    extra: `<div class="explain">Ghi phương án mình định làm. Mỗi lần đổi, nhật ký giữ lại câu cũ và câu mới để biết vì sao đã đổi.</div>`,
    fields: BUILD_POL.map(x => ({k: 'pol.' + x.k, l: x.l, t: 'textarea', rows: 2, ph: x.ph})),
    onSave(v){
      const rec = db.builds.find(x => x.id === bid);
      const doi = [];
      BUILD_POL.forEach(x => {
        const moi = String(v['pol.' + x.k] ?? '').trim(), cu = String(rec.pol[x.k] || '').trim();
        if (moi !== cu) doi.push(x.l + ': ' + (cu ? bNhay(cu) + ' → ' : '') + bNhay(moi));
        rec.pol[x.k] = moi;
      });
      stamp(rec);
      if (doi.length) bHist(bid, 'Chính sách — ' + doi.join(' · '), {sec: 'pol'});
      save(); toast('Đã lưu chính sách');
    }
  });
}

/* ---- ảnh ---- */
/* Thu ảnh về cạnh dài 1600px, nén JPEG ngay trên máy. Ảnh PNG trong suốt được
   lót nền trắng — ảnh sản phẩm Shopee vốn là nền trắng. */
async function bShrink(file){
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('không đọc được ảnh ' + file.name)); i.src = url; });
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
    return {data: c.toDataURL('image/jpeg', 0.86), w, h};
  } finally { URL.revokeObjectURL(url); }
}
let bUpBusy = false;
async function bUpload(bid, files){
  files = [...(files || [])].filter(f => /^image\//.test(f.type));
  if (!files.length) return toast('Không có ảnh nào (chỉ nhận JPEG, PNG, WEBP)');
  if (bUpBusy) return toast('Đang tải ảnh khác lên, chờ chút');
  bUpBusy = true;
  const st = m => { const e = document.getElementById('bdUpSt'); if (e) e.textContent = m; };
  let ok = 0; const loi = [];
  for (const [i, f] of files.entries()){
    st('Đang tải ' + (i + 1) + '/' + files.length + '…');
    try {
      const z = await bShrink(f);
      const r = await Server.bimgUp(bid, z.data);
      const coBia = bimgsOf(bid).some(x => x.slot === 'bia');
      db.bimgs.push(stamp({id: r.id, buildId: bid, slot: coBia ? 'phu' : 'bia', st: 'nhap',
        cap: f.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 80), note: '', w: z.w, h: z.h, size: r.size, byName: bWho(), order: Date.now() + i}));
      ok++;
    } catch(e){ loi.push(f.name + ': ' + (e.message || e)); }
  }
  bUpBusy = false;
  if (ok) bHist(bid, 'Tải lên ' + ok + ' ảnh', {sec: 'img'});
  save(); render();
  toast(ok ? 'Đã tải lên ' + ok + ' ảnh' + (loi.length ? ' · ' + loi.length + ' ảnh lỗi: ' + loi[0] : '') : 'Không tải được: ' + loi[0]);
}
function bImgModal(id){
  const i = alive(db.bimgs).find(x => x.id === id);
  if (!i) return;
  $$('#modals .modal[data-bimg]').forEach(m => m.remove());
  const xoaDuoc = isOwner() || i.byName === bWho();
  const body = `<div class="bd-ibig"><a href="${esc(Server.imgUrl(i.id))}" target="_blank" rel="noopener"><img src="${esc(Server.imgUrl(i.id))}" alt=""></a></div>
    <div class="dim" style="margin:6px 0">${esc(i.byName || '?')} tải lên · ${esc(fmtDate(String(i.updatedAt).slice(0, 10)))}${i.w ? ' · ' + i.w + '×' + i.h : ''}${i.size ? ' · ' + Math.round(i.size / 1024) + ' KB' : ''}</div>
    <div class="chips" style="margin:8px 0">${Object.entries(BIMG_ST).map(([k, l]) =>
      `<button class="btn sm ${i.st === k ? 'pri' : ''}" data-act="bist" data-id="${i.id}|${k}">${k === 'ok' ? '✅ ' : k === 'sua' ? '✏️ ' : ''}${esc(l)}</button>`).join('')}</div>
    <div class="form">
      <div class="fld half"><label>Vị trí</label><select class="inp" id="bdISl">${Object.entries(BIMG_SLOTS).map(([k, l]) => `<option value="${k}" ${i.slot === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div class="fld half"><label>Thứ tự</label><input class="inp" id="bdIOr" type="number" value="${Math.round((i.order || 0) % 1000)}" placeholder="0"></div>
      <div class="fld"><label>Chú thích</label><input class="inp" id="bdICap" value="${esc(i.cap || '')}"></div>
      <div class="fld"><label>Cần sửa gì / nhận xét</label><textarea class="inp" id="bdINote" rows="2" placeholder="Chữ to hơn, đổi nền trắng… (ghi trước rồi bấm Cần sửa)">${esc(i.note || '')}</textarea></div>
    </div>`;
  const el = openModal('Ảnh — ' + BIMG_SLOTS[i.slot], body, `<div class="btns end">${xoaDuoc ? '<button class="btn sm dngr" data-del>Xoá ảnh</button>' : ''}
      <div class="grow"></div><button class="btn sm" data-act="closem">Đóng</button><button class="btn pri" data-save>Lưu</button></div>`, true);
  el.dataset.bimg = i.id;
  el.addEventListener('click', async e => {
    if (e.target.closest('[data-save]')){
      const rec = db.bimgs.find(x => x.id === id);
      const sl = el.querySelector('#bdISl').value, cap = el.querySelector('#bdICap').value.trim(), nt = el.querySelector('#bdINote').value.trim();
      const or = +el.querySelector('#bdIOr').value || 0;
      const doi = [];
      if (rec.slot !== sl) doi.push('chuyển ' + BIMG_SLOTS[rec.slot] + ' → ' + BIMG_SLOTS[sl]);
      if ((rec.note || '') !== nt) doi.push('nhận xét ' + bNhay(nt));
      Object.assign(rec, {slot: sl, cap, note: nt, order: or});
      stamp(rec);
      if (doi.length) bHist(rec.buildId, 'Ảnh ' + bNhay(cap || rec.id) + ': ' + doi.join(' · '), {sec: 'img'});
      save(); closeModal(); render();
    }
    if (e.target.closest('[data-del]')){
      if (!confirm('Xoá ảnh này? Không lấy lại được.')) return;
      try { await Server.bimgDel(id); } catch(err){ return toast('Không xoá được trên máy chủ: ' + (err.message || err)); }
      const rec = db.bimgs.find(x => x.id === id); rec.deleted = true; stamp(rec);
      bHist(rec.buildId, 'Xoá ảnh ' + bNhay(rec.cap || BIMG_SLOTS[rec.slot]), {sec: 'img'});
      save(); closeModal(); render(); toast('Đã xoá ảnh');
    }
  });
}
function bImgSet(id, st){
  const rec = db.bimgs.find(x => x.id === id && !x.deleted);
  if (!rec || rec.st === st) return;
  const nt = (document.getElementById('bdINote') || {}).value;
  if (nt !== undefined) rec.note = String(nt).trim();
  if (st === 'sua' && !rec.note){ toast('Ghi cần sửa gì vào ô nhận xét trước đã'); return; }
  const cu = rec.st;
  rec.st = st; stamp(rec);
  bHist(rec.buildId, 'Ảnh ' + bNhay(rec.cap || BIMG_SLOTS[rec.slot]) + ' (' + BIMG_SLOTS[rec.slot].toLowerCase() + '): ' + BIMG_ST[cu] + ' → ' + BIMG_ST[st] +
        (st === 'sua' && rec.note ? ' — ' + bNhay(rec.note) : ''), {sec: 'img'});
  save(); render(); bImgModal(id);
}

/* ---- ghim đối thủ ---- */
function bPinPick(){
  const x = rvPinSnap;
  if (!x) return;
  const mo = builds().filter(b => b.st === 'dang');
  const body = `<div class="dim" style="margin-bottom:10px">Ghim <b>${esc(x.shop)}</b> — ${esc(cut(x.n, 80))} làm mốc so cho bảng nào?</div>
    <div class="alerts">${mo.map(b => { const co = (b.refs || []).some(r => r.id === x.id);
      return `<div class="al al-info" ${co ? '' : `data-act="bpinto" data-id="${b.id}"`} style="${co ? 'opacity:.55' : ''}"><span class="al-dot"></span>
        <div class="grow"><div class="al-t">${esc(b.name)}</div><div class="al-s">${co ? 'đã ghim sản phẩm này rồi' : (b.refs || []).length + ' đối thủ đang ghim'}</div></div>${co ? '' : '<span class="al-go">›</span>'}</div>`; }).join('')}
      <div class="al al-ok" data-act="bpinto" data-id="__new"><span class="al-dot"></span><div class="grow"><div class="al-t">+ Tạo bảng mới với sản phẩm này</div></div><span class="al-go">›</span></div></div>`;
  openModal('📌 Ghim vào bảng xây dựng', body, '', false);
}
function bPinTo(bid){
  const x = rvPinSnap;
  if (!x) return;
  closeAllModals();
  if (bid === '__new') return buildForm(null, {refs: [x], name: '', goal: 'Dựng theo ' + x.shop + ' — ' + cut(x.n, 80)});
  const b = db.builds.find(y => y.id === bid && !y.deleted);
  if (!b) return;
  if ((b.refs || []).some(r => r.id === x.id)) return toast('Bảng này đã ghim sản phẩm đó rồi');
  b.refs = (b.refs || []).concat([x]); stamp(b);
  bHist(bid, 'Ghim đối thủ ' + x.shop + ' — ' + cut(x.n, 70) + (x.gc ? ' (giá cuối ' + money(x.gc) + ')' : ''));
  save(); toast('Đã ghim vào "' + b.name + '"');
  ui.bTab = 'all'; go('build', bid);
}
function bPinAdd(bid){
  formModal({
    title: 'Ghim thêm đối thủ', values: {}, wide: true, saveLabel: 'Ghim',
    extra: `<div class="explain">Cách đầy đủ nhất: mở <b>Theo dõi đối thủ</b>, bấm một sản phẩm → <b>📌 Ghim vào bảng xây dựng</b> — ghim kèm ảnh,
      từng phân loại, voucher và doanh số. ${may('rival') ? '<button class="btn sm" data-act="bgorival" style="margin-left:6px">Mở Theo dõi đối thủ</button>' : ''}
      <br>Sản phẩm không có trong đó thì dán link và giá vào đây.</div>`,
    fields: [
      {k:'n', l:'Tên sản phẩm', t:'text', req:true},
      {k:'shop', l:'Gian hàng', t:'text', half:true},
      {k:'gc', l:'Giá cuối khách trả', t:'money', half:true},
      {k:'url', l:'Link Shopee', t:'text', ph:'https://shopee.vn/…'}
    ],
    onSave(v){
      if (!String(v.n || '').trim()){ toast('Ghi tên sản phẩm'); return false; }
      const b = db.builds.find(y => y.id === bid && !y.deleted);
      const r = {id: 'm' + uid(), n: v.n.trim(), shop: (v.shop || '').trim(), url: /^https:\/\//.test(v.url || '') ? v.url.trim() : '',
                 gc: parseMoney(v.gc), p: parseMoney(v.gc), models: [], imgs: [], vouchers: [], tags: [], manual: true, at: today()};
      b.refs = (b.refs || []).concat([r]); stamp(b);
      bHist(bid, 'Ghim đối thủ (gõ tay) ' + (r.shop ? r.shop + ' — ' : '') + cut(r.n, 70));
      save(); toast('Đã ghim');
    }
  });
}
function bRefModal(bid, rid){
  const b = buildOf(bid), r = b && (b.refs || []).find(x => x.id === rid);
  if (!r) return;
  const ds = (r.imgs || []).length ? r.imgs : r.img ? [r.img] : [];
  const body = `${ds.length ? `<div class="bd-rimgs">${ds.map(u => `<a href="${esc(rvImg(u))}" target="_blank" rel="noopener noreferrer"><img src="${esc(rvImg(u, 'tn'))}" alt="" referrerpolicy="no-referrer"></a>`).join('')}</div>` : ''}
    <div style="margin-top:10px"><b>${esc(r.n)}</b></div>
    <div class="dim">${esc(r.shop || '')}${r.mall ? ' · Mall' : ''}${r.created ? ' · lên kệ ' + esc(fmtDate(r.created)) : ''} · ghim ngày ${esc(fmtDate(r.at))}</div>
    <div style="margin-top:8px">${r.gc ? `Giá cuối <b>${money(r.gc)}</b>${r.gpb ? ' (gốc ' + money(r.gpb) + ')' : ''} · ` : ''}${r.p ? 'giá bán ' + money(r.p) : ''}${
      r.r ? ' · DS kỳ ' + moneyShort(r.r) + ' · ' + (r.o || 0).toLocaleString('vi-VN') + ' lượt' : ''}${r.ra ? ' · ' + r.ra.toFixed(1) + '★ ' + (r.rc || 0).toLocaleString('vi-VN') : ''}</div>
    ${(r.tags || []).length ? `<div class="chips" style="margin-top:8px">${r.tags.map(t => `<span class="chip warn">${esc(t)}</span>`).join('')}</div>` : ''}
    ${(r.vouchers || []).length ? `<ul class="bd-ul">${r.vouchers.map(v => `<li>🎟 ${esc(v)}</li>`).join('')}</ul>` : ''}
    ${r.manual ? '' : r.dAt ? rvDescHtml({date: r.dAt, dimgs: r.dimgs || [], desc: r.desc || ''})
      : `<div class="dim" style="margin-top:10px">Chưa có mô tả của sản phẩm này (chữ và ảnh chèn trong mô tả) — có sau khi tác vụ quét đọc lại trang Shopee của nó.</div>`}
    ${(r.models || []).length ? `<div class="sec sm">${r.models.length} phân loại<span class="ln"></span></div>
      <div class="tblwrap"><table class="tbl sm"><thead><tr><th>Phân loại</th><th class="r">Giá bán</th><th class="r">Giá cuối</th></tr></thead><tbody>${
      r.models.map(m => `<tr><td>${esc(m.n || '—')}</td><td class="r">${money(m.p)}</td><td class="r"><b>${m.f ? money(m.f) : '—'}</b></td></tr>`).join('')}</tbody></table></div>` : ''}`;
  openModal('Đối thủ làm mốc', body, `<div class="btns end"><button class="btn sm dngr" data-act="bunpin" data-id="${bid}|${esc(rid)}">Bỏ ghim</button>
    <div class="grow"></div>${r.manual ? '' : `<button class="btn sm" data-act="brefdesc" data-id="${bid}" title="Lấy chữ và ảnh mô tả mới nhất mà tác vụ quét đã đọc">↻ Mô tả mới nhất</button>`}
    ${ds.length || (r.dimgs || []).length ? `<button class="btn sm" data-act="dzip" data-id="ref|${bid}|${esc(rid)}">⬇ Tải hết ảnh (zip)</button>` : ''}
    ${r.url ? `<a class="btn sm" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Mở trên Shopee ↗</a>` : ''}
    <button class="btn sm" data-act="closem">Đóng</button></div>`, true);
}
/* Điền mô tả (chữ + ảnh) vào các đối thủ đã ghim. Ghim trước khi có mô tả (hay
   ghim lúc tác vụ chưa đọc) thì lần mở bảng sau tự bù — mỗi bảng hỏi máy chủ
   một lần mỗi phiên; bấm "↻ Mô tả mới nhất" thì hỏi lại cả những cái đã có. */
const bDescHoi = new Set();
async function bRefFill(bid, lai){
  const b0 = buildOf(bid);
  const can = ((b0 && b0.refs) || []).filter(r => !r.manual && /^\d+$/.test(String(r.id)) && (lai || !r.dAt));
  if (!can.length){ if (lai) toast('Bảng này không có đối thủ nào ghim từ Shopee.'); return; }
  bDescHoi.add(bid);
  try { await loadDescs(can.map(r => r.id), true); }
  catch(e){ if (lai) toast('Không tải được mô tả: ' + (e.message || e)); return; }
  const b = db.builds.find(y => y.id === bid && !y.deleted);
  if (!b) return;
  let n = 0, co = 0;
  (b.refs || []).forEach(r => {
    const d = can.some(x => x.id === r.id) ? rv.desc[String(r.id)] : null;
    if (!d) return;
    co++;
    const dimgs = (d.dimgs || []).slice(0, 40), desc = String(d.desc || '').slice(0, 4000);
    if (r.dAt === d.date && (r.dimgs || []).join() === dimgs.join() && (r.desc || '') === desc) return;
    Object.assign(r, {dimgs, desc, dAt: d.date}); n++;
  });
  if (n){ touch(b); save(); }
  if (lai) toast(n ? 'Đã cập nhật mô tả của ' + n + ' đối thủ' : co ? 'Mô tả vẫn như lần lấy trước' : 'Tác vụ quét chưa đọc mô tả của đối thủ nào trong bảng — đợi lần quét Shopee tới');
  if (n || lai){
    const m = document.querySelector('.modal [data-act="bunpin"]');
    if (m && lai){ const [x, y] = m.dataset.id.split('|'); closeAllModals(); bRefModal(x, y); }
    render();
  }
}
function bRefFillAuto(b){
  if (!b || bDescHoi.has(b.id) || !(window.Server && Server.authed())) return;
  if (!(b.refs || []).some(r => !r.manual && /^\d+$/.test(String(r.id)) && !r.dAt)) return;
  bDescHoi.add(b.id);
  setTimeout(() => bRefFill(b.id), 50);
}
function bUnpin(bid, rid){
  const b = db.builds.find(y => y.id === bid && !y.deleted), r = b && (b.refs || []).find(x => x.id === rid);
  if (!r || !confirm('Bỏ ghim ' + (r.shop ? r.shop + ' — ' : '') + cut(r.n, 60) + '?')) return;
  b.refs = b.refs.filter(x => x.id !== rid); stamp(b);
  (b.vars || []).forEach(v => { if (v.mk && v.mk.split('|')[0] === rid) delete v.mk; });
  bHist(bid, 'Bỏ ghim đối thủ ' + (r.shop ? r.shop + ' — ' : '') + cut(r.n, 70));
  save(); closeAllModals(); render();
}

/* Ghim nhiều đối thủ một lần, chọn ngay trong bảng: mọi sản phẩm bán chạy và
   mới lên kệ của các gian hàng đang theo dõi (lần quét gần nhất), cộng sản
   phẩm của lần quét gần nhất của MỌI từ khoá chính + từ khoá sản phẩm. Mỗi sản
   phẩm được chụp lại kèm ảnh, phân loại, voucher của lần đọc trang Shopee mới
   nhất — như nút 📌 ở Theo dõi đối thủ. Một sản phẩm có thể nằm ở nhiều nguồn
   (vừa bán chạy ở shop, vừa top một từ khoá) — gộp làm một, giữ đủ các nguồn
   để lọc. */
async function loadRivalLatest(){
  if (rv.latest && Date.now() - rv.latest.luc < 10 * 60e3) return;
  try {
    const r = await Server.rivalLatest();
    rv.latest = {luc: Date.now(), kws: r.kws || []};
    /* chỉ bù bản chụp còn thiếu — rv.sp đã có thì đang giữ cả lịch sử để so */
    Object.entries(r.sp || {}).forEach(([id, ds]) => { if (!rv.sp[id]) rv.sp[id] = ds; });
  } catch(e){ toast('Không tải được sản phẩm của các từ khoá: ' + (e.message || e)); }
}
function bPinCands(){
  const out = new Map();
  const them = (x, nguon, nhom, hang) => {
    if (!x || !x.id) return;
    const n = {ten: nguon, nhom, hang: hang || 0};
    const cu = out.get(x.id);
    if (cu){ if (!cu.nguons.some(z => z.ten === nguon)) cu.nguons.push(n); return; }
    out.set(x.id, Object.assign({}, x, {nguons: [n]}));
  };
  rvShops().forEach(sh => {
    const d = (sh.deep || [])[0], c = (sh.scans || [])[0];
    (d ? d.items : c ? c.top : []).forEach((x, i) => them(x, 'Shop ' + sh.name, 'shop', i + 1));
    if (c) c.new.forEach(x => them(x, 'Shop ' + sh.name + ' · mới lên kệ', 'shop'));
  });
  ((rv.latest && rv.latest.kws) || []).forEach(k =>
    (k.items || []).forEach((x, i) => them(x, '“' + k.kw + '”', k.kind === 'sp' ? 'kwsp' : k.kind === 'brand' ? 'kwbrand' : 'kw', i + 1)));
  return [...out.values()];
}
async function bPinMany(bid){
  const b = buildOf(bid);
  if (!b) return;
  toast('Đang tải danh sách đối thủ…');
  await Promise.all([rvShops().length || rv.shBusy ? null : loadRivalShops(), loadRivalLatest()]);
  const ds = bPinCands();
  if (!ds.length) return bPinAdd(bid);
  const da = new Set((b.refs || []).map(r => r.id)), chon = new Set();
  /* nguồn để lọc: cả nhóm (mọi gian hàng / mọi từ khoá chính / mọi từ khoá SP) hoặc từng nguồn */
  const NHOM = {shop: 'Gian hàng đối thủ', kw: 'Từ khoá chính', kwbrand: 'Từ khoá tên hãng', kwsp: 'Từ khoá tên sản phẩm'};
  const ten = new Map();
  ds.forEach(x => x.nguons.forEach(n => { const t = n.ten.replace(/ · mới lên kệ$/, ''); if (!ten.has(t)) ten.set(t, n.nhom); }));
  const dem = f => ds.filter(f).length;
  const opts = Object.entries(NHOM).filter(([k]) => [...ten.values()].includes(k)).map(([k, l]) =>
    `<optgroup label="${esc(l)}"><option value="g:${k}">Mọi ${esc(l.toLowerCase())} (${dem(x => x.nguons.some(n => n.nhom === k))})</option>${
      [...ten.entries()].filter(([, g]) => g === k).map(([t]) => `<option value="t:${esc(t)}">${esc(t)}</option>`).join('')}</optgroup>`).join('');
  let q = '', ng = '';
  const body = `<div class="bd-pkt"><input class="inp" id="bdPkQ" placeholder="Tìm tên sản phẩm, tên shop…">
      <select class="inp" id="bdPkN" style="max-width:260px"><option value="">Mọi nguồn (${ds.length})</option>${opts}</select></div>
    <div class="dim" style="margin-top:6px">Bấm để chọn nhiều sản phẩm. Gian hàng: lần quét gần nhất (top bán chạy + mới lên kệ);
      từ khoá: lần quét gần nhất của từng từ khoá. Sản phẩm đã ghim vào bảng này thì mờ đi.</div>
    <div class="bd-pk" id="bdPk"></div>`;
  const el = openModal('📌 Ghim đối thủ vào "' + cut(b.name, 40) + '"', body, `<div class="btns end">
      <button class="btn sm" data-tay>Gõ tay sản phẩm khác</button><div class="grow"></div>
      <button class="btn sm" data-act="closem">Huỷ</button><button class="btn pri" data-ok disabled>Ghim</button></div>`, true);
  const hop = x => !ng || (ng.startsWith('g:') ? x.nguons.some(n => n.nhom === ng.slice(2))
                                                : x.nguons.some(n => n.ten.replace(/ · mới lên kệ$/, '') === ng.slice(2)));
  const ve = () => {
    const nq = norm(q);
    const g = ds.filter(x => hop(x) && (!nq || norm(x.n + ' ' + x.shop).includes(nq)))
      .sort((a, c) => (da.has(a.id) - da.has(c.id)) || (c.r || 0) - (a.r || 0)).slice(0, 200);
    el.querySelector('#bdPk').innerHTML = g.length ? g.map(x => {
      const sp = (rv.sp[x.id] || [])[0], sum = rvSpSum(sp), gc = sum && sum.re ? sum.re.f : 0;
      const n0 = x.nguons[0];
      return `<div class="bd-pkr ${da.has(x.id) ? 'da' : chon.has(x.id) ? 'on' : ''}" data-id="${esc(x.id)}">
        <input type="checkbox" ${da.has(x.id) || chon.has(x.id) ? 'checked' : ''} ${da.has(x.id) ? 'disabled' : ''} tabindex="-1">
        ${x.img ? `<img src="${esc(rvImg(x.img, 'tn'))}" alt="" referrerpolicy="no-referrer" loading="lazy">` : '<span class="rv-noimg"></span>'}
        <div class="grow"><div class="rv-n">${esc(x.n)}</div>
          <div class="dim">${esc(x.shop || '')} · ${esc(n0.ten)}${n0.hang ? ' hạng ' + n0.hang : ''}${
            x.nguons.length > 1 ? ` <span title="${esc(x.nguons.map(n => n.ten + (n.hang ? ' hạng ' + n.hang : '')).join('\n'))}">+${x.nguons.length - 1} nguồn</span>` : ''}${
            x.r ? ' · DS kỳ ' + moneyShort(x.r) : ''}</div>
          <div>${gc ? `<b>${money(gc)}</b> <span class="dim">sau voucher${sum.n > 1 ? ' · ' + sum.n + ' phân loại' : ''}</span>` : `<b>${money(x.p)}</b> <span class="dim">giá bán${sp ? '' : ' · chưa đọc trang Shopee'}</span>`}${
            da.has(x.id) ? ' · <span class="dim">đã ghim</span>' : ''}</div></div></div>`; }).join('')
      : '<div class="dim">Không có sản phẩm nào khớp.</div>';
    const n = chon.size, ok = el.querySelector('[data-ok]');
    ok.disabled = !n; ok.textContent = n ? 'Ghim ' + n + ' sản phẩm' : 'Ghim';
  };
  ve();
  el.querySelector('#bdPkQ').addEventListener('input', e => { q = e.target.value; ve(); });
  el.querySelector('#bdPkN').addEventListener('change', e => { ng = e.target.value; ve(); });
  el.addEventListener('click', e => {
    const r = e.target.closest('.bd-pkr');
    if (r && !da.has(r.dataset.id)){ const id = r.dataset.id; chon.has(id) ? chon.delete(id) : chon.add(id); ve(); return; }
    if (e.target.closest('[data-tay]')){ closeModal(); bPinAdd(bid); return; }
    if (!e.target.closest('[data-ok]') || !chon.size) return;
    const rec = db.builds.find(y => y.id === bid && !y.deleted);
    if (!rec) return;
    const moi = ds.filter(x => chon.has(x.id)).map(x => { const sp = (rv.sp[x.id] || [])[0] || null; return bRefFrom(x, sp, rvSpSum(sp)); }).filter(Boolean);
    rec.refs = (rec.refs || []).concat(moi); stamp(rec);
    bHist(bid, 'Ghim ' + moi.length + ' đối thủ: ' + moi.map(r => r.shop + ' — ' + cut(r.n, 40) + (r.gc ? ' (' + moneyShort(r.gc) + ')' : '')).join(' · '));
    save(); closeModal(); render(); toast('Đã ghim ' + moi.length + ' đối thủ');
  });
}

/* ---- thử giá với ROAS thực tế ---- */
function bRoasSet(bid, k, x){
  if (!may('cost')) return;
  let c = db.bcosts.find(y => y.buildId === bid && !y.deleted);
  if (!c){ c = stamp({buildId: bid, von: {}}); db.bcosts.push(c); }
  const rs = k.startsWith('sp:') ? {k: 'sp', pid: k.slice(3)} : k === 'shop' ? {k: 'shop'} : {k: 'tay', x: x != null ? x : ((c.rs || {}).x || 0)};
  c.rs = rs; stamp(c);
  save(); render();
}
function bThuKhop(id){
  const [bid, vk] = id.split('|'), b = buildOf(bid), v = b && b.vars.find(z => z.vk === vk), cm = v && bCmp(b, v);
  if (!cm) return;
  const vp = bV(b, bThuShop(b)), p = bGiaKhop(cm.f, vp);
  if (!p) return toast('Mốc đối thủ quá thấp');
  (ui.bThu[bid] = ui.bThu[bid] || {})[vk] = p;
  render();
  toast('Giá thử ' + money(p) + ' → sau voucher ' + money(bGiaSau(p, vp)) + ' (mốc ' + money(cm.f) + ')');
}
function bThuApply(bid){
  const t = ui.bThu[bid] || {}, rec = db.builds.find(y => y.id === bid && !y.deleted);
  if (!rec) return;
  const doi = [];
  rec.vars.forEach(v => { if (t[v.vk] && t[v.vk] !== v.p){ doi.push((v.n || '(không tên)') + ': giá bán ' + bTien(v.p) + ' → ' + bTien(t[v.vk])); v.p = t[v.vk]; } });
  if (!doi.length) return toast('Giá thử trùng giá đang lưu');
  stamp(rec);
  bHist(bid, 'Giá & phân loại (từ bảng thử giá): ' + doi.join(' · '), {sec: 'price'});
  delete ui.bThu[bid];
  save(); render(); toast('Đã áp dụng ' + doi.length + ' giá mới');
}
/* Voucher shop % của một gian hàng trong bảng. Gian hàng chính → b.vPct. */
function bVShopSet(id, val){
  const [bid, sid] = id.split('|'), rec = db.builds.find(y => y.id === bid && !y.deleted);
  if (!rec) return;
  const v = Math.max(0, Math.min(90, +String(val).replace(',', '.') || 0)), cu = bV(rec, sid);
  if (v === cu) return;
  if (sid === bShopMain(rec) || !sid){ rec.vPct = v; if (rec.vShop) delete rec.vShop[sid]; }
  else rec.vShop = Object.assign({}, rec.vShop || {}, {[sid]: v});
  stamp(rec);
  bHist(bid, 'Voucher shop' + (sid ? ' ở ' + shopName(sid) : '') + ': ' + cu + '% → ' + v + '%', {sec: 'price'});
  save(); render();
}
/* Gõ giá thử: tính lại đúng hàng đó và dòng tóm tắt, không vẽ lại cả trang
   (vẽ lại thì mất con trỏ trong ô đang gõ). */
document.addEventListener('input', e => {
  const el = e.target.closest && e.target.closest('[data-bthu]');
  if (!el) return;
  const [bid, vk] = el.dataset.bthu.split('|'), b = buildOf(bid), v = b && b.vars.find(z => z.vk === vk);
  if (!v) return;
  const g = parseMoney(el.value);
  ui.bThu[bid] = ui.bThu[bid] || {};
  if (g && g !== v.p) ui.bThu[bid][vk] = g; else delete ui.bThu[bid][vk];
  el.classList.toggle('doi', !!ui.bThu[bid][vk]);
  const sid = bThuShop(b), R = bRoasSrc(b, sid), Rx = R && R.x > 0 ? R.x : 0, von = ((bcostOf(bid) || {}).von) || {};
  const o = bThuOut(b, v, g, von[vk], Rx, sid), tr = el.closest('tr');
  Object.entries(o).forEach(([k, html]) => { const td = tr.querySelector(`[data-c="${k}"]`); if (td) td.innerHTML = html; });
  const s = document.getElementById('bdThuSum');
  if (s) s.innerHTML = bThuSum(b, Rx, sid);
  const c = document.getElementById('bdShCmp');
  if (c) c.innerHTML = bShopCmp(b);
});

/* Tải ảnh: nút, kéo thả vào ô, dán từ bộ nhớ tạm khi đang ở thẻ Hình ảnh */
document.addEventListener('change', e => {
  if (e.target && e.target.id === 'bdFile'){
    const z = document.getElementById('bdDrop');
    if (z) bUpload(z.dataset.bid, e.target.files);
    e.target.value = '';
  }
});
document.addEventListener('dragover', e => { const z = e.target.closest && e.target.closest('#bdDrop'); if (z){ e.preventDefault(); z.classList.add('on'); } });
document.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('#bdDrop'); if (z) z.classList.remove('on'); });
document.addEventListener('drop', e => {
  const z = e.target.closest && e.target.closest('#bdDrop');
  if (!z) return;
  e.preventDefault(); z.classList.remove('on');
  bUpload(z.dataset.bid, e.dataTransfer.files);
});
document.addEventListener('paste', e => {
  const z = document.getElementById('bdDrop');
  if (!z || route.page !== 'build' || ui.bTab !== 'img') return;
  if (e.target.closest && e.target.closest('input,textarea')) return;
  const fs = [...((e.clipboardData && e.clipboardData.files) || [])].filter(f => /^image\//.test(f.type));
  if (!fs.length) return;
  e.preventDefault();
  bUpload(z.dataset.bid, fs);
});

/* ============================================================
   💬 TIN KHÁCH CẦN XỬ LÝ
   Bot chat CSKH (sapo-chatbot trên VPS) tự trả lời tin chào; tin nào cần
   người thì bot đẩy vào đây kèm bản nháp AI. Bấm 📤 Gửi = nhờ bot gửi câu
   trong ô (bot hỏi Hub ~20 giây/lần). Dữ liệu ở máy chủ — chat_list/chat_act.
   ============================================================ */
const SAPO_CHAT = 'https://waxshop.mysapo.net/admin/apps/social-channel/social/all';
const cx = {items:[], botAt:'', err:'', luc:0, busy:false, nhap:{}, dang:{},
            day:[], dayVer:0, dayBot:-1, dayMo:'', dayNhap:{hoi:'', dap:''}};   /* 🎓 dayMo: conv đang mở ô dạy ('moi' = ô trống ở tab Đã dạy) */
function ensureChat(){
  if (!window.Server || !Server.authed() || !may('chat')) return;
  if (!cx.busy && (!cx.luc || Date.now() - cx.luc > 25e3)) loadChat();
}
async function loadChat(r){
  cx.busy = true; cx.luc = Date.now();
  try { r = r || await Server.chatList(); cx.items = r.items || []; cx.botAt = r.botAt || ''; cx.err = '';
        cx.day = r.day || []; cx.dayVer = r.dayVer || 0; cx.dayBot = r.dayBot == null ? -1 : r.dayBot; }
  catch(e){ cx.err = e.message || 'lỗi không rõ'; }
  cx.busy = false;
  if (route.page === 'chat') renderNen();
}
/* Đang ở trang thì tự hỏi lại mỗi 30 giây — có lệnh đang chờ bot gửi thì 8 giây */
setInterval(() => {
  if (route.page !== 'chat' || document.hidden || cx.busy) return;
  const cho = cx.items.some(x => x.lenh && x.lenh.trang === 'cho');
  if (Date.now() - cx.luc > (cho ? 8e3 : 30e3)) loadChat();
}, 4e3);
document.addEventListener('input', e => {
  const el = e.target;
  if (el && el.matches && el.matches('textarea[data-cx]')) cx.nhap[el.dataset.cx] = el.value;
  if (el && el.matches && el.matches('textarea[data-cxd]')) cx.dayNhap[el.dataset.cxd] = el.value;
});
const cxGio = t => {
  if (!t) return '';
  const ms = typeof t === 'number' ? t : Date.parse(t);
  if (!ms) return '';
  const p = Math.round((Date.now() - ms) / 6e4);
  const tg = new Date(ms).toLocaleString('vi-VN', {hour:'2-digit', minute:'2-digit', day:'2-digit', month:'2-digit'});
  if (p < 1) return 'vừa xong';
  if (p < 60) return p + ' phút trước';
  if (p < 24 * 60) return Math.round(p / 60) + ' giờ trước · ' + tg;
  return tg;
};
const CX_NHAN = {gui_bao:'📣 Cần bạn biết', chuyen_ban:'🚨 Chuyển bạn', tu_gui:'💬 Bản nháp', bo_qua:'⏭'};

function viewChat(){
  if (!window.Server || !Server.authed())
    return emptyBox('Mục này cần máy chủ', 'Tin khách lưu trên máy chủ — đăng nhập rồi mở lại.');
  const tab = ['cho','theo','xong','day'].includes(ui.cxTab) ? ui.cxTab : 'cho';
  const dem = t => cx.items.filter(x => x.trang === t).length;
  /* Chờ trả lời: ai đợi lâu nhất lên đầu. Cần theo dõi: mới nhất lên đầu — việc cũ hai tuần
     đứng đầu danh sách thì việc hôm nay không ai thấy. */
  const tatCa = cx.items.filter(x => x.trang === tab)
    .sort((a, b) => tab === 'xong' ? String(b.xong_at).localeCompare(String(a.xong_at)) : tab === 'theo' ? (b.tKhach || 0) - (a.tKhach || 0) : (a.tKhach || 0) - (b.tKhach || 0));
  const k = norm(ui.cxQ || ''), loc = tab === 'theo' || tab === 'xong';
  const ds = !loc ? tatCa : tatCa.filter(x => (!ui.cxLoai || x.hanh_dong === ui.cxLoai) && (!ui.cxKenh || x.kenh === ui.cxKenh) &&
    (!k || norm([x.khach, x.bao_ban, x.kenh].concat(x.tin || []).join(' ')).includes(k)));
  const botMs = Date.parse(cx.botAt || '') || 0;
  const botCu = !botMs || Date.now() - botMs > 5 * 6e4;
  const dau = `<div class="cx-head">
      <div class="tabs">
        <button class="tab ${tab === 'cho' ? 'on' : ''}" data-act="cxtab" data-id="cho">⏳ Chờ trả lời${dem('cho') ? ` <span class="rv-badge">${dem('cho')}</span>` : ''}</button>
        <button class="tab ${tab === 'theo' ? 'on' : ''}" data-act="cxtab" data-id="theo">📌 Cần theo dõi${dem('theo') ? ` <span class="rv-badge">${dem('theo')}</span>` : ''}</button>
        <button class="tab ${tab === 'xong' ? 'on' : ''}" data-act="cxtab" data-id="xong">✅ Đã xong</button>
        <button class="tab ${tab === 'day' ? 'on' : ''}" data-act="cxtab" data-id="day">🎓 Đã dạy bot${cx.day.length ? ` (${cx.day.length})` : ''}</button>
      </div>
      <div class="dim cx-bot ${botCu ? 'warn' : ''}">${botMs ? (botCu ? '⚠️ Bot chat chưa báo về từ ' + esc(cxGio(botMs)) + ' — nút Gửi sẽ chưa chạy' : '🟢 Bot chat báo về ' + esc(cxGio(botMs))) : '⚠️ Bot chat chưa kết nối với Hub'}
        · <a href="${SAPO_CHAT}" target="_blank" rel="noopener">Mở hộp chat Sapo ↗</a></div>
    </div>`;
  if (cx.err) return dau + `<div class="card"><b class="bad">Không tải được:</b> ${esc(cx.err)}</div>`;
  if (!cx.luc || (cx.busy && !cx.items.length && !cx.day.length)) return dau + `<div class="card dim">Đang tải…</div>`;
  if (tab === 'day') return dau + cxDayView();
  const thanh = loc && tatCa.length > 5 ? cxThanh(tatCa, tab) : '';
  const vua = tab === 'theo' && cx.vuaDon && cx.vuaDon.length ? `<div class="cx-vua">✅ Vừa đóng ${cx.vuaDon.length} việc cũ. <button class="btn sm" data-act="cxhoan">↩ Hoàn tác</button> <button class="btn sm" data-act="cxthoi">Đóng</button></div>` : '';
  if (!ds.length && tatCa.length) return dau + vua + thanh + `<div class="card dim">Không có tin nào khớp bộ lọc.</div>`;
  if (!ds.length) return dau + vua + emptyBox(tab === 'cho' ? 'Không có khách nào đang chờ 🎉' : tab === 'theo' ? 'Không còn việc cần theo dõi' : 'Chưa có gì trong 3 ngày qua',
    tab === 'cho' ? 'Tin chào, cảm ơn… bot đã tự trả lời. Tin nào cần bạn sẽ hiện ở đây.' : '');
  const n = Math.max(CX_TRANG, +ui.cxN || 0);
  return dau + vua + thanh + `<div class="cx-list">${ds.slice(0, n).map(cxCard).join('')}</div>` +
    (ds.length > n ? `<div class="btns" style="margin-top:12px"><button class="btn" data-act="cxthem">Xem thêm ${Math.min(CX_TRANG, ds.length - n)} tin (còn ${ds.length - n})</button></div>` : '');
}
const CX_TRANG = 40;
/* Thanh lọc của Cần theo dõi / Đã xong */
function cxThanh(ds, tab){
  const loai = [...new Set(ds.map(x => x.hanh_dong))].filter(h => CX_NHAN[h]), kenh = [...new Set(ds.map(x => x.kenh).filter(Boolean))].sort();
  return `<div class="filters cx-loc">
    <input class="inp sm grow" placeholder="Tìm tên khách, chữ trong tin…" data-inp="cxQ" value="${esc(ui.cxQ || '')}">
    ${loai.length > 1 ? `<select class="inp sm" data-inp="cxLoai"><option value="">Mọi loại (${ds.length})</option>${loai.map(h =>
      `<option value="${esc(h)}" ${ui.cxLoai === h ? 'selected' : ''}>${CX_NHAN[h]} (${ds.filter(x => x.hanh_dong === h).length})</option>`).join('')}</select>` : ''}
    ${kenh.length > 1 ? `<select class="inp sm" data-inp="cxKenh"><option value="">Mọi gian hàng</option>${kenh.map(t =>
      `<option ${ui.cxKenh === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
    ${tab === 'theo' ? '<button class="btn sm" data-act="cxdon">🧹 Dọn việc cũ…</button>' : ''}
  </div>`;
}
/* 🧹 Dọn việc cũ: đóng một lượt những việc đã trả lời khách từ lâu */
function cxDonModal(){
  const theo = cx.items.filter(x => x.trang === 'theo');
  const muc = [[1, 'Cũ hơn 1 ngày'], [3, 'Cũ hơn 3 ngày'], [7, 'Cũ hơn 1 tuần'], [0, 'Tất cả']].map(([d, l]) => {
    const truoc = new Date(Date.now() - d * 864e5 + (d ? 0 : 6e4)).toISOString().slice(0, 19) + 'Z';
    return {d, l, truoc, n: theo.filter(x => String(x.at) < truoc).length};
  });
  const el = openModal('Dọn việc cũ', `<div class="explain">Những việc này shop <b>đã trả lời khách</b> trong Sapo, chỉ còn ghi chú để theo dõi. Đóng rồi vẫn xem lại được 3 ngày ở mục Đã xong, và có nút Hoàn tác ngay sau khi bấm.</div>
    <div class="cx-don">${muc.map((m, i) => `<button class="btn" data-don="${i}" ${m.n ? '' : 'disabled'}>${m.l}<b>${m.n} việc</b></button>`).join('')}</div>`);
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-don]'); if (!b || b.disabled) return;
    el.querySelectorAll('[data-don]').forEach(x => { x.disabled = true; });
    try {
      const r = await Server.chatDon({truoc: muc[+b.dataset.don].truoc});
      cx.vuaDon = r.don || []; closeModal(); await loadChat(r); render(); toast('Đã đóng ' + cx.vuaDon.length + ' việc');
    } catch(err){ toast(err.message || 'Không dọn được'); closeModal(); }
  });
}
/* Tin không phải chữ: Sapo ghi bằng mã trong ngoặc vuông — đổi ra lời cho dễ hiểu */
const CX_TIN_MA = {'[faq_liveagent]':'(bấm nút gặp nhân viên)', '[sticker]':'(gửi nhãn dán)', '[video]':'(gửi video)', '[gửi ảnh]':'(gửi ảnh)',
  '[image_and_text]':'(gửi ảnh kèm chữ)', '[return_refund_card]':'(thẻ trả hàng / hoàn tiền)', '[tiktok_shop_product]':'(gửi thẻ sản phẩm TikTok)'};
function cxCard(x){
  const id = esc(x.conv), l = x.lenh;
  const tin = (x.tin || []).map(t => { const m = CX_TIN_MA[String(t).trim()];
    return `<div class="cx-tin${m ? ' dim' : ''}">👤 ${esc(m || t)}</div>`; }).join('');
  const nhan = CX_NHAN[x.hanh_dong] || '';
  const ten = x.khach ? `<button class="cx-ten" data-act="cxten" data-id="${id}" title="Chép tên khách để dán vào ô tìm của Sapo">📋 Chép tên</button>` : '';
  const head = `<div class="cx-top"><b>${esc(x.khach || 'Khách')}</b>${ten}
      <span class="dim">${esc(x.kenh)} · ${esc(cxGio(x.tKhach))}</span>${nhan ? `<span class="cx-tag cx-${esc(x.hanh_dong)}">${nhan}</span>` : ''}</div>`;
  const bao = x.bao_ban ? `<div class="cx-bao">📌 ${esc(x.bao_ban)}</div>` : '';
  const day = `<button class="btn sm" data-act="cxday" data-id="${id}" title="Lưu câu hỏi này và câu trả lời đúng để bot tự trả lời lần sau">🎓 Dạy bot</button>`;
  const dayO = cx.dayMo === x.conv ? cxDayO() : '';
  const ghi = x.ghi_chu ? `<div class="dim cx-ghi">${esc(x.ghi_chu)}</div>` : '';
  if (x.trang === 'cho'){
    const cho = l && l.trang === 'cho';
    const val = cho ? l.text : cx.nhap[x.conv] != null ? cx.nhap[x.conv] : (x.tra_loi || '');
    const tt = cho ? `<div class="cx-st">⏳ Đang chờ bot gửi… (${esc(l.by)})</div>`
      : l && l.trang === 'loi' ? `<div class="cx-st bad">⚠️ Lần gửi trước không được: ${esc(l.kq || 'lỗi')}</div>`
      : l && l.trang === 'ok' ? `<div class="cx-st dim">📤 Câu gửi trước đó · ${esc(cxGio(l.at))} (${esc(l.by)}): ${esc(l.text)}</div>` : '';
    /* Giờ tin khách nằm ngay trên nút: đang gõ thì thẻ chưa vẽ lại, mà cx.items đã là bản mới */
    const tk = `data-tk="${+x.tKhach || 0}"`;
    return `<div class="card cx-card">${head}${tin}${bao}${ghi}
      <textarea class="inp cx-ta" data-cx="${id}" data-no-list data-no-autocap rows="${Math.min(9, Math.max(3, Math.ceil(val.length / 38) + 1))}" ${cho ? 'readonly' : ''}
        placeholder="Câu trả lời cho khách…">${esc(val)}</textarea>${tt}
      <div class="btns cx-btns">
        <button class="btn sm pri" data-act="cxgui" data-id="${id}" ${tk} ${cho || cx.dang[x.conv] ? 'disabled' : ''}>📤 Gửi cho khách</button>
        <button class="btn sm" data-act="cxchep" data-id="${id}">📋 Chép</button>
        <button class="btn sm" data-act="cxxong" data-id="${id}" ${tk}>✅ Đã xử lý</button>
        <a class="btn sm" href="${SAPO_CHAT}" target="_blank" rel="noopener">Sapo ↗</a>
        ${day}
      </div>${dayO}</div>`;
  }
  const da = l && l.trang === 'ok' ? `<div class="cx-st">📤 Đã gửi (${esc(l.by)}): ${esc(l.text)}</div>`
    : x.traLoiLuc ? `<div class="cx-st dim">Đã trả lời trong Sapo · ${esc(cxGio(x.traLoiLuc))}</div>` : '';
  if (x.trang === 'theo') return `<div class="card cx-card">${head}${tin}${bao}${da}
      <div class="btns cx-btns">
        <button class="btn sm pri" data-act="cxxong" data-id="${id}" data-tk="${+x.tKhach || 0}">✅ Xong việc</button>
        <a class="btn sm" href="${SAPO_CHAT}" target="_blank" rel="noopener">Sapo ↗</a>
        ${day}
      </div>${dayO}</div>`;
  return `<div class="card cx-card cx-xong">${head}${tin}${bao}${da}
      <div class="dim cx-ghi">Xong ${esc(cxGio(x.xong_at))}${x.xong_by ? ' · ' + esc(x.xong_by) : ''}</div>
      <div class="btns cx-btns"><button class="btn sm" data-act="cxmo" data-id="${id}">↩ Mở lại</button>${day}</div>${dayO}</div>`;
}
/* 🎓 Dạy bot: ô "khách hỏi gì → trả lời sao". Lưu ở máy chủ (chat_day); bot chat lấy về trong ~20 giây
   và dùng như một phần sổ tay. Chữ đang gõ giữ trong cx.dayNhap (vẽ lại không mất). */
function cxDayO(){
  const n = cx.dayNhap;
  return `<div class="cx-day">
      <div class="cx-day-t">🎓 Dạy bot — lần sau gặp câu giống vậy, bot sẽ trả lời theo ý bạn</div>
      <label class="dim">Khách hỏi gì (viết gọn, bỏ tên khách và mã đơn)</label>
      <textarea class="inp cx-ta" data-cxd="hoi" data-no-list data-no-autocap rows="2" maxlength="300" placeholder="Vd: Nước hoa tặng kèm có bán chai lớn không">${esc(n.hoi || '')}</textarea>
      <label class="dim">Bot nên trả lời sao</label>
      <textarea class="inp cx-ta" data-cxd="dap" data-no-list data-no-autocap rows="3" maxlength="1000" placeholder="Vd: Có bán chai lớn nha, để mình gửi link cho bạn">${esc(n.dap || '')}</textarea>
      <div class="btns cx-btns">
        <button class="btn sm pri" data-act="cxdayluu" ${cx.dang.day ? 'disabled' : ''}>💾 Lưu cho bot</button>
        <button class="btn sm" data-act="cxdayhuy">Huỷ</button>
      </div></div>`;
}
function cxDayView(){
  const du = cx.dayBot === cx.dayVer;
  const tt = !cx.day.length && du ? '' : du ? `🟢 Bot đã nhận đủ ${cx.day.length} điều` : '⏳ Bot đang nhận thay đổi (khoảng 20 giây)';
  const dau = `<div class="cx-day-head"><button class="btn sm pri" data-act="cxdaymoi">➕ Dạy điều mới</button><span class="dim">${tt}</span></div>
    ${cx.dayMo === 'moi' ? `<div class="card cx-card">${cxDayO()}</div>` : ''}`;
  if (!cx.day.length) return dau + (cx.dayMo === 'moi' ? '' : emptyBox('Chưa dạy bot điều nào', 'Gặp câu bot trả lời chưa đúng hoặc chưa biết, bấm 🎓 Dạy bot ngay trên thẻ tin khách.'));
  return dau + `<div class="cx-list">${cx.day.slice().reverse().map(d => `<div class="card cx-card">
      <div class="cx-tin">👤 ${esc(d.hoi)}</div>
      <div class="cx-tin cx-dap">💬 ${esc(d.dap)}</div>
      <div class="cx-top"><span class="dim cx-ghi">${esc(d.by || '')} · ${esc(cxGio(d.at))}</span>
        <button class="btn sm cx-xoa" data-act="cxdayxoa" data-id="${d.id}">🗑 Xoá</button></div>
    </div>`).join('')}</div>`;
}
async function cxLam(conv, act, text, tk){
  let cu = false;
  cx.dang[conv] = true; render();
  try { const r = await Server.chatAct(conv, act, text, tk); if (act === 'gui') delete cx.nhap[conv]; await loadChat(r); return true; }
  /* máy chủ từ chối = màn hình đang cũ (khách vừa nhắn thêm, người khác vừa trả lời): tải lại luôn. Chữ đang gõ vẫn giữ */
  catch(e){ toast(e.message || 'Không được'); if (e.status){ cu = true; await loadChat(); } return false; }
  finally { delete cx.dang[conv]; render(); if (cu) cxToi(conv); }
}
/* Đưa thẻ của khách đang chờ về giữa màn hình. Khách nhắn sau thì thẻ xuống cuối danh sách: để
   nguyên đó thì bấm lại ngay chỗ cũ là trúng nút của khách khác. */
function cxToi(conv){
  const cho = cx.items.filter(x => x.trang === 'cho');
  if (!cho.some(x => x.conv === conv)) return;
  ui.cxTab = 'cho'; ui.cxN = Math.max(+ui.cxN || 0, cho.length); render();
  const nut = [...document.querySelectorAll('.cx-card [data-act="cxxong"]')].find(el => el.dataset.id === conv);
  if (!nut) return;
  const the = nut.closest('.cx-card');
  the.scrollIntoView({block:'center'});
  the.animate([{outline:'2px solid var(--warn)'}, {outline:'2px solid var(--warn)'}, {outline:'2px solid transparent'}], 2400);
}
Object.assign(ACTIONS, {
  cxtab:  id => { ui.cxTab = id; ui.cxN = 0; render(); window.scrollTo(0, 0); },
  cxthem: () => { ui.cxN = Math.max(CX_TRANG, +ui.cxN || 0) + CX_TRANG; render(); },
  cxdon:  () => cxDonModal(),
  cxthoi: () => { cx.vuaDon = null; render(); },
  cxhoan: async () => {
    try { const r = await Server.chatDon({mo: cx.vuaDon || []}); cx.vuaDon = null; await loadChat(r); render(); toast('Đã mở lại ' + (r.don || []).length + ' việc'); }
    catch(e){ toast(e.message || 'Không hoàn tác được'); }
  },
  cxgui:  async (id, el) => {
    const x = cx.items.find(i => i.conv === id); if (!x) return;
    const t = (cx.nhap[id] != null ? cx.nhap[id] : x.tra_loi || '').trim();
    if (!t){ toast('Câu trả lời đang trống'); return; }
    if (await cxLam(id, 'gui', t, +el.dataset.tk)) toast('Đã nhờ bot gửi — vài giây nữa sẽ lên Sapo');
  },
  cxchep: async id => {
    const x = cx.items.find(i => i.conv === id); if (!x) return;
    const t = cx.nhap[id] != null ? cx.nhap[id] : x.tra_loi || '';
    try { await navigator.clipboard.writeText(t); toast('Đã chép câu trả lời'); } catch(e){ toast('Không chép được'); }
  },
  cxten:  id => { const x = cx.items.find(i => i.conv === id); if (x && x.khach) copyText(x.khach, `Đã chép tên "${x.khach}" — dán vào ô tìm của Sapo`); },
  cxxong: async (id, el) => { if (await cxLam(id, 'xong', '', +el.dataset.tk)) toast('Đã chuyển sang Đã xong'); },
  cxmo:   async id => { await cxLam(id, 'mo'); },
  /* 🎓 mở ô dạy trên thẻ: điền sẵn câu khách hỏi gần nhất + câu đang nằm trong ô trả lời (hoặc câu đã gửi) */
  cxday:  id => {
    if (cx.dayMo === id){ cx.dayMo = ''; render(); return; }
    const x = cx.items.find(i => i.conv === id); if (!x) return;
    const hoi = (x.tin || []).slice().reverse().find(t => t && !/^\[/.test(t)) || '';
    const dap = x.trang === 'cho' ? (cx.nhap[id] != null ? cx.nhap[id] : x.tra_loi || '') : (x.lenh && x.lenh.trang === 'ok' ? x.lenh.text : '');
    cx.dayMo = id; cx.dayNhap = {hoi: hoi.slice(0, 300), dap: dap.slice(0, 1000)}; render();
  },
  cxdaymoi: () => { cx.dayMo = cx.dayMo === 'moi' ? '' : 'moi'; cx.dayNhap = {hoi:'', dap:''}; render(); },
  cxdayhuy: () => { cx.dayMo = ''; render(); },
  cxdayluu: async () => {
    const hoi = (cx.dayNhap.hoi || '').trim(), dap = (cx.dayNhap.dap || '').trim();
    if (!hoi || !dap){ toast('Điền cả hai ô: khách hỏi gì và bot trả lời sao'); return; }
    cx.dang.day = true; render();
    try {
      const r = await Server.chatDay({do:'them', hoi, dap, conv: cx.dayMo === 'moi' ? '' : cx.dayMo});
      cx.dayMo = ''; cx.dayNhap = {hoi:'', dap:''}; await loadChat(r);
      toast('Đã lưu — khoảng 20 giây nữa bot sẽ biết');
    } catch(e){ toast(e.message || 'Không lưu được'); }
    finally { delete cx.dang.day; render(); }
  },
  cxdayxoa: async id => {
    const d = cx.day.find(i => String(i.id) === String(id)); if (!d) return;
    if (!await hoiOk('Xoá điều đã dạy?', 'Bot sẽ không còn trả lời theo điều này:\n\n' + d.hoi + '\n→ ' + d.dap, 'Xoá', true)) return;
    try { await loadChat(await Server.chatDay({do:'xoa', id: d.id})); toast('Đã xoá'); }
    catch(e){ toast(e.message || 'Không xoá được'); }
  }
});

;(window.__KH_BUILD = window.__KH_BUILD || []).push(["js/app.js", "a148cfb8"]);
