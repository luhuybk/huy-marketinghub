/* Máy chủ chạy thử trên máy — phục vụ dist/ VÀ giả lập api/index.php.

   Phần API ở đây viết lại đúng logic của bản PHP (cùng thuật toán mật khẩu,
   cùng cách trộn bản ghi, cùng con trỏ đồng bộ) để thử đăng nhập và đồng bộ
   ngay trên máy, không cần cài PHP.

     node build.js && node serve.js     → http://localhost:5299
     node serve.js --src                → phục vụ thư mục nguồn

   Cần api/config.php (chép từ config.example.php, dán mã của
   "node tools/hash-password.js" vào) thì phần đăng nhập mới chạy.        */
const http   = require('http');
const fs     = require('fs');
const path   = require('path');
const crypto = require('crypto');

const useSrc = process.argv.includes('--src');
const ROOT = path.join(__dirname, useSrc ? '.' : 'dist');
const PORT = process.env.PORT || 5299;
const TYPES = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json',
  '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml',
  '.png':'image/png', '.txt':'text/plain; charset=utf-8'
};

if (!useSrc && !fs.existsSync(ROOT)){
  console.error('Chưa có dist/. Chạy "node build.js" trước.');
  process.exit(1);
}

/* ---------------- cấu hình: đọc thẳng từ api/config.php ---------------- */
function loadPassword(name){
  const f = path.join(__dirname, 'api/config.php');
  if (!fs.existsSync(f)) return null;
  const re = new RegExp("^\\s*define\\(\\s*'" + name + "'\\s*,\\s*'([^']+)'\\s*\\)", 'm');
  const m = fs.readFileSync(f, 'utf8').match(re);
  return m && !m[1].includes('DAN_MA') ? m[1] : null;
}
const KH_PASSWORD       = loadPassword('KH_PASSWORD');
const KH_PASSWORD_STAFF = loadPassword('KH_PASSWORD_STAFF');

/* ---------------- kho dữ liệu ---------------- */
let store = null;
function db(){
  if (store) return store;
  const {DatabaseSync} = require('node:sqlite');
  const dir = path.join(__dirname, 'api/data');
  fs.mkdirSync(dir, {recursive:true});
  store = new DatabaseSync(path.join(dir, 'dev.sqlite'));
  store.exec(`CREATE TABLE IF NOT EXISTS items (
      kind TEXT NOT NULL, item_id TEXT NOT NULL, data TEXT NOT NULL,
      updated_at TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (kind, item_id));
    CREATE INDEX IF NOT EXISTS items_upd ON items(updated_at);
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, created_at TEXT, expires_at TEXT, label TEXT,
      role TEXT NOT NULL DEFAULT 'owner');
    CREATE TABLE IF NOT EXISTS login_fails (ip TEXT, at INTEGER);
    CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);`);
  /* Cột vai trò thêm sau nên bảng cũ chưa có, mà SQLite không có
     "ADD COLUMN IF NOT EXISTS" — cứ thử, đã có rồi thì bỏ qua lỗi.
     Giống hệt chỗ nâng cấp trong api/lib.php. */
  try { store.exec("ALTER TABLE sessions ADD COLUMN role TEXT NOT NULL DEFAULT 'owner'"); }
  catch(e){ /* đã có cột rồi */ }
  try { store.exec("ALTER TABLE sessions ADD COLUMN user_id TEXT NOT NULL DEFAULT ''"); }
  catch(e){ /* đã có cột rồi */ }
  /* Số thứ tự cho mỗi lần ghi vào items — xem itemsSeq() trong api/lib.php */
  if (!store.prepare('PRAGMA table_info(items)').all().some(r => r.name === 'seq')){
    store.exec('ALTER TABLE items ADD COLUMN seq INTEGER NOT NULL DEFAULT 0');
    store.exec('UPDATE items SET seq = rowid');
  }
  store.exec(`CREATE INDEX IF NOT EXISTS items_seq ON items(seq);
    CREATE TRIGGER IF NOT EXISTS items_seq_ins AFTER INSERT ON items BEGIN
      UPDATE items SET seq = (SELECT IFNULL(MAX(seq), 0) + 1 FROM items) WHERE rowid = NEW.rowid; END;
    CREATE TRIGGER IF NOT EXISTS items_seq_upd AFTER UPDATE OF data, updated_at, deleted ON items BEGIN
      UPDATE items SET seq = (SELECT IFNULL(MAX(seq), 0) + 1 FROM items) WHERE rowid = NEW.rowid; END;`);
  store.exec(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, norm TEXT NOT NULL UNIQUE,
      pass_hash TEXT NOT NULL, role TEXT NOT NULL, perms TEXT NOT NULL,
      disabled INTEGER NOT NULL DEFAULT 0, created_at TEXT, updated_at TEXT,
      last_seen TEXT)`);
  seedUsers(store);
  khTachAds(store);
  return store;
}
/* Một lần: ai có Shopee Ads được thêm Báo cáo Ads + Đánh từ khoá — xem khTachAds() bên PHP */
function khTachAds(store){
  if (store.prepare("SELECT 1 FROM kv WHERE k = 'perm_tach_ads'").get()) return;
  store.prepare('SELECT id, perms FROM users').all().forEach(u => {
    let p; try { p = JSON.parse(u.perms || '[]'); } catch(e){ return; }
    if (!Array.isArray(p) || !p.includes('ads')) return;
    store.prepare('UPDATE users SET perms = ? WHERE id = ?').run(JSON.stringify([...new Set([...p, 'adreport', 'keywords'])]), u.id);
  });
  store.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('perm_tach_ads', ?)").run(JSON.stringify(iso()));
}

/* ---------------- người dùng & quyền: bản Node của api/lib.php ----------------
   Hai bản phải giống nhau từng luật một. Lệch một chỗ thì bản chạy thử ở máy
   nói "được" còn máy chủ thật nói "không" — hoặc tệ hơn, ngược lại. */
const KH_PERMS = ['dash','pipeline','kols','clips','postfb','posttt','ads',
                  'improve','newprod','compare','resources','cost','launch',
                  'adreport','keywords','rival','build','giasi',
                  'adtong','botgio','chat'];
const KH_KIND_PERM = {
  kols:['kols','pipeline'], statuses:['kols','pipeline'], templates:['kols','pipeline'],
  bookings:['pipeline','kols','clips'], clips:['clips','pipeline','kols'],
  adperiods:['ads','adreport'], actions:['ads','adreport'], adcamps:['ads','adreport'], addays:['ads','adreport'],
  /* shops mang cả bảng phí, nên bên Tính chi phí cũng phải đọc được */
  shops:['ads','cost','adreport','keywords'], costs:['cost'], costlogs:['cost'], projects:['cost'],
  orderstats:['ads','adreport'], adfixes:['ads','adreport'], keywords:['ads','keywords'], kwranks:['ads','keywords'],
  spweeks:['improve','ads','adreport'],
  impacts:['improve'], ideas:['newprod'],
  launches:['launch'], lsteps:['launch'], lmarks:['launch'],
  /* Bảng xây dựng sản phẩm — xem KH_KIND_PERM bên PHP */
  builds:['build'], btasks:['build'], bnotes:['build'], bimgs:['build'], bcosts:['cost'],
  giasi:['cost','giasi']        // xem KH_KIND_GHI bên PHP: ghi phải có cost
};
const khNorm = s => String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
function khMakeHash(pw){
  const ITER = 210000, salt = crypto.randomBytes(16);
  return `pbkdf2_sha256$${ITER}$${salt.toString('base64')}$` +
         crypto.pbkdf2Sync(pw, salt, ITER, 32, 'sha256').toString('base64');
}
function khPerms(u){
  if (!u) return [];
  if (u.role === 'owner') return KH_PERMS.slice();
  try { const p = JSON.parse(u.perms || '[]');
        return Array.isArray(p) ? p.filter(x => KH_PERMS.includes(x)) : []; }
  catch(e){ return []; }
}
const khMay = (u, perm) => !!u && (u.role === 'owner' || khPerms(u).includes(perm));
/* posts xét theo LUỒNG nằm trong dữ liệu — đây là chỗ hai bạn nhân viên
   không nhìn thấy phần của nhau. */
const KH_KIND_GHI = {giasi:['cost']};
function khMayRow(u, kind, data, ghi = false){
  if (!u) return false;
  if (u.role === 'owner') return true;
  if (ghi && KH_KIND_GHI[kind]) return KH_KIND_GHI[kind].some(p => khMay(u, p));
  if (kind === 'posts')
    return khMay(u, (data && data.flow) === 'tt' ? 'posttt' : 'postfb');
  const need = KH_KIND_PERM[kind];
  if (!need) return true;                    // products, brands, và bộ mới chưa khai
  return need.some(p => khMay(u, p));
}
const khUserById   = id   => id ? (db().prepare('SELECT * FROM users WHERE id = ?').get(id) || null) : null;
const khUserByName = name => db().prepare('SELECT * FROM users WHERE norm = ?').get(khNorm(name)) || null;
const khOwnerCount = () =>
  db().prepare("SELECT COUNT(*) c FROM users WHERE role='owner' AND disabled=0").get().c;

function seedUsers(store){
  if (store.prepare('SELECT COUNT(*) c FROM users').get().c > 0) return;
  const now = iso();
  const add = (name, hash, role) => store.prepare(`INSERT OR IGNORE INTO users
      (id,name,norm,pass_hash,role,perms,disabled,created_at,updated_at) VALUES (?,?,?,?,?,?,0,?,?)`)
      .run(crypto.randomBytes(8).toString('hex'), name, khNorm(name), hash, role,
           JSON.stringify(KH_PERMS), now, now);
  if (KH_PASSWORD) add('Chủ', KH_PASSWORD, 'owner');
  if (KH_PASSWORD_STAFF) add('Nhân viên chung', KH_PASSWORD_STAFF, 'staff');
}

/* kho khoá–giá trị: mã bot Telegram, khoá cron, danh sách việc cần nhắc.
   Giống hệt bảng kv của bản PHP. */
function kvGet(k, def){
  const r = db().prepare('SELECT v FROM kv WHERE k = ?').get(k);
  if (!r) return def;
  try { return JSON.parse(r.v); } catch(e){ return def; }
}
function kvSet(k, v){
  db().prepare('INSERT INTO kv (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')
      .run(k, JSON.stringify(v));
}
/* ---------------- Telegram: bản Node của api/lib.php ---------------- */
const TG_FEEDS = ['booking', 'clip', 'ads', 'prod', 'post'];
const TG_FEED_LABEL = {booking:'Booking', clip:'Clip', ads:'Shopee Ads', prod:'Sản phẩm', post:'Bài đăng'};
const TG_FEED_HOUR  = {booking:8, clip:9, ads:17, prod:10, post:16};

function tgConfig(){
  const c = Object.assign({token:'', chat:'', enabled:false, feeds:{}}, kvGet('tg', {}) || {});
  const feeds = (c.feeds && typeof c.feeds === 'object') ? c.feeds : {};
  TG_FEEDS.forEach(f => {
    const g = feeds[f] && typeof feeds[f] === 'object' ? feeds[f] : {};
    feeds[f] = {
      on:    'on' in g ? !!g.on : true,
      chat:  String(g.chat || '').trim(),
      topic: String(g.topic || '').trim(),
      hour:  Math.max(0, Math.min(23, g.hour == null ? TG_FEED_HOUR[f] : +g.hour || 0)),
      /* báo trước mấy ngày; 0 = chỉ nhắc khi đã tới hạn (như cũ) */
      lead:  Math.max(0, Math.min(30, +g.lead || 0)),
    };
  });
  c.feeds = feeds;
  return c;
}
const tgTarget = (c, feed) => {
  const g = c.feeds[feed] || {};
  return [g.chat || c.chat || '', g.topic || ''];
};

async function tgApi(token, method, params){
  try {
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(params))
      body.set(k, (v && typeof v === 'object') ? JSON.stringify(v) : String(v));
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body
    });
    const d = await r.json().catch(() => null);
    if (!d || !d.ok) return [false, 'Telegram từ chối: ' + ((d && d.description) || r.status)];
    return [true, d.result === undefined ? true : d.result];
  } catch(e){
    return [false, 'Không gọi ra được api.telegram.org: ' + e.message];
  }
}
async function tgSend(token, chat, text, topic, keyboard){
  const p = {chat_id:chat, text, parse_mode:'HTML', disable_web_page_preview:'true'};
  if (topic)   p.message_thread_id = topic;
  if (keyboard) p.reply_markup = {inline_keyboard: keyboard};
  const [ok, r] = await tgApi(token, 'sendMessage', p);
  return [ok, ok ? 'ok' : String(r)];
}

const tgEsc = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const dmy = ymd => String(ymd || '').split('-').reverse().join('/');

function tgTaskText(t, todayYmd){
  const late = Math.floor((Date.parse(todayYmd + 'T00:00:00Z') - Date.parse((t.due || todayYmd) + 'T00:00:00Z')) / 86400000);
  const when = late > 0 ? `<b>trễ ${late} ngày</b>`
             : late === 0 ? '<b>hạn hôm nay</b>' : `còn ${-late} ngày nữa`;
  const lines = [(t.icon || '•') + ' <b>' + tgEsc(t.title) + '</b>'];
  if (t.sub) lines.push(tgEsc(t.sub));
  lines.push(when + ' · ' + dmy(t.due || todayYmd));
  return lines.join('\n');
}
function tgTaskKeys(t){
  const id = String(t.id || ''), rows = [];
  if (t.doneSet) rows.push([{text: t.doneLabel || '✅ Xong', callback_data:`1|done|${id}`}]);
  rows.push([{text:'⏰ 4 giờ', callback_data:`1|s4|${id}`}, {text:'⏰ 12 giờ', callback_data:`1|s12|${id}`}]);
  if (t.dueField)
    rows.push([{text:'📅 +1 ngày', callback_data:`1|d1|${id}`}, {text:'📅 +3 ngày', callback_data:`1|d3|${id}`}]);
  return rows;
}
const tgFeedHead = (feed, n, todayYmd) =>
  `<b>Marketing Hub · ${TG_FEED_LABEL[feed] || feed}</b> — ${dmy(todayYmd)}\n${n} việc tới hạn.`;

/* ---- bot nhận số liệu: bản Node của tgNumber/tgNorm/tgFindProduct/itemNew ---- */
function tgNumber(str){
  let s = String(str).toLowerCase().trim().replace(/[₫đ]|vnd|vnđ|\s/g, '');
  if (!s) return null;
  const m = s.match(/^(\d+(?:[.,]\d+)?)(k|nghin|nghìn|tr|trieu|triệu|m|ty|tỷ|b)(\d*)$/);
  if (m){
    const u = m[2];
    const mult = ['k','nghin','nghìn'].includes(u) ? 1e3 : ['ty','tỷ','b'].includes(u) ? 1e9 : 1e6;
    const base = parseFloat(m[1].replace(',', '.')) || 0;
    const frac = m[3] ? parseFloat('0.' + m[3]) : 0;
    return Math.round((base + frac) * mult);
  }
  if (!/^\d[\d.,]*$/.test(s)) return null;
  return Math.round(parseFloat(s.replace(/[.,]/g, '')) || 0);
}
const tgNorm = s => String(s == null ? '' : s).toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
  .replace(/\s+/g, ' ').trim();

function tgFindProduct(q){
  q = tgNorm(q);
  if (!q) return [null, 'Chưa ghi tên sản phẩm.'];
  const dir = kvGet('products', []) || [];
  if (!dir.length) return [null, 'Máy chủ chưa có danh bạ sản phẩm — mở app một lần cho nó đồng bộ lên.'];
  const hits = dir.filter(p => (p.keys || []).some(k => k && (k.includes(q) || q.includes(k))));
  if (hits.length > 1)
    return [null, 'Khớp nhiều sản phẩm: ' + hits.slice(0,5).map(p => p.name || '?').join(' · ') + '. Gõ rõ hơn giúp mình.'];
  if (!hits.length) return [null, 'Không có sản phẩm nào tên như vậy.'];
  return [String(hits[0].id), String(hits[0].name || '')];
}
function itemNew(kind, data){
  const id = Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const at = new Date().toISOString();
  const rec = Object.assign({}, data, {id, updatedAt:at, deleted:false, by:'telegram'});
  db().prepare('INSERT INTO items (kind,item_id,data,updated_at,deleted) VALUES (?,?,?,?,0)')
      .run(kind, id, JSON.stringify(rec), at);
  return id;
}

/* ---- vá một dòng dữ liệu: bản Node của itemApply() ---- */
function pathSet(o, path, v){
  const ks = String(path).split('.');
  let cur = o;
  ks.slice(0,-1).forEach(k => { if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {}; cur = cur[k]; });
  cur[ks[ks.length-1]] = v;
}
function itemApply(ref, set, todayYmd){
  const kind = String((ref && ref.kind) || ''), id = String((ref && ref.id) || '');
  if (!kind || !id) return [false, 'Việc này không gắn với bản ghi nào.'];
  const row = db().prepare('SELECT data FROM items WHERE kind = ? AND item_id = ? AND deleted = 0').get(kind, id);
  if (!row) return [false, 'Bản ghi đã bị xoá trên máy chủ.'];
  let d; try { d = JSON.parse(row.data); } catch(e){ return [false, 'Bản ghi hỏng.']; }
  Object.entries(set).forEach(([p, v]) => pathSet(d, p, v === '$today' ? todayYmd : v));
  const at = isoSau(itemLuc(kind, id));
  d.id = id; d.updatedAt = at;
  db().prepare('UPDATE items SET data = ?, updated_at = ? WHERE kind = ? AND item_id = ?')
      .run(JSON.stringify(d), at, kind, id);
  return [true, 'ok'];
}

/* ---------------- mật khẩu: giống hệt PHP ---------------- */
/* Vai trò ứng với mật khẩu vừa gõ, hoặc '' nếu sai cả hai. Thử đủ cả hai
   kể cả khi cái đầu đã khớp, để thời gian trả lời không tiết lộ gì. */
/* Tên sai và mật khẩu sai phải tốn chừng ấy thời gian: nếu "tên không tồn
   tại" trả lời nhanh hơn thì bấm giờ là dò ra danh sách nhân viên. */
function userForLogin(name, given){
  const u = khUserByName(name);
  if (!u || u.disabled === 1){ matchHash(KH_PASSWORD, given); return null; }
  return matchHash(String(u.pass_hash), given) ? u : null;
}
function matchHash(stored, given){
  if (!stored) return false;
  const p = stored.split('$');
  if (p.length !== 4 || p[0] !== 'pbkdf2_sha256') return false;
  const salt = Buffer.from(p[2], 'base64');
  const want = Buffer.from(p[3], 'base64');
  const got  = crypto.pbkdf2Sync(given, salt, parseInt(p[1], 10), want.length, 'sha256');
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const PULL_LIMIT = 500, FAIL_MAX = 8, FAIL_WIN = 900, SESSION_DAY = 60;
const TZ = 'Asia/Ho_Chi_Minh';
/* "bây giờ" theo giờ Việt Nam, không theo giờ máy — giống KH_TZ bên PHP */
function vnNow(){
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone:TZ, hour12:false,
    year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'})
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return {date:`${p.year}-${p.month}-${p.day}`, hour:+p.hour % 24, hm:`${p.hour}:${p.minute}`};
}
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const iso = (t) => new Date(t || Date.now()).toISOString();
/* giờ đóng luôn mới hơn bản đang có: bản Node của isoSau() trong api/lib.php */
const isoSau = cu => { const t = Date.now(), c = Date.parse(cu || ''); return iso(c >= t ? c + 1 + Math.floor(Math.random() * 999) : t); };
const itemLuc = (kind, id) => (db().prepare('SELECT updated_at u FROM items WHERE kind = ? AND item_id = ?').get(kind, id) || {}).u || '';

function cookieOf(req, name){
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')){
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
}
function session(req){
  const tok = cookieOf(req, 'kh_session');
  if (!tok) return null;
  const row = db().prepare('SELECT * FROM sessions WHERE token_hash = ?').get(sha(tok));
  if (!row) return null;
  if (row.expires_at < iso()){
    db().prepare('DELETE FROM sessions WHERE token_hash = ?').run(row.token_hash);
    return null;
  }
  return row;
}

function api(req, res, body){
  const send = (obj, code = 200, extra = {}) => {
    res.writeHead(code, Object.assign(
      {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'}, extra));
    res.end(JSON.stringify(obj));
  };
  const fail = (msg, code = 400) => send({ok:false, error:msg}, code);

  if (req.method !== 'POST') return fail('Chỉ nhận POST', 405);
  if (!String(req.headers['content-type'] || '').includes('application/json'))
    return fail('Content-Type phải là application/json', 415);
  if (!KH_PASSWORD)
    return fail('Chưa có api/config.php — chép config.example.php thành config.php rồi dán mã mật khẩu vào.', 503);

  let inp; try { inp = JSON.parse(body || '{}'); } catch(e){ return fail('JSON không hợp lệ'); }
  const s = session(req);
  /* Đọc lại người dùng mỗi lượt gọi, không dùng bản đóng băng lúc đăng nhập:
     gỡ quyền hay khoá một người phải có tác dụng ngay. */
  const me = (() => {
    if (!s) return null;
    let u = khUserById(String(s.user_id || ''));
    if (!u && !s.user_id)      // phiên từ bản cũ chưa gắn người dùng → coi như chủ
      u = {id:'', name:'Chủ', role:s.role === 'staff' ? 'staff' : 'owner',
           perms:JSON.stringify(KH_PERMS), disabled:0};
    return (u && u.disabled !== 1) ? u : null;
  })();
  const need = () => { if (!me) { fail('Chưa đăng nhập', 401); return false; } return true; };
  const role = () => me ? (me.role === 'staff' ? 'staff' : 'owner') : '';
  /* Ẩn nút ở giao diện KHÔNG phải là chặn — chặn thật ở đây. */
  const owner = () => {
    if (!need()) return false;
    if (role() !== 'owner'){ fail('Tài khoản nhân viên không mở được phần cài đặt.', 403); return false; }
    return true;
  };
  /* xem requirePerm() bên PHP */
  const perm = p => {
    if (!need()) return false;
    if (!khMay(me, p)){ fail('Tài khoản này chưa được cấp quyền xem mục này.', 403); return false; }
    return true;
  };
  const ip = req.socket.remoteAddress || '?';

  switch (inp.action){
    case 'me':
      return send({ok:true, auth:!!me, server:true, role:role(),
                   name:(me && me.name) || '', perms:khPerms(me),
                   expires: me && s ? s.expires_at : null});

    case 'login': {
      db().prepare('DELETE FROM login_fails WHERE at < ?').run(Math.floor(Date.now()/1000) - FAIL_WIN);
      const fails = db().prepare('SELECT COUNT(*) c FROM login_fails WHERE ip = ?').get(ip).c;
      if (fails >= FAIL_MAX) return fail('Sai quá nhiều lần. Thử lại sau 15 phút.', 429);
      const nm = String(inp.name || ''), pw = String(inp.password || '');
      /* Cửa cứu hộ: bỏ trống ô tên + mật khẩu trong config.php → vào với
         quyền chủ. Cần cho đúng một tình huống: bạn lỡ khoá mất tài khoản
         chủ của chính mình. */
      let u = null, cuuHo = false;
      if (pw){ if (!nm.trim()) cuuHo = matchHash(KH_PASSWORD, pw); else u = userForLogin(nm, pw); }
      if (!u && !cuuHo){
        db().prepare('INSERT INTO login_fails (ip, at) VALUES (?, ?)').run(ip, Math.floor(Date.now()/1000));
        /* Cố ý không nói sai tên hay sai mật khẩu — nói ra là dò được danh
           sách nhân viên bằng cách gõ tên bừa. */
        return fail(`Tên hoặc mật khẩu không đúng. Còn ${Math.max(0, FAIL_MAX - fails - 1)} lần thử.`, 401);
      }
      db().prepare('DELETE FROM login_fails WHERE ip = ?').run(ip);
      const newRole = u ? (u.role === 'staff' ? 'staff' : 'owner') : 'owner';
      const token = crypto.randomBytes(32).toString('hex');
      const exp = iso(Date.now() + SESSION_DAY * 86400000);
      db().prepare(`INSERT INTO sessions (token_hash, created_at, expires_at, label, role, user_id)
                    VALUES (?,?,?,?,?,?)`)
          .run(sha(token), iso(), exp, String(req.headers['user-agent'] || '').slice(0,120),
               newRole, (u && u.id) || '');
      if (u && u.id) db().prepare('UPDATE users SET last_seen = ? WHERE id = ?').run(iso(), u.id);
      return send({ok:true, auth:true, role:newRole, name:(u && u.name) || 'Chủ',
                   perms: u ? khPerms(u) : KH_PERMS.slice(), expires:exp}, 200,
        {'Set-Cookie': `kh_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAY*86400}`});
    }

    case 'logout': {
      const tok = cookieOf(req, 'kh_session');
      if (tok) db().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(tok));
      return send({ok:true, auth:false}, 200, {'Set-Cookie':'kh_session=; Path=/; HttpOnly; Max-Age=0'});
    }
    case 'logout_all':
      if (!owner()) return;
      db().exec('DELETE FROM sessions');
      return send({ok:true, auth:false}, 200, {'Set-Cookie':'kh_session=; Path=/; HttpOnly; Max-Age=0'});

    case 'pull': {
      if (!need()) return;
      /* Kéo theo số thứ tự máy chủ cấp — xem chú thích bên api/index.php */
      if (inp.after != null){
        let after = Math.max(0, Math.trunc(Number(inp.after)) || 0);
        const top = db().prepare('SELECT IFNULL(MAX(seq), 0) m FROM items').get().m;
        const reset = after > top;
        if (reset) after = 0;
        const raw = db().prepare(`SELECT kind, item_id, data, updated_at, deleted, seq FROM items
                                  WHERE seq > ? ORDER BY seq ASC LIMIT ${PULL_LIMIT}`).all(after);
        let cursor = after; const rows = [];
        for (const r of raw){
          cursor = Math.max(cursor, Number(r.seq));
          const data = JSON.parse(r.data);
          if (!khMayRow(me, r.kind, data)) continue;
          rows.push({kind:r.kind, item_id:r.item_id, data, updated_at:r.updated_at, deleted:!!r.deleted});
        }
        let ban = '';
        try { ban = (/js\/app\.js\?v=([0-9a-f]{6,40})/.exec(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')) || [])[1] || ''; } catch(e){}
        return send({ok:true, now:iso(), cursor, reset, more: raw.length >= PULL_LIMIT, checked: raw.length, rows, ban,
                     role:role(), name:me.name || '', perms:khPerms(me), botAlert:botAlertFor(me)});
      }
      const raw = db().prepare(`SELECT kind, item_id, data, updated_at, deleted FROM items
                                WHERE updated_at >= ? ORDER BY updated_at ASC LIMIT ${PULL_LIMIT}`)
                      .all(String(inp.since || ''));
      /* Dòng không có quyền đọc thì không rời khỏi máy chủ. `more` vẫn đếm
         theo số dòng ĐÃ ĐỌC, không phải số trả về: một lượt lọc sạch 500
         dòng mà báo more=false thì máy gọi tưởng hết và dừng, mất toàn bộ
         phần đứng sau. */
      const rows = [];
      for (const r of raw){
        const data = JSON.parse(r.data);
        if (!khMayRow(me, r.kind, data)) continue;
        rows.push({kind:r.kind, item_id:r.item_id, data, updated_at:r.updated_at, deleted:!!r.deleted});
      }
      /* Kèm quyền hiện tại — xem chú thích bên api/index.php */
      return send({ok:true, now:iso(), more: raw.length >= PULL_LIMIT, checked: raw.length, rows,
                   role:role(), name:me.name || '', perms:khPerms(me)});
    }

    case 'push': {
      if (!need()) return;
      if (!Array.isArray(inp.rows)) return fail('Thiếu danh sách rows');
      if (inp.rows.length > 2000) return fail('Quá nhiều bản ghi trong một lượt', 413);
      const sel = db().prepare('SELECT updated_at FROM items WHERE kind = ? AND item_id = ?');
      const ins = db().prepare('INSERT INTO items (kind,item_id,data,updated_at,deleted) VALUES (?,?,?,?,?)');
      const upd = db().prepare('UPDATE items SET data=?, updated_at=?, deleted=? WHERE kind=? AND item_id=?');
      const mayDelete = role() === 'owner';
      let saved = 0, skipped = 0; const blocked = [];
      db().exec('BEGIN');
      try {
        for (const r of inp.rows){
          const kind = String(r.kind || ''), id = String(r.item_id || ''), up = String(r.updated_at || '');
          if (!kind || !id || !up){ skipped++; continue; }
          const json = JSON.stringify(r.data ?? null), del = r.deleted ? 1 : 0;
          /* Không đọc được thì cũng không ghi đè được — nếu không, người ở
             luồng này vẫn xoá trắng được dòng của luồng kia bằng cách gọi
             thẳng vào đây. Và xét cả bản ĐANG CÓ trên máy chủ, chứ không chỉ
             bản vừa gửi lên: nếu không thì đổi flow là chiếm được dòng của
             người khác. */
          if (!khMayRow(me, kind, r.data ?? null, true)){
            if (blocked.length < 200) blocked.push({kind, item_id:id}); continue; }
          const oRow = db().prepare('SELECT data FROM items WHERE kind=? AND item_id=?').get(kind, id);
          if (oRow && !khMayRow(me, kind, JSON.parse(oRow.data), true)){
            if (blocked.length < 200) blocked.push({kind, item_id:id}); continue; }
          /* trả về đúng dòng bị chặn, xem chú thích bên api/index.php */
          /* nhân viên xoá được ẢNH chính mình tải lên — xem api/index.php */
          const xoaAnhMinh = del && !mayDelete && kind === 'bimgs' && oRow && (JSON.parse(oRow.data) || {}).byName === (me.name || '-');
          if (del && !mayDelete && !xoaAnhMinh){ if (blocked.length < 200) blocked.push({kind, item_id:id}); continue; }
          const cur = sel.get(kind, id);
          if (!cur)                        { ins.run(kind, id, json, up, del); saved++; }
          else if (cur.updated_at < up)    { upd.run(json, up, del, kind, id); saved++; }
          else                             { skipped++; }
        }
        db().exec('COMMIT');
      } catch(e){ db().exec('ROLLBACK'); return fail('Ghi dữ liệu lỗi: ' + e.message, 500); }
      return send({ok:true, saved, skipped, blocked, now:iso()});
    }

    /* Chỉ TÊN của các tài khoản đang bật, cho bất kỳ ai đã đăng nhập.
       Cần để giao việc: chọn người phụ trách thì phải biết có những ai. Khác
       users_list ở chỗ không kèm quyền, vai trò, số máy đang đăng nhập —
       những thứ đó vẫn chỉ chủ mới xem được. */
    case 'user_names': {
      if (!need()) return;
      return send({ok:true, users: db().prepare(
        'SELECT id,name FROM users WHERE disabled=0 ORDER BY name ASC').all()});
    }

    /* ---- tài khoản: cùng hợp đồng với bản PHP ---- */
    case 'users_list': {
      if (!owner()) return;
      const rows = db().prepare(`SELECT id,name,role,perms,disabled,created_at,last_seen
                                 FROM users ORDER BY role DESC, name ASC`).all();
      return send({ok:true, perms:KH_PERMS, users: rows.map(r => Object.assign({}, r, {
        perms: khPerms(r), disabled: r.disabled === 1,
        sessions: db().prepare('SELECT COUNT(*) c FROM sessions WHERE user_id=? AND expires_at>=?')
                      .get(r.id, iso()).c
      }))});
    }

    case 'user_save': {
      if (!owner()) return;
      const id = String(inp.id || '').trim(), name = String(inp.name || '').trim();
      const pw = String(inp.password || '');
      const nrole = inp.role === 'owner' ? 'owner' : 'staff';
      const perms = (Array.isArray(inp.perms) ? inp.perms : []).filter(p => KH_PERMS.includes(p));
      const off = !!inp.disabled;

      if (!name) return fail('Chưa đặt tên tài khoản');
      if (name.length > 40) return fail('Tên dài quá 40 ký tự');
      const clash = khUserByName(name);
      if (clash && clash.id !== id) return fail(`Đã có tài khoản tên "${name}" rồi`);
      const cur = id ? khUserById(id) : null;
      if (id && !cur) return fail('Không tìm thấy tài khoản này', 404);
      /* Ba lối tự khoá mình ra ngoài, chặn cả ba. */
      if (cur && cur.id === (me.id || '') && (nrole !== 'owner' || off))
        return fail('Không tự hạ quyền hay tự khoá tài khoản đang dùng được. Nhờ một tài khoản chủ khác làm.');
      if (cur && cur.role === 'owner' && nrole !== 'owner' && khOwnerCount() <= 1)
        return fail('Đây là tài khoản chủ cuối cùng — hạ quyền nó thì không còn ai vào được Cài đặt.');
      if (pw && pw.length < 8) return fail('Mật khẩu nên từ 8 ký tự trở lên');
      if (!id && !pw) return fail('Tài khoản mới phải có mật khẩu');

      const now = iso();
      let nid = id;
      if (!id){
        nid = crypto.randomBytes(8).toString('hex');
        db().prepare(`INSERT INTO users (id,name,norm,pass_hash,role,perms,disabled,created_at,updated_at)
                      VALUES (?,?,?,?,?,?,?,?,?)`)
            .run(nid, name, khNorm(name), khMakeHash(pw), nrole, JSON.stringify(perms), off?1:0, now, now);
      } else {
        db().prepare('UPDATE users SET name=?, norm=?, role=?, perms=?, disabled=?, updated_at=? WHERE id=?')
            .run(name, khNorm(name), nrole, JSON.stringify(perms), off?1:0, now, id);
        if (pw) db().prepare('UPDATE users SET pass_hash=? WHERE id=?').run(khMakeHash(pw), id);
        /* Khoá hoặc đổi mật khẩu thì đá luôn máy đang mở. Không làm thì
           "khoá" chỉ có nghĩa là lần sau không đăng nhập lại được. */
        if (off || pw) db().prepare('DELETE FROM sessions WHERE user_id=?').run(id);
      }
      return send({ok:true, id:nid});
    }

    case 'user_del': {
      if (!owner()) return;
      const u = khUserById(String(inp.id || ''));
      if (!u) return fail('Không tìm thấy tài khoản này', 404);
      if (u.id === (me.id || '')) return fail('Không xoá được tài khoản bạn đang dùng.');
      if (u.role === 'owner' && khOwnerCount() <= 1)
        return fail('Đây là tài khoản chủ cuối cùng, xoá thì không còn ai vào được Cài đặt.');
      db().prepare('DELETE FROM sessions WHERE user_id=?').run(u.id);
      db().prepare('DELETE FROM users WHERE id=?').run(u.id);
      return send({ok:true});
    }

    /* ---- Theo dõi đối thủ — chỉ chủ ---- */
    case 'rival_state': {
      if (!perm('rival')) return;
      const D = db(); rvTables(D);
      const nh = rvNhac(), sh = nh.shops;
      return send({ok:true, kws:rvKwList(true), mine:D.prepare('SELECT shop_id id, name FROM rv_mine').all(),
        shops:{n:sh.n, last:sh.last, every:sh.every, due:sh.due, next:sh.next, list:sh.list.map(({links, ...x}) => x)},
        nhac:nh.tasks, luot:nh.luot});
    }
    case 'rv_nhac': {
      if (!perm('rival')) return;
      return send({ok:true, tasks:rvNhac().tasks});
    }
    case 'rival_scans': {
      if (!perm('rival')) return;
      const scans = rvScans(String(inp.kw_id || ''));
      return send({ok:true, scans, vols:rvVols(String(inp.kw_id || '')), sp:rvSps(rvScanIds(scans))});
    }
    case 'rival_kw_save': {
      if (!owner()) return;
      const D = db(); rvTables(D);
      const kw = String(inp.kw || '').replace(/\s+/gu, ' ').trim();
      if (!kw || [...kw].length > 120) return fail('Từ khoá trống hoặc quá dài.');
      let id = String(inp.id || '');
      if (rvKwList(true).some(k => k.id !== id && rvNorm(k.kw) === rvNorm(kw))) return fail('Từ khoá này đã có trong danh sách.');
      const kind = rvKind(inp.kind), up = rvKwUp(String(inp.up || '').slice(0, 40), kind, id), note = [...String(inp.note || '').trim()].slice(0, 300).join(''), off = inp.off ? 1 : 0;
      const every = rvTan(inp.every);
      if (id){
        const r = D.prepare('UPDATE rv_kw SET kw = ?, kind = ?, note = ?, off = ?, every = ?, up = ? WHERE id = ?').run(kw, kind, note, off, every, up, id);
        if (!r.changes) return fail('Không thấy từ khoá này.', 404);
        rvKwList(true).forEach(k => { if (k.up === id && RV_CAP[k.kind] <= RV_CAP[kind]) D.prepare("UPDATE rv_kw SET up = '' WHERE id = ?").run(k.id); });
      } else {
        id = 'rk' + crypto.randomBytes(6).toString('hex');
        D.prepare('INSERT INTO rv_kw (id, kw, kind, note, off, every, up, created) VALUES (?,?,?,?,?,?,?,?)').run(id, kw, kind, note, off, every, up, iso());
      }
      return send({ok:true, id});
    }
    case 'rival_latest': {
      if (!perm('rival')) return;
      const kws = [], ids = new Set();
      rvKwList(true).forEach(k => {
        const s = rvScans(k.id, 1);
        if (!s.length) return;
        kws.push({id: k.id, kw: k.kw, kind: k.kind, date: s[0].date, items: s[0].items});
        s[0].items.forEach(x => { if (x && x.id) ids.add(String(x.id)); });
      });
      return send({ok:true, kws, sp:rvSps([...ids], 1)});
    }
    case 'rival_desc': {
      if (!need()) return;
      if (!khMay(me, 'rival') && !khMay(me, 'build')) return fail('Tài khoản này chưa được cấp quyền xem mục này.', 403);
      return send({ok:true, desc:rvDescs(inp.ids)});
    }
    case 'rival_shops': {
      if (!perm('rival')) return;
      const shops = rvShopScans();
      return send({ok:true, shops, han:rvShopHan(), sp:rvSps(rvShopIds(shops))});
    }
    /* Ảnh của bảng xây dựng — xem imgSave() bên PHP */
    case 'bimg_up': {
      if (!perm('build')) return;
      const r = imgSave(String(inp.build || ''), String(inp.data || ''), String(me.name || ''));
      return r.error ? fail(r.error) : send(Object.assign({ok:true}, r));
    }
    case 'bimg_del': {
      if (!perm('build')) return;
      /* chủ xoá thật; nhân viên chỉ ảnh mình tải, và ảnh vẫn giữ — xem api/index.php */
      if (role() === 'owner'){ imgDb().prepare('DELETE FROM img WHERE id = ?').run(String(inp.id || '')); return send({ok:true}); }
      const im = imgDb().prepare('SELECT by_name FROM img WHERE id = ?').get(String(inp.id || ''));
      if (im && im.by_name !== (me.name || '-')) return fail('Ảnh này do người khác tải lên — chỉ chủ xoá được.', 403);
      return send({ok:true});
    }
    /* 🛡 Lịch sử sửa của nhân viên chỉ có ở máy chủ PHP (api/lib.php revSave…).
       Chạy thử phần này bằng php -S trên bản sao, không qua serve.js. */
    case 'rev_list': { if (!owner()) return; return send({ok:true, rows:[], keep:90}); }
    case 'rev_get': case 'rev_undo': { if (!owner()) return; return fail('Chỉ có trên máy chủ PHP.', 501); }
    case 'rival_shop_save': {
      if (!owner()) return;
      const D = db(); rvTables(D);
      const r = D.prepare('UPDATE rv_shop SET every = ? WHERE id = ?').run(rvShSauTan(inp.every), String(inp.id || ''));
      if (!r.changes) return fail('Không thấy gian hàng này.', 404);
      return send({ok:true});
    }
    case 'rival_shop_del': {
      if (!owner()) return;
      const D = db(); rvTables(D);
      D.prepare('DELETE FROM rv_shscan WHERE shop_id = ?').run(String(inp.id || ''));
      D.prepare('DELETE FROM rv_shdeep WHERE shop_id = ?').run(String(inp.id || ''));
      D.prepare('DELETE FROM rv_shop WHERE id = ?').run(String(inp.id || ''));
      return send({ok:true});
    }
    case 'rival_kw_del': {
      if (!owner()) return;
      const D = db(); rvTables(D);
      D.prepare('DELETE FROM rv_scan WHERE kw_id = ?').run(String(inp.id || ''));
      D.prepare('DELETE FROM rv_vol WHERE kw_id = ?').run(String(inp.id || ''));
      D.prepare('DELETE FROM rv_kw WHERE id = ?').run(String(inp.id || ''));
      D.prepare("UPDATE rv_kw SET up = '' WHERE up = ?").run(String(inp.id || ''));
      return send({ok:true});
    }
    case 'rival_scan_del': {
      if (!owner()) return;
      const D = db(); rvTables(D);
      D.prepare('DELETE FROM rv_scan WHERE kw_id = ? AND date = ? AND src = ?')
        .run(String(inp.kw_id || ''), String(inp.date || ''), String(inp.src || 'metric'));
      D.prepare('DELETE FROM rv_vol WHERE kw_id = ? AND date = ?').run(String(inp.kw_id || ''), String(inp.date || ''));
      return send({ok:true});
    }
    case 'rival_mine': {
      if (!owner()) return;
      const D = db(); rvTables(D);
      const sid = String(inp.shop_id || '').replace(/\D/g, '');
      if (!sid) return fail('Thiếu mã gian hàng.');
      if (inp.on) D.prepare('INSERT INTO rv_mine (shop_id, name) VALUES (?, ?) ON CONFLICT(shop_id) DO UPDATE SET name = excluded.name')
                   .run(sid, [...String(inp.name || '').trim()].slice(0, 120).join(''));
      else D.prepare('DELETE FROM rv_mine WHERE shop_id = ?').run(sid);
      return send({ok:true});
    }

    /* Số liệu cho Báo cáo Ads → Radar — quyền adreport, hoặc ads như trước khi tách */
    case 'ad_radar': {
      if (!need()) return;
      if (!khMay(me, 'adreport') && !khMay(me, 'ads') && !khMay(me, 'adtong')) return fail('Tài khoản này chưa được xem Báo cáo Ads.', 403);
      return send(Object.assign({ok:true, moc:adMocs()}, adRadarData()));
    }
    case 'ad_moc': {
      if (!need()) return;
      if (!khMay(me, 'adreport') && !khMay(me, 'ads') && !khMay(me, 'adtong')) return fail('Tài khoản này chưa được xem Báo cáo Ads.', 403);
      const r = adMocSet(inp, (me && me.name) || '');
      return r.error ? fail(r.error) : send(Object.assign({ok:true}, r));
    }
    /* 💬 Tin khách cần xử lý — xem chatList()/chatAct() bên PHP */
    case 'chat_list': {
      if (!perm('chat')) return;
      return send(Object.assign({ok:true}, chatList()));
    }
    case 'chat_act': {
      if (!perm('chat')) return;
      const r = chatAct(String(inp.conv || ''), String(inp.act || ''), String(inp.text || ''), (me && me.name) || '', inp.tk);
      return r.error ? fail(r.error) : send(Object.assign({ok:true}, chatList()));
    }
    case 'chat_don': {
      if (!perm('chat')) return;
      const r = chatDon(inp, (me && me.name) || '');
      return r.error ? fail(r.error) : send(Object.assign({ok:true, don:r.don}, chatList()));
    }
    /* 🩺 Tình trạng: chỉ tính trên máy chủ PHP (ttDanhSach) — ở đây trả danh sách trống */
    case 'tinh_trang': { if (!owner()) return; return send({ok:true, ds:[]}); }
    case 'ad_ngay': {
      if (!need()) return;
      if (!['adtong', 'adreport', 'ads'].some(q => khMay(me, q))) return fail('Tài khoản này chưa được xem số quảng cáo.', 403);
      return send(Object.assign({ok:true}, adNgay()));
    }
    case 'chat_day': {
      if (!perm('chat')) return;
      const r = chatDay(inp, (me && me.name) || '');
      return r.error ? fail(r.error) : send(Object.assign({ok:true}, chatList()));
    }
    /* Bot ROAS theo giờ — xem botView()/botPause() */
    case 'fs_view': {
      if (!need()) return;
      if (!khMay(me, 'botgio')) return fail('Tài khoản này chưa được mở trang Flash Sale.', 403);
      return send({ok:true, dx:kvGet('fs_dexuat', {}) || {}, ds:kvGet('fs_ds', {}) || {}, ban:kvGet('fs_ban', {}) || {}});
    }
    case 'bot_view': {
      if (!need()) return;
      if (!khMay(me, 'botgio')) return fail('Tài khoản này chưa được mở Bot ROAS giờ.', 403);
      return send(Object.assign({ok:true}, botView()));
    }
    /* 🔬 Khám chuyên sâu — xem botKham() bên PHP */
    case 'bot_kham': {
      if (!need()) return;
      if (!khMay(me, 'botgio')) return fail('Tài khoản này chưa được mở Bot ROAS giờ.', 403);
      const key = String(inp.key || ''), p = key.lastIndexOf('|');
      if (p < 0) return fail('Thiếu chiến dịch.');
      const shop = key.slice(0, p), cid = key.slice(p + 1), D = db();
      const tu = new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10);
      const rows = D.prepare('SELECT date, cost, gmv, orders, conv, impr, clicks, atc FROM ad_raw WHERE shop = ? AND cid = ? AND date >= ? ORDER BY date')
        .all(shop, cid, tu).map(r => [r.date, r.cost | 0, r.gmv | 0, r.orders | 0, r.conv | 0, r.impr | 0, r.clicks | 0, r.atc | 0]);
      const cuoi = (D.prepare('SELECT MAX(date) d FROM ad_raw WHERE shop = ?').get(shop) || {}).d || '';
      const title = (D.prepare('SELECT title FROM ad_meta WHERE shop = ? AND cid = ?').get(shop, cid) || {}).title || '';
      return send({ok:true, rows, cuoi, title});
    }
    case 'bot_pause': {
      if (!owner()) return;
      return send({ok:true, cfg:botPause(!!inp.on, String(inp.key || '').trim().slice(0, 170), (me && me.name) || 'chủ')});
    }
    case 'bot_pick': {
      if (!owner()) return;
      const key = String(inp.key || '').trim().slice(0, 170);
      if (!/\|\d{3,20}$/.test(key)) return fail('Thiếu chiến dịch.');
      return send({ok:true, cfg:botPick(key, !!inp.on, inp.title, (me && me.name) || 'chủ')});
    }
    case 'bot_dn': {
      if (!owner()) return;
      const key = String(inp.key || '').trim().slice(0, 170);
      if (!/\|\d{3,20}$/.test(key)) return fail('Thiếu chiến dịch.');
      return send({ok:true, cfg:botDn(key, !!inp.on, (me && me.name) || 'chủ')});
    }
    case 'bot_setup': {
      if (!owner()) return;
      const r = botSetup(inp.items);
      return r.error ? fail(r.error) : send({ok:true, cfg:r});
    }
    case 'bot_san': {
      if (!owner()) return;
      const key = String(inp.key || '').trim().slice(0, 170);
      if (!key.includes('|')) return fail('Thiếu chiến dịch.');
      const raw = String(inp.san == null ? '' : inp.san).trim().replace(',', '.');
      if (raw !== '' && (!isFinite(+raw) || +raw < 1 || +raw > 50)) return fail('ROAS sàn phải là số từ 1 đến 50 (để trống = bot tự tính).');
      return send({ok:true, cfg:botSan(key, raw === '' ? null : +raw)});
    }
    case 'ad_tg_up': {
      if (!need()) return;
      if (!khMay(me, 'adreport') && !khMay(me, 'ads')) return fail('Tài khoản này chưa được xem Báo cáo Ads.', 403);
      return send({ok:true, tasks:adTgTasks()});
    }
    case 'ad_tg_mute': {
      if (!need()) return;
      if (!khMay(me, 'adreport') && !khMay(me, 'ads')) return fail('Tài khoản này chưa được xem Báo cáo Ads.', 403);
      if (!adTgMute(String(inp.id || ''))) return fail('Gợi ý này không còn nữa.', 404);
      return send({ok:true});
    }

    /* ---- nhận số liệu quảng cáo tự động ---- */
    case 'ingest_list': {
      if (!owner()) return;
      const ds = Object.entries(ingestDevs()).map(([id, d]) => { const x = Object.assign({id}, d); delete x.hash; return x; });
      return send({ok:true, devices:ds, url:`http://localhost:${PORT}/api/ingest.php`, full:kvGet('ingest_full', '') || ''});
    }
    case 'ingest_set': {
      if (!owner()) return;
      const devs = ingestDevs(), id = String(inp.id || '');
      if (!devs[id]) return fail('Không thấy thiết bị này.', 404);
      if (inp.do === 'ok') Object.assign(devs[id], {ok:true, off:false});
      else if (inp.do === 'off') Object.assign(devs[id], {ok:false, off:true});
      else if (inp.do === 'del') delete devs[id];
      else return fail('Không hiểu thao tác.');
      kvSet('ingest_devs', devs);
      return send({ok:true});
    }

    /* ---- Telegram: cùng hợp đồng với bản PHP ---- */
    case 'tg_get': {
      if (!owner()) return;
      const c = tgConfig();
      let key = kvGet('cron_key', '');
      if (!key){ key = crypto.randomBytes(16).toString('hex'); kvSet('cron_key', key); }
      const tasks = kvGet('reminders', []) || [];
      const byFeed = Object.fromEntries(TG_FEEDS.map(f => [f, 0]));
      tasks.forEach(t => { const f = t.feed || 'booking'; if (f in byFeed) byFeed[f]++; });
      const base = `http://localhost:${PORT}/api`;
      return send({ok:true, enabled:!!c.enabled, chat:c.chat, feeds:c.feeds, hasToken:!!c.token,
        cronKey:key, cronUrl:`${base}/cron.php?key=${key}`, hookUrl:`${base}/tg.php`,
        hook:kvGet('tg_hook', null), tasks:tasks.length, byFeed,
        snoozed:Object.keys(kvGet('tg_snooze', {}) || {}).length,
        last:kvGet('tg_last', null), tz:TZ});
    }
    case 'tg_save': {
      if (!owner()) return;
      const c = tgConfig();
      const tok = String(inp.token || '').trim();
      if (tok) c.token = tok;
      if (inp.clearToken) c.token = '';
      c.chat    = String(inp.chat ?? c.chat).trim();
      c.enabled = !!inp.enabled;
      const changedHours = [];
      if (inp.feeds && typeof inp.feeds === 'object'){
        TG_FEEDS.forEach(f => {
          const g = inp.feeds[f];
          if (!g || typeof g !== 'object') return;
          const oldHour = c.feeds[f].hour;
          c.feeds[f] = {on: !!g.on, chat:String(g.chat || '').trim(), topic:String(g.topic || '').trim(),
                        hour: Math.max(0, Math.min(23, g.hour == null ? oldHour : +g.hour || 0)),
                        lead: Math.max(0, Math.min(30, g.lead == null ? c.feeds[f].lead : +g.lead || 0))};
          if (c.feeds[f].hour !== oldHour) changedHours.push(f);
        });
      }
      if (c.enabled && !c.token) return fail('Bật nhắc thì phải có mã bot.');
      if (c.enabled && !TG_FEEDS.some(f => c.feeds[f].on && tgTarget(c, f)[0]))
        return fail('Luồng nào đang bật cũng chưa có chat id — điền chat id chung, hoặc riêng cho từng luồng.');
      kvSet('tg', c);
      /* đổi giờ giữa ngày thì quên "hôm nay đã nhắc rồi" của luồng đó đi */
      if (changedHours.length){
        const last = kvGet('tg_last', {}) || {};
        changedHours.forEach(f => { delete last[f]; });
        kvSet('tg_last', last);
      }
      return send({ok:true, rescheduled:changedHours});
    }
    case 'tg_test': {
      if (!owner()) return;
      const c = tgConfig();
      if (!c.token) return fail('Chưa có mã bot.');
      const list = TG_FEEDS.includes(inp.feed) ? [inp.feed] : TG_FEEDS;
      return (async () => {
        const sent = [];
        for (const f of list){
          if (!c.feeds[f].on && list.length > 1) continue;
          const [chat, topic] = tgTarget(c, f);
          if (!chat){ if (list.length === 1) return fail('Luồng này chưa có chat id.'); continue; }
          const [ok, msg] = await tgSend(c.token, chat,
            `✅ <b>Marketing Hub · ${TG_FEED_LABEL[f]}</b>\nLuồng này nối được rồi. Mỗi ngày lúc ${c.feeds[f].hour} giờ bạn sẽ nhận việc ở đây.`, topic);
          if (!ok) return fail(TG_FEED_LABEL[f] + ': ' + msg);
          sent.push(TG_FEED_LABEL[f]);
        }
        if (!sent.length) return fail('Không luồng nào đang bật và có chat id.');
        return send({ok:true, sent});
      })();
    }
    /* Gửi báo cáo ngày vào Telegram. Khác tg_test ở chỗ KHÔNG đòi quyền chủ:
       người bấm nút là nhân viên nạp file. Đổi lại, chữ bị bọc lại ở đây —
       có tiêu đề cố định và tên người gửi — nên đây không thành một đường
       để nhắn gì tuỳ ý vào Telegram của chủ. */
    case 'tg_report': {
      if (!need()) return;
      if (!khMay(me, 'ads'))
        return fail('Tài khoản này không có quyền Shopee Ads.', 403);
      const c = tgConfig();
      if (!c.token) return fail('Chưa có mã bot.');
      const [chat, topic] = tgTarget(c, 'ads');
      if (!chat) return fail('Luồng Shopee Ads chưa có chat id. Chủ vào Cài đặt để nối trước.');
      const body = String(inp.text || '').slice(0, 3500);
      if (!body.trim()) return fail('Không có gì để gửi.');
      const text = '📊 <b>Báo cáo quảng cáo</b>\n<i>' + tgEsc(me.name || 'nhân viên') +
                   ' gửi từ Marketing Hub</i>\n\n' + tgEsc(body);
      return tgSend(c.token, chat, text, topic).then(([ok, msg]) =>
        ok ? send({ok:true}) : fail('Telegram: ' + msg));
    }
    case 'tg_hook': {
      if (!owner()) return;
      const c = tgConfig();
      if (!c.token) return fail('Chưa có mã bot.');
      if (inp.off)
        return tgApi(c.token, 'deleteWebhook', {}).then(([ok, m]) =>
          ok ? (kvSet('tg_hook', null), send({ok:true, hook:null})) : fail(String(m)));
      /* Telegram chỉ gọi được vào địa chỉ công khai qua https — localhost thì
         không. Bản dev vẫn cho đăng ký để thử phần còn lại, nhưng nói thẳng. */
      return fail('Máy chủ dev chạy ở localhost nên Telegram không gọi ngược vào được. ' +
                  'Bấm nút này trên bản đã upload lên hosting (https) thì mới đăng ký được.');
    }
    case 'remind_set': {
      /* Chỉ chủ. Danh sách trên máy chủ là MỘT bản, ai đẩy sau thì đè lên —
         người chỉ thấy một luồng bài đăng mà đẩy thì Telegram thôi nhắc mọi
         thứ còn lại. Xem chú thích ở pushReminders() trong js/sync.js. */
      if (!owner()) return;
      if (!Array.isArray(inp.tasks)) return fail('Thiếu danh sách tasks');
      kvSet('reminders', inp.tasks.slice(0, 500));
      kvSet('reminders_at', iso());
      if (Array.isArray(inp.products)) kvSet('products', inp.products.slice(0, 300));
      return send({ok:true, tasks:Math.min(inp.tasks.length, 500)});
    }

    case 'stats': {
      if (!owner()) return;
      const q = sql => db().prepare(sql).get();
      const f = path.join(__dirname, 'api/data/dev.sqlite');
      return send({ok:true,
        records: q('SELECT COUNT(*) c FROM items WHERE deleted = 0').c,
        trashed: q('SELECT COUNT(*) c FROM items WHERE deleted = 1').c,
        devices: q('SELECT COUNT(*) c FROM sessions').c,
        last:    q('SELECT MAX(updated_at) m FROM items').m,
        size:    fs.existsSync(f) ? fs.statSync(f).size : 0,
        /* Bản giả lập luôn chạy trên máy bạn nên không có chuyện "nằm trong
           public_html". Vẫn trả đủ khoá để màn Cài đặt không phải viết hai
           nhánh cho hai máy chủ. */
        db: f, cfg: 'serve.js (máy của bạn)', inWeb: false, safeDir: path.dirname(f)});
    }
  }
  return fail('Không hiểu yêu cầu: ' + inp.action, 404);
}

/* ---------------- cron: bản Node của api/cron.php ---------------- */
async function cron(req, res){
  const q = new URL(req.url, 'http://x').searchParams;
  const txt = (s, code = 200) => {
    res.writeHead(code, {'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'no-store'});
    res.end(s + '\n');
  };
  const want = kvGet('cron_key', '');
  if (!want) return txt('Chưa có khoá cron. Mở app → Cài đặt → Nhắc qua Telegram để tạo.', 503);
  if (q.get('key') !== want) return txt('Sai khoá.', 403);

  const c = tgConfig();
  if (!c.enabled) return txt('Đang tắt nhắc.');
  if (!c.token)   return txt('Chưa đặt mã bot.');

  const nowVn = vnNow(), force = q.get('force') === '1', nowIso = iso();
  if (cron.dang) return txt('Lượt trước chưa gửi xong.');
  cron.dang = true;
  try { return txt(await cronGui(c, nowVn, force, nowIso)); } finally { cron.dang = false; }
}
async function cronGui(c, nowVn, force, nowIso){
  /* $canNhac và $ghiLast bên api/cron.php: đọc lại từ sổ mỗi lần gọi, vì gửi xong một tin là
     có thể đã có người bấm xong / hoãn / dời việc đứng sau */
  const canNhac = (feed, limit) => {
    let tasks = kvGet('reminders', []) || [];
    try { tasks = tasks.concat(adTgTasks()); } catch(e){}
    try { tasks = tasks.concat(rvNhac().tasks); } catch(e){}
    const snooze = kvGet('tg_snooze', {}) || {}, luc = iso(), L = (kvGet('tg_last', {}) || {})[feed] || {};
    const due = tasks.filter(t => (t.feed || 'booking') === feed && t.due && t.due <= limit && String(snooze[String(t.id || '')] || '') <= luc);
    const sent = L.date === nowVn.date ? (L.ids || []) : [];
    return [due, due.filter(t => !sent.includes(String(t.id || '')))];
  };
  const ghiLast = (feed, sua) => {
    const last = kvGet('tg_last', {}) || {}, L = last[feed] || {};
    const [ids, them] = sua(L.date === nowVn.date ? (L.ids || []).slice() : []);
    last[feed] = Object.assign({date:nowVn.date, ids:[...new Set(ids)], at:nowIso}, them);
    kvSet('tg_last', last);
  };
  /* dọn các lệnh hoãn đã hết hạn cho bảng khỏi phình */
  kvSet('tg_snooze', Object.fromEntries(
    Object.entries(kvGet('tg_snooze', {}) || {}).filter(([, until]) => String(until) > nowIso)));

  const report = [];

  for (const feed of TG_FEEDS){
    const g = c.feeds[feed], label = TG_FEED_LABEL[feed];
    if (!g.on){ report.push(`${label}: tắt`); continue; }
    const [chat, topic] = tgTarget(c, feed);
    if (!chat){ report.push(`${label}: chưa có chat id`); continue; }
    if (!force && nowVn.hour < g.hour){
      report.push(`${label}: chưa tới ${g.hour} giờ (bây giờ ${nowVn.hm})`);
      continue;
    }

    /* hạn + tầm báo trước; xem chú thích trong api/cron.php */
    const limit = g.lead > 0
      ? new Date(Date.parse(nowVn.date + 'T00:00:00Z') + g.lead * 86400e3).toISOString().slice(0,10)
      : nowVn.date;
    const [due, fresh] = canNhac(feed, limit);
    fresh.sort((a,b) => a.due.localeCompare(b.due));
    if (!fresh.length){
      report.push(`${label}: không có việc mới (${due.length} tới hạn, đã nhắc hết)`);
      continue;
    }

    const CAP = 12, show = fresh.slice(0, CAP);
    let err = '';
    if (show.length > 1){
      const [ok, m] = await tgSend(c.token, chat, tgFeedHead(feed, fresh.length, nowVn.date), topic);
      if (!ok) err = m;
    }
    let gui = 0, hong = '';
    if (!err){
      for (const t0 of show){
        const id = String(t0.id || ''), t = canNhac(feed, limit)[1].find(x => String(x.id || '') === id);
        if (!t) continue;
        ghiLast(feed, ids => [ids.concat(id), {n:gui + 1}]);      // ghi "đã nhắc" TRƯỚC khi gửi — xem api/cron.php
        const [ok, m] = await tgSend(c.token, chat, tgTaskText(t, nowVn.date), topic, tgTaskKeys(t));
        if (!ok){ err = m; hong = id; break; }
        gui++;
      }
    }
    if (!err && fresh.length > CAP)
      await tgSend(c.token, chat, `…và ${fresh.length - CAP} việc nữa — mở app để xem hết.`, topic);

    if (err) ghiLast(feed, ids => [ids.filter(x => x !== hong), {n:gui, error:err}]);
    report.push(`${label}: ` + (err ? `hỏng sau ${gui} tin — ${err}` : `đã gửi ${gui} việc`));
  }
  return report.join('\n');
}

/* ---------------- webhook: bản Node của api/tg.php ---------------- */
async function tgHook(req, res, body){
  const txt = (s, code = 200) => {
    res.writeHead(code, {'Content-Type':'text/plain; charset=utf-8'});
    res.end(s);
  };
  const secret = kvGet('tg_secret', '');
  if (!secret || req.headers['x-telegram-bot-api-secret-token'] !== secret) return txt('no', 403);

  const c = tgConfig();
  if (!c.token) return txt('chưa có mã bot');
  let up; try { up = JSON.parse(body); } catch(e){ return txt('không đọc được'); }

  const nowVn = vnNow();

  if (up.message){
    const chat = String(up.message.chat?.id || ''), th = String(up.message.message_thread_id || '');
    const text = String(up.message.text || '').trim();
    if (!chat) return txt('ok');

    /* chỉ chat đã khai trong Cài đặt mới được ghi dữ liệu — xem api/tg.php */
    const known = [c.chat, ...TG_FEEDS.map(f => c.feeds[f].chat)].filter(Boolean);
    const trusted = known.includes(chat);

    if (!trusted || !text || tgNorm(text) === 'id'){
      let t = 'Chat id của chỗ này:\n<code>' + tgEsc(chat) + '</code>';
      if (th) t += '\n\nNhánh (topic) id:\n<code>' + tgEsc(th) + '</code>';
      t += '\n\nDán vào app → Cài đặt → Nhắc qua Telegram.';
      if (!trusted) t += '\n\n<i>Chat này chưa được khai trong Cài đặt nên mình chưa nhận số liệu ở đây.</i>';
      await tgSend(c.token, chat, t, th);
      return txt('ok');
    }

    const help = 'Cách ghi số liệu quảng cáo:\n'
      + '<code>&lt;sản phẩm&gt; &lt;chi phí&gt; &lt;lượt xem&gt; &lt;click&gt; &lt;đơn&gt; &lt;GMV&gt;</code>\n\n'
      + 'Ví dụ:\n<code>sunya 2tr9 630k 9100 341 29tr4</code>\n\n'
      + 'Đúng 5 con số, theo thứ tự trên. Viết tắt <code>2tr9</code>, <code>630k</code> đều hiểu.\n'
      + 'Kỳ đo mặc định là 7 ngày gần nhất. Nhắn <code>id</code> để xem chat id.';
    if (['help','huong dan'].includes(tgNorm(text)) || text === '/start'){
      await tgSend(c.token, chat, help, th);
      return txt('ok');
    }

    const parts = text.split(/\s+/);
    if (parts.length < 6){
      await tgSend(c.token, chat, 'Mình cần tên sản phẩm và <b>5</b> con số.\n\n' + help, th);
      return txt('ok');
    }
    const nums = parts.slice(-5), name = parts.slice(0, -5).join(' ');
    const vals = [];
    for (const n of nums){
      const v = tgNumber(n);
      if (v === null){
        await tgSend(c.token, chat, 'Không đọc được con số <code>' + tgEsc(n) + '</code>.\n\n' + help, th);
        return txt('ok');
      }
      vals.push(v);
    }
    const [cost, imp, clicks, orders, gmv] = vals;
    const [pid, pname] = tgFindProduct(name);
    if (pid === null){
      await tgSend(c.token, chat, pname + '\n\nBạn gõ: <code>' + tgEsc(name) + '</code>', th);
      return txt('ok');
    }

    const to = nowVn.date;
    const from = new Date(Date.parse(to + 'T00:00:00Z') - 6*86400e3).toISOString().slice(0,10);
    const id = itemNew('adperiods', {productId:pid, from, to, cost, impressions:imp,
      clicks, orders, gmv, note:'ghi qua Telegram', label:'', actionId:''});

    const roas = cost > 0 ? gmv / cost : 0;
    const fmt = n => Number(n).toLocaleString('vi-VN');
    const msg = '✅ Đã ghi <b>' + tgEsc(pname) + '</b>\n'
      + dmy(from).slice(0,5) + '–' + dmy(to) + '\n\n'
      + 'Chi phí: ' + fmt(cost) + 'đ\n' + 'Lượt xem: ' + fmt(imp) + '\n'
      + 'Click: ' + fmt(clicks) + '\n' + 'Đơn: ' + fmt(orders) + '\n'
      + 'GMV: ' + fmt(gmv) + 'đ\n\n'
      + '<b>ROAS ' + roas.toFixed(2).replace('.', ',') + 'x</b>'
      + (cost > 0 ? ' · ' + fmt(Math.round(cost / Math.max(1, orders))) + 'đ/đơn' : '');
    await tgSend(c.token, chat, msg, th, [[{text:'↩︎ Ghi sai, xoá đi', callback_data:`1|undo|${id}`}]]);
    return txt('ok');
  }
  if (!up.callback_query) return txt('ok');

  const q = up.callback_query;
  const qid = String(q.id || ''), chat = String(q.message?.chat?.id || '');
  const mid = String(q.message?.message_id || ''), text = String(q.message?.text || '');
  const answer = m => qid ? tgApi(c.token, 'answerCallbackQuery', {callback_query_id:qid, text:m}) : null;
  const stamp = line => (chat && mid) ? tgApi(c.token, 'editMessageText', {
    chat_id:chat, message_id:mid, text: tgEsc(text) + '\n\n— ' + line,
    parse_mode:'HTML', reply_markup:{inline_keyboard:[]}}) : null;

  const parts = String(q.data || '').split('|');
  if (parts.length < 3 || parts[0] !== '1'){ await answer('Nút này của bản cũ, mở app làm giúp nhé.'); return txt('ok'); }
  const [, op, taskId] = parts;

  /* hoàn tác kỳ số liệu bot vừa ghi — không liên quan danh sách nhắc */
  if (op === 'undo'){
    const r = db().prepare('UPDATE items SET deleted = 1, updated_at = ? WHERE kind = ? AND item_id = ?')
                  .run(isoSau(itemLuc('adperiods', taskId)), 'adperiods', taskId);
    if (r.changes > 0){ await answer('Đã xoá kỳ vừa ghi'); await stamp('<b>đã xoá</b>'); }
    else await answer('Không tìm thấy kỳ đó nữa');
    return txt('ok');
  }

  const tasks = kvGet('reminders', []) || [];
  const tIdx = tasks.findIndex(t => String(t.id || '') === taskId);
  /* việc máy chủ tự dựng (gợi ý nâng ROAS mục tiêu) không nằm trong danh sách app đẩy lên — xem api/tg.php */
  let tuDung = null;
  if (tIdx < 0){ try { tuDung = adTgTasks().find(t => t.id === taskId) || null; } catch(e){} }
  if (tIdx < 0 && !tuDung){ try { tuDung = rvNhac().tasks.find(t => t.id === taskId) || null; } catch(e){} }
  if (tIdx < 0 && !tuDung){
    await answer('Việc này không còn trong danh sách — có lẽ đã xong rồi.');
    await stamp('việc này không còn nữa');
    return txt('ok');
  }
  const task = tuDung || tasks[tIdx], feed = task.feed || 'booking';
  const unsend = () => {
    const last = kvGet('tg_last', {}) || {};
    if (!last[feed] || !last[feed].ids) return;
    last[feed].ids = last[feed].ids.filter(x => String(x) !== taskId);
    kvSet('tg_last', last);
  };

  if (op === 'done'){
    /* việc máy chủ tự dựng: "xong" là ngừng nhắc (adTgMute) — xem api/tg.php */
    if (task.auto){
      adTgMute(taskId);
      await answer('Đã ghi nhận ✅');
      await stamp(`<b>đã xử lý</b> · ${nowVn.hm} ${dmy(nowVn.date).slice(0,5)} · không nhắc lại tới khi mục tiêu đổi, hoặc sau ${AD_TG_IM} ngày`);
      return txt('ok');
    }
    if (!task.doneSet){ await answer('Việc này không đánh dấu xong từ đây được.'); return txt('ok'); }
    const [ok, msg] = itemApply(task.ref || {}, task.doneSet, nowVn.date);
    if (!ok){ await answer(msg); await stamp(msg); return txt('ok'); }
    tasks.splice(tIdx, 1);
    kvSet('reminders', tasks);
    await answer('Đã ghi nhận ✅');
    await stamp(`<b>đã xong</b> · ${nowVn.hm} ${dmy(nowVn.date).slice(0,5)}`);
    return txt('ok');
  }
  if (op === 's4' || op === 's12'){
    const h = op === 's4' ? 4 : 12;
    const to = new Date(Date.now() + h * 3600e3);
    const sn = kvGet('tg_snooze', {}) || {};
    sn[taskId] = to.toISOString();
    kvSet('tg_snooze', sn);
    unsend();
    const hm = new Intl.DateTimeFormat('en-GB', {timeZone:TZ, hour:'2-digit', minute:'2-digit', hour12:false}).format(to);
    await answer('Sẽ nhắc lại lúc ' + hm);
    await stamp(`hoãn tới <b>${hm}</b> · hạn cũ giữ nguyên`);
    return txt('ok');
  }
  if (op === 'd1' || op === 'd3'){
    if (!task.dueField){ await answer('Việc này không dời hạn từ đây được.'); return txt('ok'); }
    const n = op === 'd1' ? 1 : 3;
    const dt = new Date(Date.parse(nowVn.date + 'T00:00:00Z') + n * 86400e3);
    const nu = dt.toISOString().slice(0, 10);
    const [ok, msg] = itemApply(task.ref || {}, {[task.dueField]: nu}, nowVn.date);
    if (!ok){ await answer(msg); await stamp(msg); return txt('ok'); }
    /* sửa luôn ngày trong danh sách nhắc, không thì mai cron đọc ngày cũ */
    tasks[tIdx].due = nu;
    kvSet('reminders', tasks);
    unsend();
    await answer('Đã dời hạn sang ' + dmy(nu).slice(0,5));
    await stamp(`dời hạn sang <b>${dmy(nu)}</b>`);
    return txt('ok');
  }
  await answer('Không hiểu nút này.');
  return txt('ok');
}

/* ---------------- nhận số liệu quảng cáo tự động: bản Node của api/ingest.php ----------------
   Cùng luật từng dòng với adIngest() trong api/lib.php. Sửa bên này thì sửa cả bên kia. */
const ING_MAX_PENDING = 5, ING_DAY_KEEP = 45, ING_TG_HO = 3;
const ingestDevs = () => { const d = kvGet('ingest_devs', {}); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; };
function ingestDevice(tok, label, ip){
  const h = sha(tok), devs = ingestDevs();
  for (const [id, d] of Object.entries(devs)){
    if (d.hash !== h) continue;
    if (d.ok) return ['ok', id];
    return [d.off ? 'off' : 'pending', id];
  }
  const cho = Object.entries(devs).filter(([, d]) => !d.ok && !d.off)
    .sort((a, b) => String(a[1].firstAt).localeCompare(String(b[1].firstAt)));
  if (cho.length >= ING_MAX_PENDING) delete devs[cho[0][0]];
  const id = 'dv' + crypto.randomBytes(4).toString('hex');
  devs[id] = {hash:h, label:(String(label || '').trim() || 'Không tên').slice(0, 80), ok:false, off:false,
              firstAt:new Date().toISOString(), lastAt:new Date().toISOString(), ip:ip || '', last:null};
  kvSet('ingest_devs', devs);
  return ['pending', id];
}
function ingestTouch(id, r){
  const devs = ingestDevs();
  if (!devs[id]) return;
  devs[id].lastAt = new Date().toISOString();
  devs[id].last = {rows:r.rows, shops:r.shops, dates:r.dates, adcamps:r.adcamps, addays:r.addays};
  if ((r.span || 0) >= 28) devs[id].full = new Date().toISOString();
  kvSet('ingest_devs', devs);
}
const ingestNeedFull = id => !(ingestDevs()[id] || {}).full;
function ingCsv(text){
  text = String(text || '').replace(/^﻿/, '');
  if (!text.trim()) return [];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++){
    const c = text[i];
    if (q){
      if (c === '"'){ if (text[i+1] === '"'){ cell += '"'; i++; } else q = false; }
      else cell += c;
      continue;
    }
    if (c === '"'){ q = true; continue; }
    if (c === ','){ row.push(cell); cell = ''; continue; }
    if (c === '\r') continue;
    if (c === '\n'){ row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += c;
  }
  if (cell !== '' || row.length){ row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim());
  return rows.filter(r => !(r.length === 1 && !r[0].trim()))
             .map(r => Object.fromEntries(head.map((h, i) => [h, r[i] == null ? '' : r[i]])));
}
const ingId = v => { const s = String(v == null ? '' : v).trim(); if (!s || s.toLowerCase() === 'nan') return '';
                     const m = s.match(/^(\d+)(\.0+)?$/); return m ? m[1] : s; };
const ingStatus = st => { const s = String(st || '').trim().toLowerCase();
  return ['ongoing','running','active','scheduled','normal'].includes(s) ? 'Đang diễn ra' : s === 'paused' ? 'Tạm dừng' : 'Đã dừng'; };
const ingBid = m => { const t = String(m.type || '').toLowerCase();
  if (+m.roas_target > 0) return 'Tối đa Doanh thu Tùy chỉnh ROAS';
  if (t.includes('shop') || t.includes('gmv') || t.includes('auto')) return 'GMV Max Auto Bidding (Shop)';
  return String(m.type || ''); };
const ingKey = (sku, name) => (sku ? 's:' + sku + '|' : '') + 'n:' + String(name || '').trim().toLowerCase();
const ingExists = (kind, id) => !!db().prepare('SELECT 1 FROM items WHERE kind = ? AND item_id = ?').get(kind, id);
function ingItemSave(kind, id, data, co){
  const at = isoSau(co ? itemLuc(kind, id) : '');
  Object.assign(data, {id, updatedAt:at, deleted:false, by:'auto'});
  const j = JSON.stringify(data);
  if (co) db().prepare('UPDATE items SET data = ?, updated_at = ?, deleted = 0 WHERE kind = ? AND item_id = ?').run(j, at, kind, id);
  else    db().prepare('INSERT INTO items (kind, item_id, data, updated_at, deleted) VALUES (?,?,?,?,0)').run(kind, id, j, at);
}
const ingItems = kind => db().prepare('SELECT item_id, data FROM items WHERE kind = ? AND deleted = 0').all(kind)
  .map(r => { try { return Object.assign(JSON.parse(r.data), {id:r.item_id}); } catch(e){ return null; } }).filter(Boolean);
function ingGom(rows, nhan){
  const g = {};
  rows.forEach(t => {
    const [sku, name, st, bid] = nhan(String(t.cid));
    const k = ingKey(sku, name);
    if (!g[k]){ g[k] = Object.assign({}, t, {sku, name, st, bid}); return; }
    ['cost','gmv','orders','sold','impr','clicks'].forEach(f => g[k][f] = (+g[k][f] || 0) + (+t[f] || 0));
    if (st === 'Đang diễn ra') g[k].st = st;
  });
  return g;
}
const lastDay = ym => { const [y, m] = ym.split('-').map(Number); return ym + '-' + String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0'); };
/* Kho thô số liệu quảng cáo — giống adTables() bên PHP: tạo nếu chưa có, thêm
   các cột ra đời sau (conv, atc, budget, start) cho kho cũ. */
function adTables(D){
  D.exec(`CREATE TABLE IF NOT EXISTS ad_raw (shop TEXT NOT NULL, cid TEXT NOT NULL, date TEXT NOT NULL,
      cost INTEGER, gmv INTEGER, orders INTEGER, sold INTEGER, impr INTEGER, clicks INTEGER,
      PRIMARY KEY (shop, cid, date));
    CREATE TABLE IF NOT EXISTS ad_meta (shop TEXT NOT NULL, cid TEXT NOT NULL, title TEXT,
      type TEXT, state TEXT, roas REAL, item TEXT, PRIMARY KEY (shop, cid));
    CREATE TABLE IF NOT EXISTS ad_tg_log (shop TEXT NOT NULL, cid TEXT NOT NULL, date TEXT NOT NULL,
      old REAL, new REAL, PRIMARY KEY (shop, cid, date))`);
  const them = {ad_raw:{conv:'INTEGER', atc:'INTEGER'}, ad_meta:{budget:'INTEGER', start:'INTEGER'}};
  Object.entries(them).forEach(([bang, cot]) => {
    const co = D.prepare(`PRAGMA table_info(${bang})`).all().map(r => r.name);
    Object.entries(cot).forEach(([ten, kieu]) => { if (!co.includes(ten)) D.exec(`ALTER TABLE ${bang} ADD COLUMN ${ten} ${kieu}`); });
  });
}
/* Số liệu cho Radar — giống adRadarData() bên PHP */
/* Mốc cải tiến sản phẩm — bản Node của adMocs()/adMocSet() trong api/lib.php */
function adMocs(){ const m = kvGet('ad_moc', {}); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; }
function adMocSet(inp, by){
  const key = String(inp.key || '').trim().slice(0, 170);
  if (!key || !key.includes('|')) return {error:'Thiếu chiến dịch.'};
  const all = adMocs();
  let ds = Array.isArray(all[key]) ? all[key] : [];
  const xoa = String(inp.del || '').trim();
  if (xoa) ds = ds.filter(x => String(x.id || '') !== xoa);
  else {
    const date = String(inp.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return {error:'Ngày không hợp lệ.'};
    const note = String(inp.note || '').trim().slice(0, 160);
    if (!note) return {error:'Ghi ngắn đã sửa gì (vd. Đổi ảnh bìa).'};
    ds.push({id:crypto.randomBytes(5).toString('hex'), date, note, by:String(by).slice(0, 60), at:new Date().toISOString().slice(0, 19) + 'Z'});
    ds.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    ds = ds.slice(-20);
  }
  if (ds.length) all[key] = ds; else delete all[key];
  kvSet('ad_moc', all);
  return {moc:all};
}
/* Số quảng cáo cộng theo gian hàng + ngày — bản Node của adNgay() (api/lib.php) */
function adNgay(soNgay = 400){
  const D = db(); adTables(D); botTables();
  const nay = vnNow().date, tu = ngayCong(nay, -soNgay), o = {}, gio = {};
  const dat = (r, src) => { const s = o[r.shop] = o[r.shop] || {}; if (!s[r.date]) s[r.date] = [r.c, r.g, r.v, r.k].map(x => Math.round(x || 0)).concat(src); };
  D.prepare('SELECT shop, date, SUM(cost) c, SUM(gmv) g, SUM(conv) v, SUM(clicks) k FROM ad_raw WHERE date >= ? GROUP BY shop, date').all(tu).forEach(r => dat(r, 'r'));
  D.prepare('SELECT shop, date, SUM(cost) c, SUM(gmv) g, SUM(orders) v, SUM(clicks) k, MAX(CASE WHEN cost > 0 THEN hour ELSE -1 END) h FROM bot_hour WHERE date >= ? GROUP BY shop, date')
    .all(tu).forEach(r => { if (r.date === nay && r.h >= 0) gio[r.shop] = r.h; dat(r, 'b'); });
  const shops = Object.keys(o).sort();
  return {shops, ngay: shops.flatMap((t, i) => Object.keys(o[t]).sort().map(d => [i, d, ...o[t][d]])), gio, nay};
}
function adRadarData(soNgay = 400){
  const D = db(); adTables(D);
  const now = vnNow().date, g = new Date(now + 'T00:00:00Z'); g.setUTCDate(g.getUTCDate() - soNgay);
  const rows = D.prepare(`SELECT shop, cid, date, cost, gmv, orders, conv, sold, impr, clicks, atc
      FROM ad_raw WHERE date >= ? ORDER BY date`).all(g.toISOString().slice(0, 10));
  const out = {updated:now, dates:[], shops:[], camps:[]};
  if (!rows.length) return out;
  const d0 = rows[0].date, dl = rows[rows.length - 1].date, t0 = Date.parse(d0 + 'T00:00:00Z');
  for (let t = t0; ; t += 864e5){ const d = new Date(t).toISOString().slice(0, 10); if (d > dl) break; out.dates.push(d); }
  const shopIdx = {}, camp = new Map();
  rows.forEach(r => {
    if (!(r.shop in shopIdx)){ shopIdx[r.shop] = out.shops.length; out.shops.push(r.shop); }
    const k = r.shop + '\0' + r.cid;
    if (!camp.has(k)) camp.set(k, {s:shopIdx[r.shop], id:String(r.cid), d:{}});
    camp.get(k).d[String(Math.round((Date.parse(r.date + 'T00:00:00Z') - t0) / 864e5))] =
      [r.cost, r.gmv, r.orders, r.conv, r.sold, r.impr, r.clicks, r.atc].map(v => Math.trunc(+v || 0));
  });
  const meta = Object.fromEntries(D.prepare('SELECT * FROM ad_meta').all().map(m => [m.shop + '\0' + m.cid, m]));
  const doi = {};
  D.prepare('SELECT * FROM ad_tg_log ORDER BY date').all().forEach(r =>
    (doi[r.shop + '\0' + r.cid] = doi[r.shop + '\0' + r.cid] || []).push([String(r.date), +r.old || 0, +r.new || 0]));
  out.tgUp = adTgUp();
  camp.forEach((c, k) => { const m = meta[k] || {};
    if (doi[k]) c.tgc = doi[k].slice(-5);
    out.camps.push(Object.assign(c, {t:String(m.title || '').trim() || 'Chiến dịch ' + c.id,
      ty:String(m.type || ''), st:String(m.state || ''), b:Math.trunc(+m.budget || 0), tg:+m.roas || 0,
      item:String(m.item || ''), start:Math.trunc(+m.start || 0)})); });
  return out;
}
/* Gợi ý nâng ROAS mục tiêu — giống adTgUp() bên PHP, xem chú thích ở đó
   (luật, vì sao phải cả ba ngày đều đạt, và nút "Đã xử lý") */
const AD_TG_NGAY = 3, AD_TG_VUOT = 1.15, AD_TG_CHI = 45000, AD_TG_DON = 3,
      AD_TG_BUOC = 1.15, AD_TG_CHUA = 0.9, AD_TG_CU = 4, AD_TG_IM = 14;
const ngayCong = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const lam1 = v => Math.round(v * 10) / 10;
const adTgId = (shop, cid) => 'tgup_' + crypto.createHash('sha1').update(shop + '|' + cid).digest('hex').slice(0, 12);
/* chiến dịch bot đang tự chỉnh — xem chú thích ở adBotChinh() bên PHP */
function adBotChinh(){
  const o = {};
  try {
    botTables();
    const moc = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 19) + 'Z';
    db().prepare('SELECT shop, cid, data, at FROM bot_camp').all().forEach(r => {
      let d = {}; try { d = JSON.parse(r.data) || {}; } catch(e){}
      if (d.managed && d.live !== false && String(r.at) > moc) o[r.shop + '\0' + r.cid] = true;
    });
  } catch(e){}
  return o;
}
function adTgUp(){
  const D = db(); adTables(D);
  const botChinh = adBotChinh();
  const quaCu = ngayCong(vnNow().date, -AD_TG_CU), imTu = ngayCong(vnNow().date, -AD_TG_IM);
  const im = kvGet('ad_tg_mute', {}) || {};
  const cuoi = Object.fromEntries(D.prepare('SELECT shop, MAX(date) d FROM ad_raw GROUP BY shop').all().map(r => [r.shop, String(r.d)]));
  const doi = {};
  D.prepare('SELECT * FROM ad_tg_log ORDER BY date').all().forEach(r => { doi[r.shop + '\0' + r.cid] = r; });
  const q = D.prepare('SELECT cost, gmv, orders FROM ad_raw WHERE shop = ? AND cid = ? AND date BETWEEN ? AND ?');
  const out = [];
  D.prepare("SELECT * FROM ad_meta WHERE roas > 0 AND state = 'ongoing'").all().forEach(m => {
    const shop = String(m.shop), cid = String(m.cid), tg = +m.roas, den = cuoi[shop] || '';
    if (botChinh[shop + '\0' + cid]) return;
    if (!den || den < quaCu) return;
    const tu = ngayCong(den, -(AD_TG_NGAY - 1)), c = doi[shop + '\0' + cid] || null;
    if (c && String(c.date) > tu) return;
    let cost = 0, gmv = 0, don = 0, dat = 0;
    q.all(shop, cid, tu, den).forEach(r => {
      cost += Math.trunc(+r.cost || 0); gmv += Math.trunc(+r.gmv || 0); don += Math.trunc(+r.orders || 0);
      if (+r.cost > 0 && +r.gmv / +r.cost >= tg) dat++;
    });
    if (cost < AD_TG_CHI || don < AD_TG_DON || dat < AD_TG_NGAY) return;
    const r3 = gmv / cost;
    if (r3 < tg * AD_TG_VUOT) return;
    const id = adTgId(shop, cid), i0 = im[id] && typeof im[id] === 'object' ? im[id] : null;
    if (i0 && Math.abs((+i0.tg || 0) - tg) < 0.001 && String(i0.at || '') > imTu) return;
    out.push({id, shop, cid, t:String(m.title || '').trim() || 'Chiến dịch ' + cid, item:String(m.item || ''), tg,
              r3:Math.round(r3 * 100) / 100, cost, gmv, orders:don, from:tu, to:den,
              goi:lam1(Math.max(tg + 0.1, Math.min(tg * AD_TG_BUOC, r3 * AD_TG_CHUA))),
              doi: c ? [String(c.date), +c.old || 0, +c.new || 0] : null});
  });
  return out.sort((a, b) => b.cost - a.cost);
}
/* "Đã xử lý" — như adTgMute() bên PHP */
function adTgMute(id){
  const x = adTgUp().find(y => y.id === id);
  if (!x) return false;
  const cu = ngayCong(vnNow().date, -60);
  const im = Object.fromEntries(Object.entries(kvGet('ad_tg_mute', {}) || {})
    .filter(([, v]) => v && typeof v === 'object' && String(v.at || '') >= cu));
  im[id] = {tg:x.tg, at:vnNow().date};
  kvSet('ad_tg_mute', im);
  return true;
}
/* như adTgTasks() bên PHP */
function adTgTasks(){
  const nay = vnNow().date;
  const so = v => { const t = (+v).toFixed(2).replace(/0+$/, '').replace(/\.$/, ''); const [a, b] = t.split('.');
                    return a.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (b ? ',' + b : ''); };
  const ng = d => d.slice(8, 10) + '/' + d.slice(5, 7);
  return adTgUp().map(x => ({
    id:x.id,
    feed:'ads', due:nay, icon:'🎯', auto:true,
    title:'Nâng ROAS mục tiêu ' + so(x.tg) + ' → ' + so(x.goi) + ': ' + x.t,
    sub:x.shop + ' · ' + AD_TG_NGAY + ' ngày ' + ng(x.from) + '–' + ng(x.to) + ' ngày nào cũng đạt mục tiêu, ROAS gộp '
       + so(x.r3) + ' (vượt ' + Math.round((x.r3 / x.tg - 1) * 100) + '%) · ' + x.orders + ' đơn · chi '
       + so(x.cost) + 'đ. Giữ mục tiêu cũ thì Shopee sẽ đẩy chi tiêu lên.',
    ref:{kind:'radar', shop:x.shop, cid:x.cid},
    doneLabel:'✅ Đã xử lý', doneSet:{im:1},
    x}));
}
function adIngest(histCsv, campCsv){
  const D = db();
  adTables(D);
  const meta = ingCsv(campCsv), rows = ingCsv(histCsv);
  const homNay = vnNow().date, thangNay = homNay.slice(0, 7);
  const g = new Date(homNay + 'T00:00:00Z'); g.setUTCDate(g.getUTCDate() - ING_DAY_KEEP);
  const giuTu = g.toISOString().slice(0, 10);

  D.exec('BEGIN');
  const insM = D.prepare(`INSERT INTO ad_meta (shop,cid,title,type,state,roas,item,budget,start) VALUES (?,?,?,?,?,?,?,?,?)
      ON CONFLICT(shop,cid) DO UPDATE SET title=excluded.title, type=excluded.type, state=excluded.state,
      roas=excluded.roas, item=excluded.item, budget=excluded.budget, start=excluded.start`);
  /* mục tiêu đang lưu — xem chú thích ở adIngest() bên PHP */
  const tgCu = Object.fromEntries(D.prepare('SELECT shop, cid, roas FROM ad_meta').all().map(r => [r.shop + '\0' + r.cid, +r.roas || 0]));
  const insL = D.prepare(`INSERT INTO ad_tg_log (shop, cid, date, old, new) VALUES (?,?,?,?,?)
      ON CONFLICT(shop, cid, date) DO UPDATE SET new = excluded.new`);
  const tgTu = ngayCong(homNay, -ING_TG_HO);
  const tgLien = Object.fromEntries(D.prepare('SELECT shop, MAX(date) d FROM ad_raw GROUP BY shop').all().map(r => [r.shop, String(r.d) >= tgTu]));
  const botChinh = adBotChinh();
  meta.forEach(m => {
    const shop = String(m.shop || '').trim(), cid = ingId(m.campaign_id);
    const k = shop + '\0' + cid, tgMoi = +m.roas_target || 0;
    if (shop && cid && tgLien[shop] && !botChinh[k] && k in tgCu && Math.abs(tgCu[k] - tgMoi) > 0.001) insL.run(shop, cid, homNay, tgCu[k], tgMoi);
    if (shop && cid) insM.run(shop, cid, String(m.title || '').trim(), String(m.type || ''), String(m.state || ''),
                              +m.roas_target || 0, ingId(m.item_id), Math.round(+m.budget || 0), Math.round(+m.start_time || 0));
  });
  const insR = D.prepare(`INSERT INTO ad_raw (shop,cid,date,cost,gmv,orders,sold,impr,clicks,conv,atc)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(shop,cid,date) DO UPDATE SET cost=excluded.cost, gmv=excluded.gmv, orders=excluded.orders,
      sold=excluded.sold, impr=excluded.impr, clicks=excluded.clicks, conv=excluded.conv, atc=excluded.atc`);
  const dung = {}; let n = 0;
  rows.forEach(r => {
    const shop = String(r.shop || '').trim(), cid = ingId(r.campaign_id), date = String(r.date || '');
    if (!shop || !cid || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= homNay) return;
    insR.run(shop, cid, date, Math.round(+r.cost || 0), Math.round(+r.gmv || 0), Math.trunc(+r.orders || 0),
             Math.trunc(+r.sold || 0), Math.trunc(+r.impr || 0), Math.trunc(+r.clicks || 0),
             Math.trunc(+r.conv || 0), Math.trunc(+r.atc || 0));
    (dung[shop] = dung[shop] || {})[date] = true;
    n++;
  });
  D.exec('COMMIT');

  const shops = ingItems('shops'), shopId = {};
  Object.keys(dung).forEach(ten => {
    let co = shops.find(s => String(s.name || '').trim().toLowerCase() === ten.toLowerCase());
    if (!co){
      const id = 'sh' + Math.floor(Date.now() / 1000).toString(36) + crypto.randomBytes(3).toString('hex');
      co = {id, name:ten, code:'', note:'tự tạo khi nhận số liệu quảng cáo tự động', archived:false};
      ingItemSave('shops', id, co, false); shops.push(co);
    }
    shopId[ten] = String(co.id);
  });

  const camps = ingItems('adcamps'), days = ingItems('addays');
  let nCamp = 0, nDay = 0; const thangs = {};
  Object.entries(dung).forEach(([ten, dates]) => {
    const sid = shopId[ten];
    const M = Object.fromEntries(D.prepare('SELECT * FROM ad_meta WHERE shop = ?').all(ten).map(m => [String(m.cid), m]));
    const nhan = cid => { const m = M[cid];
      return [m ? String(m.item || '') : '', m && String(m.title || '').trim() ? String(m.title).trim() : 'Chiến dịch ' + cid,
              m ? ingStatus(m.state) : '', m ? ingBid({type:m.type, roas_target:m.roas}) : '']; };
    const demNgay = D.prepare('SELECT COUNT(DISTINCT date) n FROM ad_raw WHERE shop = ? AND date BETWEEN ? AND ?');
    const theoKhoa = {};
    camps.forEach((c, i) => { if (c.shopId === sid) theoKhoa[(c.ym || '') + '|' + ingKey(String(c.sku || ''), c.name)] = i; });
    [...new Set(Object.keys(dates).map(d => d.slice(0, 7)))].forEach(ym => {
      if (ym >= thangNay) return;
      const dau = ym + '-01', cuoi = lastDay(ym);
      if (demNgay.get(ten, dau, cuoi).n < +cuoi.slice(8, 10)) return;
      const tong = D.prepare(`SELECT cid, SUM(cost) cost, SUM(gmv) gmv, SUM(orders) orders, SUM(sold) sold,
          SUM(impr) impr, SUM(clicks) clicks FROM ad_raw WHERE shop = ? AND date BETWEEN ? AND ? GROUP BY cid`).all(ten, dau, cuoi);
      Object.entries(ingGom(tong, nhan)).forEach(([k0, t]) => {
        if (!+t.impr && !+t.cost) return;
        const k = ym + '|' + k0, cu = theoKhoa[k] != null ? camps[theoKhoa[k]] : null;
        const rec = Object.assign({}, cu || {}, {ym, from:dau, to:cuoi, name:t.name, sku:t.sku,
          status:t.st || (cu && cu.status) || '', bid:t.bid || (cu && cu.bid) || '',
          impressions:+t.impr, clicks:+t.clicks, orders:+t.sold || +t.orders, cost:+t.cost, gmv:+t.gmv,
          shopId:sid, src:'auto', cid:String(t.cid)});
        const id = cu ? String(cu.id) : 'aa' + sha(sid + '|' + t.cid + '|' + ym).slice(0, 14);
        ingItemSave('adcamps', id, rec, !!cu || ingExists('adcamps', id));
        nCamp++;
      });
      thangs[ym] = true;
    });

    const theoNgay = {};
    days.forEach((c, i) => { if (c.shopId === sid) theoNgay[(c.date || '') + '|' + ingKey(String(c.sku || ''), c.name)] = i; });
    const q = D.prepare('SELECT * FROM ad_raw WHERE shop = ? AND date = ?');
    Object.keys(dates).forEach(date => {
      if (date < giuTu) return;
      Object.entries(ingGom(q.all(ten, date), nhan)).forEach(([k0, t]) => {
        const k = date + '|' + k0, cu = theoNgay[k] != null ? days[theoNgay[k]] : null;
        if (!+t.cost && !cu) return;
        const rec = Object.assign({}, cu || {}, {ym:date.slice(0, 7), from:date, to:date, date,
          name:t.name, sku:t.sku, status:t.st, bid:t.bid, impressions:+t.impr, clicks:+t.clicks,
          orders:+t.sold || +t.orders, cost:+t.cost, gmv:+t.gmv, shopId:sid,
          partial:false, atHour:23, src:'auto', cid:String(t.cid)});
        const id = cu ? String(cu.id) : 'ad' + sha(sid + '|' + t.cid + '|' + date).slice(0, 14);
        ingItemSave('addays', id, rec, !!cu || ingExists('addays', id));
        nDay++;
      });
    });
  });

  const don = D.prepare('UPDATE items SET deleted = 1, updated_at = ? WHERE kind = ? AND item_id = ?');
  days.forEach(c => { if (c.src === 'auto' && c.date && c.date < giuTu) don.run(isoSau(itemLuc('addays', String(c.id))), 'addays', String(c.id)); });

  const soNgay = Math.max(0, ...Object.values(dung).map(d => Object.keys(d).length));
  if (soNgay >= 28) kvSet('ingest_full', new Date().toISOString());
  const tatCa = Object.values(dung).flatMap(d => Object.keys(d)).sort();
  return {rows:n, shops:Object.keys(dung), dates: tatCa.length ? [tatCa[0], tatCa[tatCa.length - 1]] : [],
          months:Object.keys(thangs), adcamps:nCamp, addays:nDay, span:soNgay};
}
/* ---------------- bot ROAS theo giờ: bản Node của botSave()/botView() trong api/lib.php ----------------
   Sửa bên này thì sửa cả bên kia. */
const BOT_LOG_MAX = 5000, BOT_HOUR_KEEP = 400;
function botTables(){
  db().exec(`CREATE TABLE IF NOT EXISTS bot_camp (shop TEXT NOT NULL, cid TEXT NOT NULL, data TEXT NOT NULL,
      at TEXT NOT NULL, PRIMARY KEY (shop, cid));
    CREATE TABLE IF NOT EXISTS bot_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL,
      shop TEXT NOT NULL, cid TEXT NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bot_hour (shop TEXT NOT NULL, date TEXT NOT NULL, hour INTEGER NOT NULL,
      cost INTEGER NOT NULL DEFAULT 0, gmv INTEGER NOT NULL DEFAULT 0, orders INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (shop, date, hour));
    CREATE TABLE IF NOT EXISTS bot_ad (shop TEXT NOT NULL, cid TEXT NOT NULL, data TEXT NOT NULL,
      at TEXT NOT NULL, PRIMARY KEY (shop, cid));`);
}
function botCfg(){
  const c = kvGet('bot_cfg', {}) || {};
  const san = {};
  Object.entries(c.san && typeof c.san === 'object' ? c.san : {}).forEach(([k, v]) => { if (+v > 0) san[k] = Math.round(+v * 10) / 10; });
  const live = {};
  Object.entries(c.live && typeof c.live === 'object' ? c.live : {}).forEach(([k, v]) => { live[k] = !!v; });
  const hs = {}, ct = {};
  Object.entries(c.hs && typeof c.hs === 'object' ? c.hs : {}).forEach(([k, v]) => { if (+v > 0) hs[k] = Math.round(+v * 100) / 100; });
  Object.entries(c.ct && typeof c.ct === 'object' ? c.ct : {}).forEach(([k, v]) => { if (+v > 0) ct[k] = Math.round(+v * 10) / 10; });
  const dy = {};
  Object.entries(c.dy && typeof c.dy === 'object' ? c.dy : {}).forEach(([k, v]) => { if (v !== null && v !== '' && isFinite(+v) && +v >= 0 && +v <= 30) dy[k] = Math.round(+v * 10) / 10; });
  const pick = {};
  Object.entries(c.pick && typeof c.pick === 'object' ? c.pick : {}).forEach(([k, v]) => {
    if (v && typeof v === 'object') pick[k] = {on:!!v.on, by:String(v.by || ''), at:String(v.at || ''), title:String(v.title || '')}; });
  const dn = {};
  Object.entries(c.dn && typeof c.dn === 'object' ? c.dn : {}).forEach(([k, v]) => {
    if (v && typeof v === 'object') dn[k] = {on:!!v.on, by:String(v.by || ''), at:String(v.at || '')}; });
  return {paused: !!c.paused, off: c.off && typeof c.off === 'object' && !Array.isArray(c.off) ? c.off : {}, san, live, hs, ct, dy, pick, dn,
          by: String(c.by || ''), at: String(c.at || '')};
}
const botTxt = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);
const botNum = v => (v !== null && v !== '' && isFinite(+v)) ? Math.round(+v * 1e4) / 1e4 : null;
const botIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
function botShopId(ten){
  const k = String(ten).trim().toLowerCase();
  const co = ingItems('shops').find(s => String(s.name || '').trim().toLowerCase() === k);
  if (co) return String(co.id);
  const id = 'sh' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  ingItemSave('shops', id, {name:String(ten).trim(), code:'', note:'tự tạo khi bot ROAS gửi số', archived:false}, false);
  return id;
}
function botOstat(shop, r){
  const ym = String(r.ym || '');
  if (!/^\d{4}-\d{2}$/.test(ym)) return {error:'Thiếu tháng (ym).'};
  if (!Array.isArray(r.gio) || r.gio.length !== 24 || !Array.isArray(r.thu) || r.thu.length !== 7) return {error:'gio phải 24 ô, thu phải 7 ô.'};
  const I = v => Math.round(+v || 0);
  const rec = {ym, from:botTxt(r.from, 10), to:botTxt(r.to, 10), orders:I(r.orders), units:I(r.units), gmv:I(r.gmv),
    huyOrders:I(r.huyOrders), huyGmv:I(r.huyGmv), spTong:I(r.spTong),
    gio:r.gio.map(g => ({orders:I(g.orders), units:I(g.units), gmv:I(g.gmv), huy:I(g.huy)})),
    thu:r.thu.map(g => ({orders:I(g.orders), gmv:I(g.gmv)})),
    sp:(Array.isArray(r.sp) ? r.sp : []).slice(0, 25).map(x => ({name:botTxt(x.name, 255), sku:botTxt(x.sku, 80),
      units:I(x.units), gmv:I(x.gmv), gio:Array.isArray(x.gio) && x.gio.length === 24 ? x.gio.map(I) : new Array(24).fill(0)}))};
  const sid = botShopId(shop);
  rec.shopId = sid;
  const co = ingItems('orderstats').find(o => o.shopId === sid && o.ym === ym);
  const id = co ? String(co.id) : 'os' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  ingItemSave('orderstats', id, rec, !!co);
  return {ok:true, ym, shopId:sid};
}
function botSave(inp){
  botTables();
  const D = db(), now = botIso(), dd = String(inp.do || ''), r = {ok:true};
  if (dd === 'state'){
    const ins = D.prepare(`INSERT INTO bot_camp (shop, cid, data, at) VALUES (?,?,?,?)
        ON CONFLICT(shop, cid) DO UPDATE SET data = excluded.data, at = excluded.at`);
    let n = 0; const giu = {};
    for (const c of (Array.isArray(inp.camps) ? inp.camps : []).slice(0, 100)){
      const shop = botTxt(c.shop, 120), cid = botTxt(c.cid, 40);
      if (!shop || !cid) continue;
      const plan = Array.isArray(c.plan) && c.plan.length === 24 ? c.plan.map(m => ['day','giu','siet','nhe'].includes(m) ? m : 'giu') : null;
      const d = {title:botTxt(c.title, 255), managed:!!c.managed, base:botNum(c.base), floor:botNum(c.floor), cur:botNum(c.cur),
        std:botNum(c.std), stepUp:botNum(c.stepUp), stepDown:botNum(c.stepDown), mode:botTxt(c.mode, 10), roas:botNum(c.roas),
        cost:botNum(c.cost), gmv:botNum(c.gmv), budget:botNum(c.budget), boost:!!c.boost, next:botTxt(c.next, 60),
        note:botTxt(c.note, 300), plan, bien:botNum(c.bien), floorT:botNum(c.floorT), bienSP:botNum(c.bienSP), live: 'live' in c ? !!c.live : null, sanSrc:botTxt(c.sanSrc, 8),
        heSoGiu:botNum(c.heSoGiu), kDN:botNum(c.kDN), som:botNum(c.som), thu:botNum(c.thu), xk:botTxt(c.xk, 12), nsGoc:botNum(c.nsGoc), nsLan:botNum(c.nsLan),
        heSoRieng:!!c.heSoRieng, nguon:botTxt(c.nguon, 8), ghiChuan:botTxt(c.ghiChuan, 160),
        thang:(Array.isArray(c.thang) ? c.thang : []).slice(-13).filter(t => t && typeof t === 'object').map(t => ({m:botTxt(t.m, 7), c:botNum(t.c), g:botNum(t.g),
          o:botNum(t.o), d:botNum(t.d), r:botNum(t.r), chuan:botNum(t.chuan), nguon:botTxt(t.nguon, 8), hs:botNum(t.hs),
          bg: t.bg && typeof t.bg === 'object' ? Object.fromEntries(['c','g','o','d','giu','mt','r','nen'].map(k => [k, botNum(t.bg[k])])) : null})),
        dyRieng:!!c.dyRieng,
        dg: c.dg && typeof c.dg === 'object' ? Object.assign(Object.fromEntries(['d','c','o','giu','mt','thuc','tho','nen','hs','giuNen'].filter(k => k in c.dg).map(k => [k, botNum(c.dg[k])])),
          {tt:botTxt(c.dg.tt, 6), m:botTxt(c.dg.m, 7), ghi:botTxt(c.dg.ghi, 200), tam:!!c.dg.tam, vuot:!!c.dg.vuot}) : null,
        std30: c.std30 && typeof c.std30 === 'object' ? {cost:botNum(c.std30.cost), gmv:botNum(c.std30.gmv), orders:botNum(c.std30.orders),
          roas:botNum(c.std30.roas), days:botNum(c.std30.days), skip:botNum(c.std30.skip)} : null};
      ins.run(shop, cid, JSON.stringify(d), now); n++;
      (giu[shop] = giu[shop] || []).push(cid);
    }
    /* đủ bộ của các shop vừa chạy → chiến dịch bot thôi quản thì bỏ khỏi bảng */
    for (const sh0 of (Array.isArray(inp.shops) ? inp.shops : []).slice(0, 20)){
      const sh = botTxt(sh0, 120), ids = giu[sh] || [];
      if (!sh) continue;
      D.prepare('DELETE FROM bot_camp WHERE shop = ?' + (ids.length ? ' AND cid NOT IN (' + ids.map(() => '?').join(',') + ')' : '')).run(sh, ...ids);
    }
    r.camps = n;
  } else if (dd === 'log'){
    const ins = D.prepare('INSERT INTO bot_log (at, shop, cid, data) VALUES (?,?,?,?)');
    let n = 0;
    for (const e of (Array.isArray(inp.entries) ? inp.entries : []).slice(0, 200)){
      let at = botTxt(e.at, 30); if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(at)) at = now;
      const d = {kind:botTxt(e.kind || 'roas', 12), title:botTxt(e.title, 255), old:botNum(e.old), new:botNum(e.new),
        mode:botTxt(e.mode, 10), reason:botTxt(e.reason, 400), roas:botNum(e.roas), cost:botNum(e.cost),
        ok:!('ok' in e) || !!e.ok, err:botTxt(e.err, 400)};
      ins.run(at, botTxt(e.shop, 120), botTxt(e.cid, 40), JSON.stringify(d)); n++;
    }
    D.exec(`DELETE FROM bot_log WHERE id <= (SELECT id FROM bot_log ORDER BY id DESC LIMIT 1 OFFSET ${BOT_LOG_MAX})`);
    r.logged = n;
  } else if (dd === 'hours'){
    const shop = botTxt(inp.shop, 120);
    if (!shop) return {error:'Thiếu tên gian hàng.'};
    const ins = D.prepare(`INSERT INTO bot_hour (shop, date, hour, cost, gmv, orders, clicks) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(shop, date, hour) DO UPDATE SET cost = excluded.cost, gmv = excluded.gmv,
        orders = excluded.orders, clicks = excluded.clicks`);
    let n = 0;
    D.exec('BEGIN');
    for (const x of (Array.isArray(inp.rows) ? inp.rows : []).slice(0, 24 * 120)){
      const date = String(x.date || ''), h = parseInt(x.hour, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(h >= 0 && h <= 23)) continue;
      ins.run(shop, date, h, Math.round(+x.cost || 0), Math.round(+x.gmv || 0), parseInt(x.orders, 10) || 0, parseInt(x.clicks, 10) || 0); n++;
    }
    D.exec('COMMIT');
    const giu = new Date(Date.parse(vnNow().date) - BOT_HOUR_KEEP * 864e5).toISOString().slice(0, 10);
    D.prepare('DELETE FROM bot_hour WHERE date < ?').run(giu);
    r.rows = n;
  } else if (dd === 'ads'){
    const shop = botTxt(inp.shop, 120);
    if (!shop) return {error:'Thiếu tên gian hàng.'};
    D.prepare('DELETE FROM bot_ad WHERE shop = ?').run(shop);
    const ins = D.prepare('INSERT OR REPLACE INTO bot_ad (shop, cid, data, at) VALUES (?,?,?,?)');
    let n = 0;
    for (const x of (Array.isArray(inp.rows) ? inp.rows : []).slice(0, 1500)){
      const cid = botTxt(x && x.cid, 40);
      if (!cid) continue;
      const d = {title:botTxt(x.title, 255), st:botTxt(x.st, 12), ty:botTxt(x.ty, 24), ok:!!x.ok, quan:!!x.quan, dn:!!x.dn, img:botTxt(x.img, 80)};
      ['cur', 'bud', 'c', 'g', 'o', 'c30', 'g30', 'o30', 'r30', 'd30', 'c7', 'g7'].forEach(k => { d[k] = botNum(x[k]); });
      d.tuan = (Array.isArray(x.tuan) ? x.tuan : []).slice(0, 12).map(w => Array.isArray(w) ? w.slice(0, 3).map(botNum) : null);
      const xu = x.xu && typeof x.xu === 'object' ? x.xu : null;
      d.xu = xu ? {k:botTxt(xu.k, 6), r7:botNum(xu.r7), g7:botNum(xu.g7), rP:botNum(xu.rP), gP:botNum(xu.gP), dR:botNum(xu.dR), dG:botNum(xu.dG)} : null;
      ins.run(shop, cid, JSON.stringify(d), now); n++;
    }
    r.ads = n;
  } else if (dd === 'ostat'){
    const shop = botTxt(inp.shop, 120);
    if (!shop || !inp.rec || typeof inp.rec !== 'object') return {error:'Thiếu gian hàng hoặc bản ghi.'};
    const o = botOstat(shop, inp.rec);
    if (o.error) return o;
    Object.assign(r, o);
  } else if (dd === 'canh'){
    /* 10/12/2026: bot tự báo lượt hỏng — như botAlert* trong lib.php */
    if (!['dangxuat', 'hong', 'may', 'han'].includes(inp.loai)) return {error:'Loại báo động lạ.'};
    const tu = botTxt(inp.tu, 30), a0 = kvGet('bot_alert', null), l0 = (a0 && a0.loai) || '', nhe = botAlertNhe(inp.loai);
    if (nhe && inp.het){ if (l0 === inp.loai) botAlertXong(true); }
    else if (nhe && l0 && l0 !== inp.loai && !(inp.loai === 'may' && l0 === 'han')){ /* đang có báo động quan trọng hơn */ }
    else if (inp.loai === 'hong' && botAlertNhe(l0) && (parseInt(inp.lan, 10) || 1) < 3){ /* lỗi lẻ: giữ báo động máy */ }
    else botAlertSet(inp.loai, botTxt(inp.ly, 200), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(tu) ? tu : null, Math.max(1, parseInt(inp.lan, 10) || 1));
    r.canh = true;
  } else if (dd === 'fsale_ban'){
    const shop = botTxt(inp.shop, 120);
    if (!shop || !inp.rows || typeof inp.rows !== 'object') return {error:'Thiếu gian hàng hoặc số bán.'};
    const all = kvGet('fs_ban', {}) || {};
    const cu = Object.assign(all[shop] || {}, inp.rows);
    all[shop] = Object.fromEntries(Object.entries(cu).sort((a, b) => String(a[1].tu || '').localeCompare(String(b[1].tu || ''))).slice(-300));
    kvSet('fs_ban', all); r.fsban = Object.keys(inp.rows).length;
  } else if (dd === 'fsale_ds'){
    const shop = botTxt(inp.shop, 120);
    if (!shop || !Array.isArray(inp.rows)) return {error:'Thiếu gian hàng hoặc danh sách.'};
    const all = kvGet('fs_ds', {}) || {};
    all[shop] = {at:now, rows:inp.rows.slice(0, 300)}; kvSet('fs_ds', all);
    r.fsds = all[shop].rows.length;
  } else if (dd === 'fsale'){
    /* 10/12/2026: đề xuất Flash Sale — như botFsale() trong lib.php */
    const o = botFsale(inp);
    if (o.error) return o;
    Object.assign(r, o);
  } else if (dd !== 'cfg') return {error:'Không hiểu yêu cầu.'};
  if (dd === 'state' && !inp.loi) botAlertXong();
  const cuSeen = kvGet('bot_seen', null);   // okAt = lần cuối gửi được số Shopee (state/ads) — như lib.php
  kvSet('bot_seen', {at:now, ver:botTxt(inp.ver, 30), do:dd, okAt: ['state', 'ads'].includes(dd) ? now : (cuSeen && cuSeen.okAt) || null});
  return Object.assign(r, {cfg:botCfg()});
}
/* 🚨 Báo động bot QC — bản Node của botAlert* trong api/lib.php (đọc chú thích bên đó).
   Máy thử KHÔNG gửi Telegram thật (dev.sqlite có thể chứa mã bot thật): chỉ in ra console,
   trừ khi chạy với KH_TG_THAT=1. */
const BOT_IM_PHUT = 20, BOT_NHAC_GIO = 2;
const botAlertNhe = l => l === 'may' || l === 'han';
const botAlertNhacMs = a => (a && a.loai === 'han' ? 24 : BOT_NHAC_GIO) * 36e5;
const botAlertChin = a => !!(a && a.loai && (a.loai !== 'hong' || (a.lan | 0) >= 3));
function botAlertLau(tu){
  const t = Date.parse(tu) || Date.now(), p = Math.max(0, Math.round((Date.now() - t) / 6e4));
  const lau = p >= 1440 ? Math.floor(p / 1440) + ' ngày ' + Math.floor(p % 1440 / 60) + ' giờ'
            : p >= 60 ? Math.floor(p / 60) + ' giờ ' + (p % 60) + ' phút' : p + ' phút';
  const d = new Date(t + 7 * 36e5), z = n => String(n).padStart(2, '0');
  return [lau, z(d.getUTCHours()) + ':' + z(d.getUTCMinutes()) + ' ' + z(d.getUTCDate()) + '/' + z(d.getUTCMonth() + 1)];
}
function botAlertText(a, nhac){
  const ten = {dangxuat:'Shopee trên VPS bị ĐĂNG XUẤT — bot QC đã dừng', hong:'Bot QC chạy lỗi liên tục', im:'Bot QC im lặng — không gửi được số về Hub', may:'Máy chủ của bot QC sắp hết bộ nhớ', han:'VPS của bot QC sắp hết hạn'}[a.loai] || 'Bot QC hỏng';
  const cach = {dangxuat:'Mở màn hình VPS (noVNC) rồi đăng nhập lại tài khoản phụ Shopee.', hong:'Kiểm tra nhật ký bot (bot.log) trên VPS.',
                im:'VPS hoặc trình duyệt của bot có thể đã tắt hay bị treo. Kiểm tra VPS.',
                may:'Đóng bớt tab thừa hoặc khởi động lại trình duyệt của bot trên VPS.',
                han:'Thanh toán hoá đơn gia hạn VPS, xong thì cập nhật ngày hết hạn mới cho bot.'}[a.loai] || '';
  const [lau, gio] = botAlertLau(a.tu), may = botAlertNhe(a.loai), han = a.loai === 'han';
  return (nhac ? '⏰ <b>Nhắc lại: ' : may ? '⚠️ <b>' : '🚨 <b>') + tgEsc(ten) + '</b>' +
    (han ? '\nBot VẪN đang chạy. Hết hạn mà chưa gia hạn thì VPS bị tắt: bot QC, bot chat và Flash Sale tự động đều dừng.'
     : may ? '\nBot VẪN đang chạy. Nhưng máy cạn hẳn thì trình duyệt của bot sập và bot dừng.'
         : '\nMục tiêu ROAS và ngân sách đang ĐỨNG YÊN, bot không chỉnh được gì.') +
    (han ? '' : '\nTừ ' + gio + ' (đã ' + lau + ')' + (!may && (a.lan | 0) > 0 ? ' · ' + (a.lan | 0) + ' lượt hỏng' : '')) +
    (a.ly ? (may ? '\n' : '\nLỗi: ') + tgEsc(a.ly) : '') + '\n👉 ' + cach;
}
/* ⚡ Flash Sale của Shop — bản Node của botFsale() trong api/lib.php */
function botFsale(inp){
  const shop = botTxt(inp.shop, 120), ngay = String(inp.ngay || ''), text = String(inp.text || '').slice(0, 20000);
  if (!shop || !/^\d{4}-\d{2}-\d{2}$/.test(ngay) || !text.trim()) return {error:'Thiếu gian hàng, ngày hoặc nội dung.'};
  const all = kvGet('fs_dexuat', {}) || {}, cu = all[shop];
  const daGui = !!(cu && cu.ngay === ngay && cu.tg && !cu.tgErr);
  const rec = {ngay, at:new Date().toISOString().slice(0, 19) + 'Z', text, data: inp.data && typeof inp.data === 'object' ? inp.data : null, tg: daGui ? cu.tg : null};
  if (!daGui){
    let e = '';
    for (const p of botFsaleChia(text)){ e = botAlertTg(p); if (e) break; }
    rec.tg = rec.at; if (e) rec.tgErr = e;
  }
  all[shop] = rec; kvSet('fs_dexuat', all);
  return {fsale:true, tg: daGui ? 'đã gửi trước' : (rec.tgErr || 'ok')};
}
function botFsaleChia(text){
  const out = []; let cur = '';
  String(text).split(/\r?\n/).forEach((l, i) => {
    l = i === 0 ? '<b>' + tgEsc(l) + '</b>' : tgEsc(l);
    if (cur && cur.length + l.length + 1 > 3800){ out.push(cur); cur = ''; }
    cur += (cur ? '\n' : '') + l;
  });
  if (cur.trim()) out.push(cur);
  return out;
}
function botAlertTg(text){
  const c = tgConfig();
  if (!c.token) return 'chưa có mã bot Telegram';
  const [chat, topic] = tgTarget(c, 'ads');
  if (!chat) return 'chưa có chat id';
  if (process.env.KH_TG_THAT !== '1'){ console.log('[Telegram giả → ' + chat + ']\n' + text); return ''; }
  tgSend(c.token, chat, text, topic).then(([ok, m]) => { if (!ok) console.log('Telegram báo động hỏng:', m); });
  return '';
}
function botAlertNhac(){
  const a = kvGet('bot_alert', null);
  if (!botAlertChin(a)) return;
  if (a.tg && Date.now() - Date.parse(a.tg) < botAlertNhacMs(a)) return;
  a.tg = botIso(); a.tgN = (a.tgN | 0) + 1; delete a.tgErr;
  kvSet('bot_alert', a);
  const e = botAlertTg(botAlertText(a, a.tgN > 1));
  if (e){ a.tgErr = e; a.tg = new Date(Date.now() - botAlertNhacMs(a) + 6e5).toISOString().slice(0, 19) + 'Z'; kvSet('bot_alert', a); }
}
function botAlertSet(loai, ly, tu, lan){
  const now = botIso();
  let a = kvGet('bot_alert', null);
  if (a && a.loai && a.loai !== loai && (botAlertNhe(a.loai) || botAlertNhe(loai))) a = null;   // đổi loại hỏng ↔ máy/hạn: báo động mới
  if (!a || !a.loai){
    const cu = kvGet('bot_alert_cu', null);
    a = (cu && tu != null && cu.tu === tu) ? cu : {id:crypto.randomBytes(4).toString('hex'), tu:tu || now, tg:null, tgN:0};
  }
  Object.assign(a, {loai, ly, lan, at:now});
  if (tu != null && loai !== 'im') a.tu = tu;
  kvSet('bot_alert', a);
  botAlertNhac();
}
function botAlertXong(may = false){
  const a = kvGet('bot_alert', null);
  if (!a || !a.loai) return;
  if (botAlertNhe(a.loai) !== !!may) return;
  kvSet('bot_alert', null); kvSet('bot_alert_cu', a);
  if (a.tg && !a.tgErr){ const [lau, gio] = botAlertLau(a.tu);
    if (may) botAlertTg(a.loai === 'han' ? '✅ <b>VPS của bot QC đã được gia hạn</b>'
      : '✅ <b>Máy chủ của bot QC đã ổn lại</b>\nBộ nhớ / ổ đĩa về mức an toàn sau ' + lau + ' (từ ' + gio + ').');
    else botAlertTg('✅ <b>Bot QC chạy lại bình thường</b>\nGián đoạn ' + lau + ' (từ ' + gio + '). Mục tiêu đã chỉnh về đúng khung giờ hiện tại.'); }
}
function botAlertKiemIm(){
  const s = kvGet('bot_seen', null);
  if (!s || !s.okAt || botCfg().paused) return;
  if (Date.now() - Date.parse(s.okAt) < BOT_IM_PHUT * 6e4) return;
  const a = kvGet('bot_alert', null);
  if (botAlertChin(a) && !botAlertNhe(a.loai)){ botAlertNhac(); return; }
  const a1 = a && botAlertNhe(a.loai) ? null : a;
  botAlertSet('im', (a1 && a1.ly) || '', (a1 && a1.tu) || s.okAt, 0);
}
function botAlertFor(u){
  if (!khMay(u, 'botgio')) return null;
  try { botTables(); botAlertKiemIm(); } catch(e){}
  const a = kvGet('bot_alert', null);
  return botAlertChin(a) ? {id:String(a.id), loai:a.loai, ly:a.ly || '', tu:a.tu || '', lan:a.lan | 0, tgErr:a.tgErr || (a.tg ? '' : 'chưa gửi được')} : null;
}
function botView(){
  botTables();
  const D = db();
  const camps = D.prepare('SELECT shop, cid, data, at FROM bot_camp ORDER BY shop, cid').all()
    .map(x => { try { return Object.assign({shop:x.shop, cid:x.cid, at:x.at}, JSON.parse(x.data)); } catch(e){ return null; } }).filter(Boolean);
  const logs = D.prepare('SELECT id, at, shop, cid, data FROM bot_log ORDER BY at DESC, id DESC LIMIT 1500').all()
    .map(x => { try { return Object.assign({id:x.id, at:x.at, shop:x.shop, cid:x.cid}, JSON.parse(x.data)); } catch(e){ return null; } }).filter(Boolean);
  const tu = new Date(Date.parse(vnNow().date) - 90 * 864e5).toISOString().slice(0, 10);
  const hours = D.prepare('SELECT shop, date, hour, cost, gmv, orders, clicks FROM bot_hour WHERE date >= ? ORDER BY shop, date, hour').all(tu)
    .map(x => [x.shop, x.date, x.hour, x.cost, x.gmv, x.orders, x.clicks]);
  const ads = D.prepare('SELECT shop, cid, data, at FROM bot_ad ORDER BY shop, cid').all()
    .map(x => { try { return Object.assign({shop:x.shop, cid:x.cid, at:x.at}, JSON.parse(x.data)); } catch(e){ return null; } }).filter(Boolean);
  return {cfg:botCfg(), seen:kvGet('bot_seen', null), camps, logs, hours, ads, now:botIso()};
}
function botSan(key, v){
  const c = botCfg();
  if (v == null) delete c.san[key]; else c.san[key] = Math.round(v * 10) / 10;
  kvSet('bot_cfg', c);
  return c;
}
function botSetup(items){
  const c = botCfg();
  for (const it of (Array.isArray(items) ? items : []).slice(0, 100)){
    const key = String((it || {}).key || '').trim().slice(0, 170);
    if (!key.includes('|')) continue;
    const raw = String(it.san == null ? '' : it.san).trim().replace(',', '.');
    if (raw === '') delete c.san[key];
    else if (isFinite(+raw) && +raw >= 1 && +raw <= 50) c.san[key] = Math.round(+raw * 10) / 10;
    else return {error:'ROAS biên phải là số từ 1 đến 50 (để trống = dùng mặc định).'};
    if ('hs' in it){
      const r2 = String(it.hs == null ? '' : it.hs).trim().replace(',', '.');
      if (r2 === '') delete c.hs[key];
      else if (isFinite(+r2) && +r2 >= 0.5 && +r2 <= 5) c.hs[key] = Math.round(+r2 * 100) / 100;
      else return {error:'Hệ số Giữ phải là số từ 0,5 đến 5 (để trống = mặc định 1,2).'};
    }
    if ('ct' in it){
      const r3 = String(it.ct == null ? '' : it.ct).trim().replace(',', '.');
      if (r3 === '') delete c.ct[key];
      else if (isFinite(+r3) && +r3 >= 1 && +r3 <= 100) c.ct[key] = Math.round(+r3 * 10) / 10;
      else return {error:'ROAS chuẩn tự đặt phải là số từ 1 đến 100 (để trống = tự động theo tháng trước).'};
    }
    if ('dy' in it){
      const r4 = String(it.dy == null ? '' : it.dy).trim().replace(',', '.').replace('%', '');
      if (r4 === '') delete c.dy[key];
      else if (isFinite(+r4) && +r4 >= 0 && +r4 <= 30) c.dy[key] = Math.round(+r4 * 10) / 10;
      else return {error:'Mức Đẩy phải là số % từ 0 đến 30 (để trống = mặc định 10%).'};
    }
    if ('live' in it) c.live[key] = !!it.live;
  }
  kvSet('bot_cfg', c);
  return c;
}
function botPick(key, on, title, by){
  const c = botCfg();
  c.pick[key] = {on:!!on, by, at:botIso(), title:String(title || '').trim().slice(0, 255)};
  kvSet('bot_cfg', c);
  return c;
}
function botDn(key, on, by){
  const c = botCfg();
  c.dn[key] = {on:!!on, by, at:botIso()};
  kvSet('bot_cfg', c);
  return c;
}
function botPause(on, key, by){
  const c = botCfg();
  if (!key) c.paused = !!on; else if (on) c.off[key] = true; else delete c.off[key];
  c.by = by; c.at = botIso();
  kvSet('bot_cfg', c);
  return c;
}
/* giống botTouch() trong api/lib.php — thẻ thiết bị ở Cài đặt thấy bot vẫn gửi */
function botTouch(id, inp){
  const devs = ingestDevs();
  if (!devs[id]) return;
  devs[id].lastAt = new Date().toISOString();
  const d = inp.do, ds = d === 'state' ? inp.camps : d === 'log' ? inp.entries : d === 'hours' ? inp.rows : null;
  if (Array.isArray(ds) && ds.length){
    const shops = d === 'hours' ? [String(inp.shop || '')] : [...new Set(ds.map(x => String(x.shop || '')))];
    const dates = d === 'hours' ? ds.map(x => String(x.date || '')).sort() : [];
    devs[id].last = {rows: ds.length, shops: shops.filter(Boolean), dates: dates.length ? [dates[0], dates[dates.length - 1]] : null, bot: d};
  }
  kvSet('ingest_devs', devs);
}
function botRoute(req, res, body){
  const out = (o, code = 200) => { res.writeHead(code, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'}); res.end(JSON.stringify(o)); };
  if (req.method !== 'POST') return out({ok:false, error:'Cổng này chỉ nhận POST từ bot.'}, 405);
  let inp; try { inp = JSON.parse(body || '{}'); } catch(e){ return out({ok:false, error:'Không đọc được JSON.'}, 400); }
  const tok = String(inp.token || '');
  if (tok.length < 32) return out({ok:false, error:'Thiếu token.'}, 400);
  const [tt, devId] = ingestDevice(tok, inp.label || 'Bot ROAS theo giờ', req.socket.remoteAddress);
  if (tt !== 'ok') return out({ok:false, pending: tt === 'pending', error: tt === 'pending'
    ? 'Chờ chủ cho phép: Marketing Hub → Cài đặt → Nhận số liệu quảng cáo tự động → Cho phép.'
    : 'Thiết bị này đã bị thu hồi quyền gửi số.'}, 403);
  const r = botSave(inp);
  if (!r.error) botTouch(devId, inp);
  return r.error ? out({ok:false, error:r.error}, 400) : out(r);
}

/* ---------------- 💬 Tin khách cần xử lý: bản Node của chatBot/chatList/chatAct (api/lib.php) ---------------- */
const chatNow = () => new Date().toISOString().slice(0, 19) + 'Z';
const chatTxt = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
function chatTables(D){
  D.exec(`CREATE TABLE IF NOT EXISTS chat_viec (conv TEXT PRIMARY KEY, data TEXT NOT NULL,
      trang TEXT NOT NULL, at TEXT NOT NULL, xong_at TEXT, xong_by TEXT);
    CREATE TABLE IF NOT EXISTS chat_lenh (id INTEGER PRIMARY KEY AUTOINCREMENT, conv TEXT NOT NULL,
      text TEXT NOT NULL, by_name TEXT NOT NULL, at TEXT NOT NULL, trang TEXT NOT NULL, kq TEXT);
    CREATE TABLE IF NOT EXISTS chat_day (id INTEGER PRIMARY KEY AUTOINCREMENT, hoi TEXT NOT NULL, dap TEXT NOT NULL,
      by_name TEXT NOT NULL, at TEXT NOT NULL, conv TEXT, xoa_at TEXT, xoa_by TEXT);`);
}
/* 🎓 Dạy bot — bản Node của chatDayList/chatDay (api/lib.php) */
const chatDayList = D => D.prepare('SELECT id, hoi, dap, by_name, at FROM chat_day WHERE xoa_at IS NULL ORDER BY id').all()
  .map(r => ({id:r.id, hoi:r.hoi, dap:r.dap, by:r.by_name, at:r.at}));
const chatDayVer = () => parseInt(kvGet('chat_day_ver', 0)) || 0;
function chatDay(inp, by){
  const D = db(); chatTables(D);
  const act = String(inp.do || '');
  if (act === 'them'){
    const hoi = chatTxt(inp.hoi, 300), dap = chatTxt(inp.dap, 1000);
    if (!hoi || !dap) return {error:'Cần điền cả "khách hỏi gì" và "trả lời sao".'};
    if (D.prepare('SELECT COUNT(*) c FROM chat_day WHERE xoa_at IS NULL').get().c >= 300) return {error:'Đã có 300 điều dạy bot — xoá bớt điều cũ rồi thêm.'};
    D.prepare('INSERT INTO chat_day (hoi, dap, by_name, at, conv) VALUES (?,?,?,?,?)').run(hoi, dap, (by || 'Waxshop').slice(0, 60), chatNow(), chatTxt(inp.conv, 80));
  } else if (act === 'xoa'){
    const r = D.prepare('UPDATE chat_day SET xoa_at = ?, xoa_by = ? WHERE id = ? AND xoa_at IS NULL').run(chatNow(), String(by || '').slice(0, 60), parseInt(inp.id) || 0);
    if (!r.changes) return {error:'Không thấy điều này (có thể đã xoá rồi).'};
  } else return {error:'Thao tác lạ.'};
  kvSet('chat_day_ver', chatDayVer() + 1);
  return {ok:true};
}
function chatGet(D, conv){
  const r = D.prepare('SELECT * FROM chat_viec WHERE conv = ?').get(conv);
  if (!r) return null;
  try { r.data = JSON.parse(r.data) || {}; } catch(e){ r.data = {}; }
  return r;
}
function chatPut(D, conv, data, trang, by){
  D.prepare(`INSERT INTO chat_viec (conv, data, trang, at, xong_at, xong_by) VALUES (?,?,?,?,?,?)
      ON CONFLICT(conv) DO UPDATE SET data = excluded.data, trang = excluded.trang, at = excluded.at,
      xong_at = excluded.xong_at, xong_by = excluded.xong_by`)
    .run(conv, JSON.stringify(data), trang, chatNow(), trang === 'xong' ? chatNow() : null, by == null ? null : by);
}
const chatSauTraLoi = d => String(d.bao_ban || '').trim() !== '' ? 'theo' : 'xong';
const chatArr = (v, n) => (Array.isArray(v) ? v : []).slice(0, n);
function chatBot(inp){
  const D = db(); chatTables(D);
  const n = {moi:0, tl:0, kq:0};
  for (const x of chatArr(inp.items, 200)){
    const conv = chatTxt(x && x.conv, 80);
    if (!conv) continue;
    const d = {kenh:chatTxt(x.kenh, 60), khach:chatTxt(x.khach, 80),
               tin:(Array.isArray(x.tin) ? x.tin : []).slice(-8).map(s => chatTxt(s, 600)),
               tra_loi:chatTxt(x.tra_loi, 2000), hanh_dong:chatTxt(x.hanh_dong, 20),
               bao_ban:chatTxt(x.bao_ban, 600), ghi_chu:chatTxt(x.ghi_chu, 200), tKhach:parseInt(x.tKhach) || 0};
    const cu = chatGet(D, conv);
    if (cu && (+cu.data.tKhach || 0) >= d.tKhach) continue;
    chatPut(D, conv, d, 'cho'); n.moi++;
  }
  for (const x of chatArr(inp.tl, 200)){
    const conv = chatTxt(x && x.conv, 80), cu = conv ? chatGet(D, conv) : null;
    if (!cu || cu.trang !== 'cho' || (+x.t || 0) < (+cu.data.tKhach || 0)) continue;
    cu.data.traLoiLuc = +x.t;
    chatPut(D, conv, cu.data, chatSauTraLoi(cu.data), 'Sapo'); n.tl++;
  }
  for (const x of chatArr(inp.kq, 100)){
    const l = D.prepare('SELECT * FROM chat_lenh WHERE id = ?').get(parseInt(x && x.id) || 0);
    if (!l || l.trang !== 'cho') continue;
    const ok = !!x.ok;
    D.prepare('UPDATE chat_lenh SET trang = ?, kq = ? WHERE id = ?').run(ok ? 'ok' : 'loi', chatTxt(x.err, 300), l.id);
    const cu = chatGet(D, l.conv);
    const them = cu && l.kq != null && (+cu.data.tKhach || 0) > (+l.kq || 0);      // khách nhắn thêm lúc câu trả lời còn đang đi
    if (ok && cu && !them && cu.trang === 'cho'){ cu.data.traLoiLuc = Date.now(); chatPut(D, l.conv, cu.data, chatSauTraLoi(cu.data), l.by_name); }
    n.kq++;
  }
  D.prepare(`UPDATE chat_lenh SET trang = 'loi', kq = 'Quá 30 phút bot chưa gửi — bạn gửi tay giúp.'
      WHERE trang = 'cho' AND at < ?`).run(new Date(Date.now() - 1800e3).toISOString().slice(0, 19) + 'Z');
  const lenh = D.prepare(`SELECT id, conv, text, by_name FROM chat_lenh WHERE trang = 'cho' ORDER BY id`).all();
  const r = {ok:true, n, lenh, dayVer: chatDayVer()};
  if ('dayVer' in inp){
    const botVer = parseInt(inp.dayVer) || 0;
    if (botVer !== r.dayVer) r.day = chatDayList(D).map(x => ({id:x.id, hoi:x.hoi, dap:x.dap}));
    if (parseInt(kvGet('chat_day_bot', -1)) !== botVer) kvSet('chat_day_bot', botVer);
  }
  return r;
}
function chatList(){
  const D = db(); chatTables(D);
  const lenh = {};
  for (const l of D.prepare('SELECT * FROM chat_lenh WHERE id IN (SELECT MAX(id) FROM chat_lenh GROUP BY conv)').all())
    lenh[l.conv] = {id:l.id, trang:l.trang, kq:l.trang === 'cho' ? '' : l.kq || '', at:l.at, by:l.by_name, text:l.text};
  const items = D.prepare(`SELECT * FROM chat_viec WHERE trang != 'xong' OR xong_at >= ?
      ORDER BY CASE trang WHEN 'cho' THEN 0 WHEN 'theo' THEN 1 ELSE 2 END, at DESC LIMIT 700`)
    .all(new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 19) + 'Z')
    .map(r => { let d = {}; try { d = JSON.parse(r.data) || {}; } catch(e){}
      return Object.assign(d, {conv:r.conv, trang:r.trang, at:r.at, xong_at:r.xong_at, xong_by:r.xong_by, lenh:lenh[r.conv] || null}); });
  const bot = kvGet('chat_bot_at', '');
  const dayBot = parseInt(kvGet('chat_day_bot', -1));
  return {items, botAt: typeof bot === 'string' ? bot : '', day: chatDayList(D), dayVer: chatDayVer(), dayBot: isNaN(dayBot) ? -1 : dayBot};
}
/* Dọn mục Cần theo dõi — bản Node của chatDon() (api/lib.php) */
function chatDon(inp, by){
  const D = db(); chatTables(D);
  const don = [];
  if (Array.isArray(inp.mo)){
    const st = D.prepare("UPDATE chat_viec SET trang = 'theo', xong_at = NULL, xong_by = ? WHERE conv = ? AND trang = 'xong'");
    inp.mo.slice(0, 1000).forEach(x => { if (Array.isArray(x) && st.run(chatTxt(x[1], 60) || 'Sapo', String(x[0] || '')).changes) don.push(x); });
    return {don};
  }
  const truoc = String(inp.truoc || '');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(truoc)) return {error:'Thiếu mốc giờ.'};
  const st = D.prepare("UPDATE chat_viec SET trang = 'xong', xong_at = ?, xong_by = ? WHERE conv = ? AND trang = 'theo'");
  D.prepare("SELECT conv, xong_by FROM chat_viec WHERE trang = 'theo' AND at < ? ORDER BY at").all(truoc.slice(0, 19) + 'Z')
    .forEach(r => { if (st.run(chatNow(), String(by || '').slice(0, 60), r.conv).changes) don.push([r.conv, r.xong_by || '']); });
  return {don};
}
function chatAct(conv, act, text, by, thay){
  const D = db(); chatTables(D);
  const cu = chatGet(D, conv);
  if (!cu) return {error:'Không thấy hội thoại này.'};
  if (thay != null && act !== 'mo' && (+cu.data.tKhach || 0) > (+thay || 0)) return {error:'Khách vừa nhắn thêm. Đọc tin mới rồi bấm lại nhé.'};
  if (act === 'xong') chatPut(D, conv, cu.data, 'xong', by);
  else if (act === 'mo') chatPut(D, conv, cu.data, 'cho');
  else if (act === 'gui'){
    text = String(text || '').slice(0, 2000).trim();
    if (!text) return {error:'Câu trả lời đang trống.'};
    if (cu.trang !== 'cho') return {error:'Khách này đã được trả lời rồi.'};
    if (D.prepare(`SELECT COUNT(*) c FROM chat_lenh WHERE conv = ? AND trang = 'cho'`).get(conv).c > 0) return {error:'Đang chờ bot gửi câu trước.'};
    D.prepare(`INSERT INTO chat_lenh (conv, text, by_name, at, trang, kq) VALUES (?,?,?,?, 'cho', ?)`).run(conv, text, (by || 'Waxshop').slice(0, 60), chatNow(), String(+cu.data.tKhach || 0));
  } else return {error:'Thao tác lạ.'};
  return {ok:true};
}
function chatRoute(req, res, body){
  const out = (o, code = 200) => { res.writeHead(code, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'}); res.end(JSON.stringify(o)); };
  if (req.method !== 'POST') return out({ok:false, error:'Cổng này chỉ nhận POST từ bot.'}, 405);
  let inp; try { inp = JSON.parse(body || '{}'); } catch(e){ return out({ok:false, error:'Không đọc được JSON.'}, 400); }
  const tok = String(inp.token || '');
  if (tok.length < 32) return out({ok:false, error:'Thiếu token.'}, 400);
  const [tt] = ingestDevice(tok, inp.label || 'Bot chat CSKH', req.socket.remoteAddress);
  if (tt !== 'ok') return out({ok:false, pending: tt === 'pending', error: tt === 'pending'
    ? 'Chờ chủ cho phép: Marketing Hub → Cài đặt → Nhận số liệu quảng cáo tự động → Cho phép.'
    : 'Thiết bị này đã bị thu hồi quyền gửi.'}, 403);
  kvSet('chat_bot_at', chatNow());
  return out(chatBot(inp));
}

function ingestRoute(req, res, body){
  const out = (o, code = 200) => { res.writeHead(code, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'}); res.end(JSON.stringify(o)); };
  if (req.method === 'GET'){
    if (!/[?&]script=/.test(req.url)) return out({ok:false, error:'Cổng này chỉ nhận POST từ tác vụ tự động.'}, 405);
    res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'no-store'});
    return res.end(fs.readFileSync(path.join(__dirname, 'api/push_hub.py'), 'utf8')
      .replace('__HUB_INGEST__', `http://localhost:${PORT}/api/ingest.php`));
  }
  let inp; try { inp = JSON.parse(body || '{}'); } catch(e){ return out({ok:false, error:'Không đọc được JSON.'}, 400); }
  const tok = String(inp.token || '');
  if (tok.length < 32) return out({ok:false, error:'Thiếu token.'}, 400);
  const [tt, devId] = ingestDevice(tok, inp.label, req.socket.remoteAddress);
  if (tt !== 'ok') return out({ok:false, pending: tt === 'pending', error: tt === 'pending'
    ? 'Chờ chủ cho phép: Marketing Hub → Cài đặt → Nhận số liệu quảng cáo tự động → Cho phép.'
    : 'Thiết bị này đã bị thu hồi quyền gửi số.'}, 403);
  const r = adIngest(String(inp.history_csv || ''), String(inp.campaigns_csv || ''));
  ingestTouch(devId, r);
  return out(Object.assign({ok:true, need_full:ingestNeedFull(devId)}, r));
}

/* ---------------- Theo dõi đối thủ: bản Node của các hàm rv… trong api/lib.php ---------------- */
const RV_TOP = 20, RV_TICKET_GIO = 6, RV_SP_TOP = 10, RV_SP_GIU = 400, RV_SP_BU_NGAY = 7, RV_SP_BU_MAX = 60;   // xem RV_SP_BU_NGAY bên PHP
let rvSpBuCon = 0;
const RV_TAN = [7, 14, 30], RV_HAN_SOM = 2;      // xem RV_TAN bên api/lib.php
const rvDaTao = new WeakSet();          // kho nào đã dựng bảng rv… rồi
function rvTables(D){
  if (rvDaTao.has(D)) return;
  rvDaTao.add(D);
  D.exec(`CREATE TABLE IF NOT EXISTS rv_kw (id TEXT PRIMARY KEY, kw TEXT NOT NULL, kind TEXT,
      note TEXT, off INTEGER DEFAULT 0, created TEXT);
    CREATE TABLE IF NOT EXISTS rv_scan (kw_id TEXT NOT NULL, date TEXT NOT NULL, src TEXT NOT NULL,
      d_from TEXT, d_to TEXT, at TEXT, data TEXT, PRIMARY KEY (kw_id, date, src));
    CREATE TABLE IF NOT EXISTS rv_mine (shop_id TEXT PRIMARY KEY, name TEXT);
    CREATE TABLE IF NOT EXISTS rv_vol (kw_id TEXT NOT NULL, date TEXT NOT NULL, d_from TEXT, d_to TEXT,
      vol INTEGER, at TEXT, rel TEXT, PRIMARY KEY (kw_id, date));
    CREATE TABLE IF NOT EXISTS rv_spdesc (item_id TEXT PRIMARY KEY, date TEXT, at TEXT, data TEXT);
    CREATE TABLE IF NOT EXISTS rv_sp (item_id TEXT NOT NULL, date TEXT NOT NULL, at TEXT, data TEXT,
      PRIMARY KEY (item_id, date))`);
  if (!D.prepare('PRAGMA table_info(rv_scan)').all().some(r => r.name === 'extra')) D.exec('ALTER TABLE rv_scan ADD COLUMN extra TEXT');
  if (!D.prepare('PRAGMA table_info(rv_kw)').all().some(r => r.name === 'every')) D.exec('ALTER TABLE rv_kw ADD COLUMN every INTEGER DEFAULT 7');
  if (!D.prepare('PRAGMA table_info(rv_kw)').all().some(r => r.name === 'up')) D.exec("ALTER TABLE rv_kw ADD COLUMN up TEXT DEFAULT ''");
  D.exec(`CREATE TABLE IF NOT EXISTS rv_shop (id TEXT PRIMARY KEY, name TEXT, shops TEXT, created TEXT);
    CREATE TABLE IF NOT EXISTS rv_shscan (shop_id TEXT NOT NULL, date TEXT NOT NULL, d_from TEXT, d_to TEXT,
      at TEXT, data TEXT, PRIMARY KEY (shop_id, date));
    CREATE TABLE IF NOT EXISTS rv_shdeep (shop_id TEXT NOT NULL, date TEXT NOT NULL, d_from TEXT, d_to TEXT,
      at TEXT, data TEXT, extra TEXT, PRIMARY KEY (shop_id, date))`);
  if (!D.prepare('PRAGMA table_info(rv_shop)').all().some(r => r.name === 'every')) D.exec('ALTER TABLE rv_shop ADD COLUMN every INTEGER DEFAULT 14');
}
const rvTan = v => RV_TAN.includes(Math.trunc(+v)) ? Math.trunc(+v) : 7;
const rvCong = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
/* [tới hạn?, ngày lần tới theo lịch] — xem rvKwHan() bên PHP */
function rvKwHan(last, every, off, nay){
  if (!last) return [!off, ''];
  return [!off && rvCong(last, every - RV_HAN_SOM) <= nay, rvCong(last, every)];
}
const rvNorm = s => String(s || '').trim().toLowerCase().replace(/\s+/gu, ' ');
const rvNgay = s => { s = String(s || '').replace(/\D/g, ''); return s.length === 8 ? `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}` : ''; };
function rvItem(p){
  const b = String(p.product_base_id || '').split('__');
  const item = String(b[1] || '').replace(/\D/g, '');
  if (!item) return null;
  const url = String(p.url_product || ''), img = String(p.url_thumbnail || '');
  const so = k => Math.round(+p[k] || 0);
  return {
    id:item, sid:String(b[2] || '').replace(/\D/g, ''),
    n:String(p.product_name || '').replace(/\s+/gu, ' ').trim(),
    img:img.startsWith('https://') ? img : '', url:url.startsWith('https://shopee.vn/') ? url : '',
    shop:String(p.shop_name || '').trim(), mall:Math.trunc(+p.official_type || 0) === 1,
    brand:String(p.final_brand || '').trim(), created:String(p.platform_created_at || '').slice(0, 10),
    p:so('price'), pmin:so('price_min'), pmax:so('price_max'),
    sold:so('order_count'), rev:so('revenue'), rc:so('rating_count'), ra:Math.round((+p.rating_avg || 0) * 100) / 100,
    o:so('order_custom'), op:so('previous_order_custom'), r:so('revenue_custom'), rp:so('previous_revenue_custom')
  };
}
/* Ba cấp từ khoá — xem rvKind()/rvKwUp() bên PHP */
const RV_CAP = {main:0, brand:1, sp:2};
const rvKind = k => RV_CAP[k] != null ? k : 'main';
function rvKwUp(up, kind, id){
  if (!up || up === id || kind === 'main') return '';
  const k = rvKwList(true).find(x => x.id === up);
  return k && RV_CAP[k.kind] < RV_CAP[kind] ? up : '';
}
function rvKwList(caTat = true){
  const D = db(); rvTables(D);
  return D.prepare(`SELECT k.*, (SELECT MAX(date) FROM rv_scan s WHERE s.kw_id = k.id) last,
      (SELECT COUNT(*) FROM rv_scan s WHERE s.kw_id = k.id) n FROM rv_kw k ORDER BY k.created`).all()
    .filter(r => caTat || r.off !== 1)
    .map(r => {
      const every = rvTan(r.every), last = String(r.last || ''), [due, next] = rvKwHan(last, every, r.off === 1, vnNow().date);
      return {id:String(r.id), kw:String(r.kw), kind:rvKind(r.kind), up:String(r.up || ''), note:String(r.note || ''),
              off:r.off === 1, every, due, next, last, n:r.n};
    });
}
function rvKwCheck(D, inp){
  let kw = D.prepare('SELECT * FROM rv_kw WHERE id = ?').get(String(inp.kw_id || ''));
  /* create — xem chú thích ở rvKwCheck() bên PHP */
  if (!kw && inp.create && Array.isArray(inp.query) && inp.query.length === 1){
    const ten = String(inp.query[0] || '').replace(/\s+/gu, ' ').trim();
    const co = rvKwList(true).find(k => rvNorm(k.kw) === rvNorm(ten));
    if (co) kw = {id:co.id, kw:co.kw};
    else if (ten && [...ten].length <= 120){
      kw = {id:'rk' + crypto.randomBytes(6).toString('hex'), kw:ten};
      D.prepare('INSERT INTO rv_kw (id, kw, kind, note, off, created) VALUES (?,?,?,?,0,?)').run(kw.id, ten, 'main', '', iso());
    }
  }
  if (!kw) return [null, 'Không thấy từ khoá này trong danh sách theo dõi.'];
  const qs = (Array.isArray(inp.query) ? inp.query : []).map(rvNorm);
  if (qs.length !== 1 || qs[0] !== rvNorm(kw.kw))
    return [null, `Kết quả gửi lên là của "${qs.join(', ')}", không phải "${kw.kw}".`];
  return [kw, ''];
}
const rvNgayQuet = inp => { const nay = vnNow().date, d = rvNgay(inp.date); return (!d || d > nay) ? nay : d; };
function rvExtra(inp){
  const aggs = Array.isArray(inp.basic) ? inp.basic : [];
  if (!aggs.length) return null;
  const tong = e => Math.round(((e && e.platforms) || []).reduce((t, p) => t + (+p.value || 0), 0));
  const A = {}; aggs.forEach(a => { if (a && a.aggregation) A[a.aggregation] = a; });
  const mot = k => A[k] ? tong(A[k].entity) : 0;
  const gia = new Map();
  [['REVENUE__BY__PRICE_RANGE_CUSTOM', 'r'], ['ORDER_COUNT__BY__PRICE_RANGE_CUSTOM', 'o']].forEach(([k, f]) =>
    ((A[k] && A[k].entities) || []).forEach(e => {
      const tu = Math.trunc(+e.from || 0), den = e.to != null ? Math.trunc(+e.to || 0) : 0, kk = tu + '-' + den;
      if (!gia.has(kk)) gia.set(kk, {f:tu, t:den, r:0, o:0});
      gia.get(kk)[f] = tong(e);
    }));
  const so = (x, k) => Math.round(+x[k] || 0);
  return {
    market:{r:mot('REVENUE_TOTAL_CUSTOM'), rp:mot('PREVIOUS_REVENUE_TOTAL_CUSTOM'), o:mot('ORDER_TOTAL_CUSTOM'),
            op:mot('PREVIOUS_ORDER_TOTAL_CUSTOM'), np:mot('PRODUCT_TOTAL'), npp:mot('PREVIOUS_PRODUCT_TOTAL'),
            ns:mot('SHOP_TOTAL'), nsp:mot('PREVIOUS_SHOP_TOTAL')},
    price:[...gia.values()].sort((a, b) => a.f - b.f),
    brands:(Array.isArray(inp.groups) ? inp.groups : []).slice(0, 10).filter(g => g && typeof g === 'object').map(g => (
      {b:String(g.brand || '').trim(), r:so(g, 'revenue_custom_sum'), rp:so(g, 'previous_revenue_custom_sum'),
       o:so(g, 'order_custom_sum'), np:so(g, 'product_total'), ns:so(g, 'shop_total'), ap:so(g, 'avg_price')})),
    shops:(Array.isArray(inp.shops) ? inp.shops : []).slice(0, 10).filter(g => g && typeof g === 'object').map(g => (
      {sid:String(g.shop_platform_id || '').replace(/\D/g, ''), n:String(g.shop_name || '').trim(),
       mall:Math.trunc(+g.official_type || 0) === 1, r:so(g, 'revenue_custom_sum'), rp:so(g, 'previous_revenue_custom_sum'),
       o:so(g, 'order_custom_sum'), np:so(g, 'product_total'), ap:so(g, 'avg_price'), tb:String(g.top_brand || '').trim()}))
  };
}
function rvScanSave(inp){
  const D = db(); rvTables(D);
  const [kw, loi] = rvKwCheck(D, inp);
  if (!kw) return {error:loi};
  const m = new Map();
  (Array.isArray(inp.products) ? inp.products : []).forEach(p => { const x = p && typeof p === 'object' ? rvItem(p) : null; if (x) m.set(x.id, x); });
  if (!m.size) return {error:'Không có sản phẩm nào trong kết quả.'};
  const items = [...m.values()].sort((a, b) => b.r - a.r).slice(0, RV_TOP);
  const date = rvNgayQuet(inp), tu = rvNgay(inp.from), den = rvNgay(inp.to), extra = rvExtra(inp);
  D.prepare(`INSERT INTO rv_scan (kw_id, date, src, d_from, d_to, at, data, extra) VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(kw_id, date, src) DO UPDATE SET d_from=COALESCE(NULLIF(excluded.d_from, ''), rv_scan.d_from),
      d_to=COALESCE(NULLIF(excluded.d_to, ''), rv_scan.d_to),
      at=excluded.at, data=excluded.data, extra=COALESCE(excluded.extra, rv_scan.extra)`)
    .run(String(kw.id), date, 'metric', tu, den, iso(), JSON.stringify(items), extra ? JSON.stringify(extra) : null);
  return {ok:true, kw:String(kw.kw), kw_id:String(kw.id), date, from:tu, to:den, n:items.length,
          top:items[0].shop + ' — ' + [...items[0].n].slice(0, 50).join(''),
          market:extra ? extra.market.r : null, price:extra ? extra.price.length : 0};
}
function rvVolSave(inp){
  const D = db(); rvTables(D);
  const [kw, loi] = rvKwCheck(D, inp);
  if (!kw) return {error:loi};
  let vol = null, rel = [];
  (Array.isArray(inp.keywords) ? inp.keywords : []).forEach(k => {
    if (!k || typeof k !== 'object') return;
    const ten = String(k.keyword || '').trim(), v = Math.round(+k.search_volume || 0);
    if (!ten) return;
    if (rvNorm(ten) === rvNorm(kw.kw)) vol = v; else rel.push({k:ten, v});
  });
  if (vol === null && !rel.length) return {error:'Không có từ khoá nào trong kết quả.'};
  rel = rel.sort((a, b) => b.v - a.v).slice(0, 15);
  const date = rvNgayQuet(inp);
  D.prepare(`INSERT INTO rv_vol (kw_id, date, d_from, d_to, vol, at, rel) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(kw_id, date) DO UPDATE SET d_from=excluded.d_from, d_to=excluded.d_to, vol=excluded.vol,
      at=excluded.at, rel=excluded.rel`).run(String(kw.id), date, rvNgay(inp.from), rvNgay(inp.to), vol, iso(), JSON.stringify(rel));
  return {ok:true, kw:String(kw.kw), kw_id:String(kw.id), date, vol, rel:rel.length};
}
function rvVols(kwId, max = 60){
  const D = db(); rvTables(D);
  return D.prepare('SELECT date, d_from, d_to, vol, rel FROM rv_vol WHERE kw_id = ? ORDER BY date DESC LIMIT ' + max).all(kwId)
    .map(r => { let d = []; try { d = JSON.parse(r.rel); } catch(e){}
      return {date:r.date, from:r.d_from || '', to:r.d_to || '', vol:r.vol == null ? null : r.vol, rel:Array.isArray(d) ? d : []}; });
}
function rvScans(kwId, max = 60){
  const D = db(); rvTables(D);
  return D.prepare('SELECT date, src, d_from, d_to, at, data, extra FROM rv_scan WHERE kw_id = ? ORDER BY date DESC LIMIT ' + max).all(kwId)
    .map(r => { let d = [], x = null; try { d = JSON.parse(r.data); } catch(e){} try { x = JSON.parse(r.extra || 'null'); } catch(e){}
      return {date:r.date, src:r.src, from:r.d_from || '', to:r.d_to || '', at:r.at || '', items:Array.isArray(d) ? d : [], extra:x || null}; });
}
/* Trang sản phẩm Shopee — xem chú thích ở rvSpClean() … rvScanIds() bên PHP */
function rvSpClean(x){
  const id = String((x && x.id) ?? '').replace(/\D/g, '');
  if (!id || id.length > 20) return null;
  const vh = v => (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') ? String(v) : '';
  const chu = (v, n) => [...vh(v).replace(/\s+/gu, ' ').trim()].slice(0, n).join('');
  const so = v => { const n = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' && isFinite(+v) ? +v : 0); return isFinite(n) ? n : 0; };
  const tien = v => Math.max(0, Math.min(2000000000, Math.round(so(v))));
  const anh = v => /^[A-Za-z0-9._-]{8,80}$/.test(vh(v)) ? vh(v) : '';
  const mang = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
  const obj = v => v && typeof v === 'object';
  const pct = v => Math.max(0, Math.min(100, Math.round(so(v) * 10) / 10));
  const lines = mang(x.lines).slice(0, 8).filter(obj).map(l => ({
    k: ['sp', 'shop', 'platform', 'ads'].includes(l.k) ? l.k : 'other', lab: chu(l.lab, 60), amt: tien(l.amt), min: tien(l.min),
    pct: pct(l.pct), val: tien(l.val), cap: tien(l.cap), code: chu(l.code, 40)}));
  const models = mang(x.models).slice(0, 80).filter(m => obj(m) && chu(m.n, 120) !== '')
    .map(m => ({n: chu(m.n, 120), p: tien(m.p), pb: tien(m.pb), ok: !!m.ok}));
  const tiers = mang(x.tiers).slice(0, 3).filter(obj).map(t => ({n: chu(t.n, 60), o: mang(t.o).slice(0, 60).map(o => chu(o, 80))}));
  const vouchers = mang(x.vouchers).slice(0, 12).filter(obj).map(v => ({
    code: chu(v.code, 40), min: tien(v.min), val: tien(v.val), pct: pct(v.pct), cap: tien(v.cap), coin: !!v.coin,
    start: Math.max(0, Math.trunc(so(v.start))),
    end: Math.max(0, Math.trunc(so(v.end))), used: Math.max(0, Math.min(100, Math.trunc(so(v.used)))), lab: chu(v.lab, 60)}));
  const def = obj(x.def) ? x.def : {};
  return {
    id, sid: String(x.sid ?? '').replace(/\D/g, ''), n: chu(x.n, 300), shop: chu(x.shop, 120),
    img: anh(x.img), imgs: mang(x.imgs).slice(0, 12).map(anh).filter(Boolean),
    video: !!x.video, sold: chu(x.sold, 20),
    ra: Math.round(Math.max(0, Math.min(5, so(x.ra))) * 100) / 100, rc: tien(x.rc), liked: tien(x.liked),
    def: {n: chu(def.n, 120), pb: tien(def.pb), f: tien(def.f)},
    lines, models, tiers, vouchers,
    tags: mang(x.tags).slice(0, 6).map(t => chu(t, 40)).filter(Boolean),
    dimgs: [...new Set(mang(x.dimgs).slice(0, 40).map(anh).filter(Boolean))], desc: rvMoTaSach(x.desc)
  };
}
/* xem rvMoTaSach() / rvDescs() bên PHP */
function rvMoTaSach(v){
  const t = (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/gu, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return [...t].slice(0, 4000).join('');
}
function rvDescs(ids){
  const D = db(); rvTables(D);
  ids = [...new Set((Array.isArray(ids) ? ids : []).map(i => String(i).replace(/\D/g, '')).filter(Boolean))].slice(0, 80);
  const out = {};
  if (!ids.length) return out;
  D.prepare('SELECT item_id, date, data FROM rv_spdesc WHERE item_id IN (' + ids.map(() => '?').join(',') + ')').all(...ids).forEach(r => {
    let d = null; try { d = JSON.parse(r.data); } catch(e){}
    if (d && typeof d === 'object') out[String(r.item_id)] = {date: r.date, dimgs: d.dimgs || [], desc: d.desc || ''};
  });
  return out;
}
function rvSpSave(inp){
  const D = db(); rvTables(D);
  const x = inp.item && typeof inp.item === 'object' ? rvSpClean(inp.item) : null;
  if (!x) return {error:'Gói gửi lên không có sản phẩm.'};
  if (x.n === '' || (!x.models.length && !x.def.f))
    return {error:'Sản phẩm ' + x.id + ' không có tên, hoặc không có giá lẫn phân loại — trang chưa tải xong?'};
  const date = rvNgayQuet(inp);
  const mt = {dimgs: x.dimgs, desc: x.desc};
  delete x.dimgs; delete x.desc;
  x.nd = mt.dimgs.length;
  if (mt.dimgs.length || mt.desc !== '')
    D.prepare(`INSERT INTO rv_spdesc (item_id, date, at, data) VALUES (?,?,?,?)
        ON CONFLICT(item_id) DO UPDATE SET date=excluded.date, at=excluded.at, data=excluded.data`).run(x.id, date, iso(), JSON.stringify(mt));
  D.prepare(`INSERT INTO rv_sp (item_id, date, at, data) VALUES (?,?,?,?)
      ON CONFLICT(item_id, date) DO UPDATE SET at=excluded.at, data=excluded.data`).run(x.id, date, iso(), JSON.stringify(x));
  D.prepare('DELETE FROM rv_sp WHERE item_id = ? AND date < ?')
   .run(x.id, new Date(Date.parse(date + 'T00:00:00Z') - RV_SP_GIU * 864e5).toISOString().slice(0, 10));
  return {ok:true, id:x.id, date, models:x.models.length, lines:x.lines.length, f:x.def.f, nd:x.nd, desc:[...mt.desc].length};
}
function rvSpList(buMax = RV_SP_BU_MAX){
  const D = db(); rvTables(D);
  const mine = D.prepare('SELECT shop_id FROM rv_mine').all().map(r => String(r.shop_id));
  const out = new Map(), bu = new Map();
  const buThem = (x, hang, nhan) => {
    const id = String(x.id || '');
    if (!id || !x.url) return;
    if (!bu.has(id)) bu.set(id, {id, sid:String(x.sid || ''), url:String(x.url), shop:String(x.shop || ''), kws:[], hang});
    const b = bu.get(id); b.hang = Math.min(b.hang, hang);
    if (!b.kws.includes(nhan)) b.kws.push(nhan);
  };
  rvKwList(false).forEach(k => {
    const r = D.prepare('SELECT data FROM rv_scan WHERE kw_id = ? ORDER BY date DESC LIMIT 1').get(k.id);
    let items = []; try { items = JSON.parse((r && r.data) || '[]'); } catch(e){}
    (Array.isArray(items) ? items : []).forEach((x, i) => {
      if (i >= RV_SP_TOP && !mine.includes(String(x.sid || ''))) return buThem(x, i, k.kw);
      const id = String(x.id || '');
      if (!id || !x.url) return;
      if (!out.has(id)) out.set(id, {id, sid:String(x.sid || ''), url:String(x.url), shop:String(x.shop || ''), kws:[]});
      out.get(id).kws.push(k.kw);
    });
  });
  rvShopScans(1).forEach(sh => {
    const s = sh.scans[0];
    if (!s) return;
    const moiTu = rvCong(s.date, -RV_SH_MOI_NGAY);
    s.top.concat(s.new.filter(x => String(x.created || '') >= moiTu)).forEach(x => {
      const id = String(x.id || '');
      if (!id || !x.url) return;
      if (!out.has(id)) out.set(id, {id, sid:String(x.sid || ''), url:String(x.url), shop:String(x.shop || ''), kws:[]});
      const nhan = 'Gian hàng: ' + sh.name;
      if (!out.get(id).kws.includes(nhan)) out.get(id).kws.push(nhan);
    });
  });
  rvShopScans(1, 1).forEach(sh => {
    const dp = sh.deep[0];
    if (!dp) return;
    dp.items.slice(RV_SP_TOP).forEach((x, i) => buThem(x, RV_SP_TOP + i, 'Gian hàng: ' + sh.name));
    dp.items.slice(0, RV_SP_TOP).forEach(x => {
      const id = String(x.id || '');
      if (!id || !x.url) return;
      if (!out.has(id)) out.set(id, {id, sid:String(x.sid || ''), url:String(x.url), shop:String(x.shop || ''), kws:[]});
      const nhan = 'Gian hàng: ' + sh.name;
      if (!out.get(id).kws.includes(nhan)) out.get(id).kws.push(nhan);
    });
  });
  /* đọc bổ sung — xem RV_SP_BU_NGAY bên PHP */
  out.forEach((v, id) => bu.delete(id));
  rvSpBuCon = 0;
  if (bu.size){
    const nay = vnNow().date, han = rvCong(nay, -RV_SP_BU_NGAY), cu = {}, ids = [...bu.keys()];
    for (let i = 0; i < ids.length; i += 300){
      const lo = ids.slice(i, i + 300);
      D.prepare('SELECT item_id, MAX(date) d FROM rv_sp WHERE item_id IN (' + lo.map(() => '?').join(',') + ') GROUP BY item_id').all(...lo)
        .forEach(r => { cu[String(r.item_id)] = String(r.d); });
    }
    const k = x => [cu[x.id] === nay ? 0 : 1, cu[x.id] ? 1 : 0, x.hang];
    const can = [...bu.values()].filter(x => (cu[x.id] || '') < han || cu[x.id] === nay)
      .sort((a, b) => { const p = k(a), q = k(b); for (let i = 0; i < 3; i++) if (p[i] !== q[i]) return p[i] - q[i]; return 0; });
    rvSpBuCon = can.filter(x => cu[x.id] !== nay).length;
    can.slice(0, Math.max(0, Math.min(500, Math.trunc(+buMax) || 0))).forEach(x => { delete x.hang; x.bu = true; out.set(x.id, x); });
  }
  if (out.size){
    const xong = new Set(D.prepare('SELECT item_id FROM rv_sp WHERE date = ?').all(vnNow().date).map(r => String(r.item_id)));
    out.forEach(o => { o.done = xong.has(o.id); });
  }
  return [...out.values()];
}
function rvSps(ids, max = 8){
  const D = db(); rvTables(D);
  ids = [...new Set(ids.map(i => String(i).replace(/\D/g, '')).filter(Boolean))];
  const out = {};
  for (let i = 0; i < ids.length; i += 200){
    const lo = ids.slice(i, i + 200);
    D.prepare('SELECT item_id, date, data FROM rv_sp WHERE item_id IN (' + lo.map(() => '?').join(',') +
              ') AND date IN (SELECT s2.date FROM rv_sp s2 WHERE s2.item_id = rv_sp.item_id ORDER BY s2.date DESC LIMIT ' + Math.trunc(max) +
              ') ORDER BY date DESC').all(...lo)
      .forEach(r => {
        const id = String(r.item_id);
        let d = null; try { d = JSON.parse(r.data); } catch(e){}
        if (d && typeof d === 'object') (out[id] = out[id] || []).push(Object.assign({date:r.date}, d));
      });
  }
  return out;
}
const rvScanIds = (scans, lan = 8) => [...new Set(scans.slice(0, lan).flatMap(s => s.items.map(x => String(x.id || ''))))];
/* Gian hàng đối thủ — xem chú thích ở rvShopSave() … rvShopIds() bên PHP */
const RV_SH_GIU = 10, RV_SH_TAN = 7, RV_SH_MOI_NGAY = 45;
const RV_SH_SAU = 60, RV_SH_SAU_TAN = [0, 7, 14, 30], RV_SH_SAU_MD = 14;     // xem RV_SH_SAU bên PHP
const rvShSauTan = v => { const n = v == null ? NaN : Math.trunc(+v); return RV_SH_SAU_TAN.includes(n) ? n : RV_SH_SAU_MD; };
function rvShopSave(inp){
  const D = db(); rvTables(D);
  const d = inp.data && typeof inp.data === 'object' ? inp.data : {};
  const sum = Array.isArray(d.summary) ? d.summary : [];
  if (!sum.length) return {error:'Gói gửi lên không có gian hàng nào (thiếu summary).'};
  const ds = k => d[k] && Array.isArray(d[k].data) ? d[k].data : [];
  const top = ds('products_top_selling');
  let moi = ds('products_new_product'); if (!moi.length) moi = ds('products_new_products');
  const chu = (v, n) => [...String(v == null || typeof v === 'object' ? '' : v).replace(/\s+/gu, ' ').trim()].slice(0, n).join('');
  const so = (x, k) => Math.round(x && typeof x === 'object' && isFinite(+x[k]) ? +x[k] : 0);
  const date = rvNgayQuet(inp), tu = rvNgay(inp.from), den = rvNgay(inp.to);
  const ins = D.prepare(`INSERT INTO rv_shscan (shop_id, date, d_from, d_to, at, data) VALUES (?,?,?,?,?,?)
      ON CONFLICT(shop_id, date) DO UPDATE SET d_from=excluded.d_from, d_to=excluded.d_to, at=excluded.at, data=excluded.data`);
  const insS = D.prepare(`INSERT INTO rv_shop (id, name, shops, created) VALUES (?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name, shops=excluded.shops`);
  const xong = [];
  sum.slice(0, 60).forEach(g => {
    if (!g || typeof g !== 'object') return;
    const gid = String(g.id != null ? g.id : g.shop_group_tag != null ? g.shop_group_tag : '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!gid || gid.length > 40) return;
    const shops = [], ten = new Map();
    (Array.isArray(g.shops) ? g.shops : []).slice(0, 10).forEach(x => {
      if (!x || typeof x !== 'object') return;
      const sid = String(x.shop_platform_id || '').replace(/\D/g, '');
      if (!sid) return;
      const img = String(x.shop_url_image || '');
      shops.push({sid, n:chu(x.shop_name, 120), user:chu(x.shop_username, 80), mall:Math.trunc(+x.official_type || 0) === 1,
                  img:img.startsWith('https://') ? img : ''});
      ten.set(sid, shops[shops.length - 1].n);
    });
    if (!shops.length) return;
    const name = chu(g.title, 120) || shops[0].n;
    const loc = ps => {
      const m = new Map();
      ps.forEach(p => {
        if (!p || typeof p !== 'object') return;
        const sid = String(String(p.shop_base_id || '').split('__')[1] || '').replace(/\D/g, '');
        if (!ten.has(sid)) return;
        const x = rvItem(String(p.shop_name || '').trim() ? p : Object.assign({}, p, {shop_name:ten.get(sid)}));
        if (x) m.set(x.id, x);
      });
      return [...m.values()];
    };
    const t = loc(top).sort((a, b) => b.r - a.r);
    const m = loc(moi).sort((a, b) => a.created < b.created ? 1 : a.created > b.created ? -1 : 0);
    const wk = (Array.isArray(g.revenue_by_time) ? g.revenue_by_time : []).slice(0, 16).filter(w => w && typeof w === 'object')
      .map(w => ({f:rvNgay(w.start_date), t:rvNgay(w.end_date), v:so(w, 'value')}));
    const data = {sum:{r:so(g, 'order_revenue_custom'), rp:so(g, 'order_revenue_custom_previous'), o:so(g, 'order_count_custom'),
                       op:so(g, 'order_count_custom_previous'), np:so(g, 'total_products'), wk},
                  top:t.slice(0, RV_SH_GIU), new:m.slice(0, RV_SH_GIU)};
    insS.run(gid, name, JSON.stringify(shops), iso());
    ins.run(gid, date, tu, den, iso(), JSON.stringify(data));
    xong.push({id:gid, name, r:data.sum.r, top:data.top.length, new:data.new.length});
  });
  if (!xong.length) return {error:'Không đọc được gian hàng nào trong gói gửi lên.'};
  return {ok:true, date, from:tu, to:den, n:xong.length, shops:xong};
}
function rvShopScans(max = 12, maxSau = 8){
  const D = db(); rvTables(D);
  const st = D.prepare('SELECT date, d_from, d_to, at, data FROM rv_shscan WHERE shop_id = ? ORDER BY date DESC LIMIT ' + Math.trunc(max));
  const stS = D.prepare('SELECT date, d_from, d_to, at, data, extra FROM rv_shdeep WHERE shop_id = ? ORDER BY date DESC LIMIT ' + Math.trunc(maxSau));
  return D.prepare('SELECT * FROM rv_shop ORDER BY created, id').all().map(r => {
    const deep = [];
    stS.all(String(r.id)).forEach(s => {
      let d = null; try { d = JSON.parse(s.data); } catch(e){}
      if (!Array.isArray(d)) return;
      let ex = null; try { ex = JSON.parse(s.extra || 'null'); } catch(e){}
      deep.push({date:String(s.date), from:String(s.d_from || ''), to:String(s.d_to || ''), at:String(s.at || ''), items:d, extra:ex || null});
    });
    const scans = [];
    st.all(String(r.id)).forEach(s => {
      let d = null; try { d = JSON.parse(s.data); } catch(e){}
      if (!d || typeof d !== 'object') return;
      scans.push({date:String(s.date), from:String(s.d_from || ''), to:String(s.d_to || ''), at:String(s.at || ''),
                  sum:d.sum && typeof d.sum === 'object' ? d.sum : {}, top:Array.isArray(d.top) ? d.top : [], new:Array.isArray(d.new) ? d.new : []});
    });
    let sh = []; try { sh = JSON.parse(r.shops || '[]'); } catch(e){}
    return {id:String(r.id), name:String(r.name || ''), shops:Array.isArray(sh) ? sh : [], scans, every:rvShSauTan(r.every), deep};
  });
}
function rvShopDeepSave(inp){
  const D = db(); rvTables(D);
  const gid = String(inp.shop_id || '');
  const sh = D.prepare('SELECT * FROM rv_shop WHERE id = ?').get(gid);
  if (!sh) return {error:'Không thấy gian hàng này trong Hub — quét trang Theo dõi đối thủ (do:"shops") trước.'};
  let ds = []; try { ds = JSON.parse(sh.shops || '[]'); } catch(e){}
  const sids = ds.map(x => String(x.sid));
  const qs = Array.isArray(inp.query) ? inp.query : [];
  const qSid = qs.map(q => { const m = String(q).match(/shopee\.vn\/shop\/(\d+)/) || String(q).match(/^\s*(\d{5,})\s*$/); return m ? m[1] : null; }).filter(Boolean);
  if (!qs.length || qSid.length !== qs.length || qSid.some(x => !sids.includes(x)))
    return {error:'Kết quả gửi lên là của "' + qs.map(String).join(', ') + '", không phải link shop của "' + sh.name +
                  '" (' + sids.map(x => 'https://shopee.vn/shop/' + x).join(', ') + ').'};
  const m = new Map();
  (Array.isArray(inp.products) ? inp.products : []).forEach(p => { const x = p && typeof p === 'object' ? rvItem(p) : null; if (x && sids.includes(x.sid)) m.set(x.id, x); });
  if (!m.size) return {error:'Không có sản phẩm nào của gian hàng này trong kết quả.'};
  const items = [...m.values()].sort((a, b) => b.r - a.r).slice(0, RV_SH_SAU);
  const date = rvNgayQuet(inp), tu = rvNgay(inp.from), den = rvNgay(inp.to), extra = rvExtra(inp);
  D.prepare(`INSERT INTO rv_shdeep (shop_id, date, d_from, d_to, at, data, extra) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(shop_id, date) DO UPDATE SET d_from=excluded.d_from, d_to=excluded.d_to, at=excluded.at,
      data=excluded.data, extra=COALESCE(excluded.extra, rv_shdeep.extra)`)
    .run(gid, date, tu, den, iso(), JSON.stringify(items), extra ? JSON.stringify(extra) : null);
  return {ok:true, shop_id:gid, name:String(sh.name), date, from:tu, to:den, n:items.length, top:[...items[0].n].slice(0, 50).join('')};
}
function rvShopHan(){
  const D = db(); rvTables(D);
  const n = D.prepare('SELECT COUNT(*) c FROM rv_shop').get().c;
  const last = String(D.prepare('SELECT MAX(date) d FROM rv_shscan').get().d || '');
  const [due, next] = rvKwHan(last, RV_SH_TAN, false, vnNow().date);
  const list = D.prepare('SELECT s.*, (SELECT MAX(date) FROM rv_shdeep d WHERE d.shop_id = s.id) last FROM rv_shop s ORDER BY s.created, s.id').all().map(r => {
    const every = rvShSauTan(r.every), l = String(r.last || '');
    const [d2, n2] = every ? rvKwHan(l, every, false, vnNow().date) : [false, ''];
    let ds = []; try { ds = JSON.parse(r.shops || '[]'); } catch(e){}
    return {id:String(r.id), name:String(r.name || ''), links:ds.map(x => 'https://shopee.vn/shop/' + x.sid), every, last:l, due:d2, next:n2};
  });
  return {n, last, every:RV_SH_TAN, due, next, list};
}
/* ⏰ nhắc quét — xem rvNhac() bên PHP */
function rvNhac(){
  const nay = vnNow().date, kws = rvKwList(false).filter(k => k.due), sh = rvShopHan();
  const sau = sh.list.filter(x => x.due), shDue = sh.due && sh.n > 0;
  const hans = kws.map(k => k.next || nay).concat(shDue ? [sh.next || nay] : [], sau.map(x => x.next || nay)).sort();
  const luot = kws.length + (shDue ? 1 : 0) + sau.length, tasks = [];
  if (hans.length){
    const dem = [['main', 'từ khoá chính'], ['brand', 'tên hãng'], ['sp', 'tên sản phẩm']]
      .map(([k, t]) => { const n = kws.filter(x => x.kind === k).length; return n ? n + ' ' + t : ''; }).filter(Boolean);
    if (shDue) dem.push(sh.n + ' gian hàng');
    if (sau.length) dem.push(sau.length + ' quét sâu');
    const cu = kws.slice().sort((a, b) => (a.last || '0').localeCompare(b.last || '0'))[0];
    tasks.push({id:'rvscan_' + hans[0], feed:'prod', due:hans[0], icon:'🎯',
      title:'Quét đối thủ: ' + kws.length + ' từ khoá' + (shDue ? ' + gian hàng' : '') + ' đã tới hạn',
      sub:dem.join(' · ') + ' · tốn khoảng ' + luot + ' lượt Metric' +
        (cu ? ' · lâu nhất: "' + cu.kw + '" ' + (cu.last ? '(quét ' + cu.last.slice(8, 10) + '/' + cu.last.slice(5, 7) + ')' : '(chưa quét lần nào)') : ''),
      ref:{kind:'rvlich'}, rv:true});
  }
  return {tasks, luot, shops:sh};
}
const rvShopIds = (shops, lan = 6) => [...new Set(shops.flatMap(sh => sh.scans.slice(0, lan).flatMap(s => s.top.concat(s.new))
  .concat((sh.deep || []).slice(0, 2).flatMap(s => s.items)).map(x => String(x.id || ''))))];
function rvTicketNew(){
  const t = crypto.randomBytes(20).toString('hex');
  kvSet('rv_ticket', {hash:sha(t), exp:Math.floor(Date.now() / 1000) + RV_TICKET_GIO * 3600});
  return t;
}
function rvTicketOk(t){
  const v = kvGet('rv_ticket', null);
  return !!v && String(t || '').length >= 32 && +v.exp > Date.now() / 1000 && v.hash === sha(String(t));
}
function rivalRoute(req, res, body){
  const h = {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'};
  if (req.headers.origin === 'https://metric.vn' || req.headers.origin === 'https://shopee.vn')
    Object.assign(h, {'Access-Control-Allow-Origin':req.headers.origin, 'Access-Control-Allow-Methods':'POST, OPTIONS',
                      'Access-Control-Allow-Headers':'Content-Type', 'Vary':'Origin'});
  const out = (o, code = 200) => { res.writeHead(code, h); res.end(JSON.stringify(o)); };
  if (req.method === 'OPTIONS'){ res.writeHead(204, h); return res.end(); }
  if (req.method !== 'POST') return out({ok:false, error:'Cổng này chỉ nhận POST từ tác vụ quét.'}, 405);
  let inp; try { inp = JSON.parse(body || '{}'); } catch(e){ return out({ok:false, error:'Không đọc được JSON.'}, 400); }
  if (inp.do === 'kws'){
    const tok = String(inp.token || '');
    if (tok.length < 32) return out({ok:false, error:'Thiếu token.'}, 400);
    const [tt] = ingestDevice(tok, inp.label || 'Tác vụ quét đối thủ', req.socket.remoteAddress);
    if (tt !== 'ok') return out({ok:false, pending: tt === 'pending', error: tt === 'pending'
      ? 'Chờ chủ cho phép: Marketing Hub → Cài đặt → Nhận số liệu quảng cáo tự động → Cho phép.'
      : 'Thiết bị này đã bị thu hồi quyền gửi số.'}, 403);
    return out({ok:true, ticket:rvTicketNew(), url:`http://localhost:${PORT}/api/rival.php`, today:vnNow().date, kws:rvKwList(false), shops:rvShopHan()});
  }
  if (inp.do === 'shops'){
    if (!rvTicketOk(inp.ticket)) return out({ok:false, error:'Vé quét không đúng hoặc đã hết hạn — xin vé mới bằng do:"kws".'}, 403);
    const r = rvShopSave(inp);
    return r.error ? out({ok:false, error:r.error}, 400) : out(r);
  }
  if (inp.do === 'shopdeep'){
    if (!rvTicketOk(inp.ticket)) return out({ok:false, error:'Vé quét không đúng hoặc đã hết hạn — xin vé mới bằng do:"kws".'}, 403);
    const r = rvShopDeepSave(inp);
    return r.error ? out({ok:false, error:r.error}, 400) : out(r);
  }
  if (inp.do === 'scan'){
    if (!rvTicketOk(inp.ticket)) return out({ok:false, error:'Vé quét không đúng hoặc đã hết hạn — xin vé mới bằng do:"kws".'}, 403);
    const r = rvScanSave(inp);
    return r.error ? out({ok:false, error:r.error}, 400) : out(r);
  }
  if (inp.do === 'vol'){
    if (!rvTicketOk(inp.ticket)) return out({ok:false, error:'Vé quét không đúng hoặc đã hết hạn — xin vé mới bằng do:"kws".'}, 403);
    const r = rvVolSave(inp);
    return r.error ? out({ok:false, error:r.error}, 400) : out(r);
  }
  if (inp.do === 'splist' || inp.do === 'sp'){
    if (!rvTicketOk(inp.ticket)) return out({ok:false, error:'Vé quét không đúng hoặc đã hết hạn — xin vé mới bằng do:"kws".'}, 403);
    if (inp.do === 'splist'){ const items = rvSpList(isFinite(+inp.bu) && inp.bu !== '' && inp.bu != null ? +inp.bu : RV_SP_BU_MAX); return out({ok:true, today:vnNow().date, items, bu:rvSpBuCon}); }
    const r = rvSpSave(inp);
    return r.error ? out({ok:false, error:r.error}, 400) : out(r);
  }
  return out({ok:false, error:'Không hiểu yêu cầu.'}, 400);
}

/* ---------------- ảnh của bảng xây dựng: bản Node của imgSave()/img.php ---------------- */
let imgStore = null;
function imgDb(){
  if (imgStore) return imgStore;
  db();
  const {DatabaseSync} = require('node:sqlite');
  imgStore = new DatabaseSync(path.join(__dirname, 'api/data', 'kolhub-img.sqlite'));
  imgStore.exec(`CREATE TABLE IF NOT EXISTS img (id TEXT PRIMARY KEY, build TEXT, mime TEXT, w INTEGER, h INTEGER,
      size INTEGER, data BLOB, by_name TEXT, at TEXT)`);
  return imgStore;
}
const IMG_MAX = 3 * 1024 * 1024;
function imgMime(b){
  if (b.length > 3 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'image/jpeg';
  if (b.length > 8 && b.slice(0, 8).equals(Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]))) return 'image/png';
  if (b.length > 12 && b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return '';
}
function imgSave(build, dataUrl, byName){
  build = build.replace(/[^A-Za-z0-9_-]/g, '');
  if (!build) return {error:'Thiếu bảng xây dựng.'};
  const b64 = dataUrl.replace(/^data:[^,]*,/, '');
  if (!/^[A-Za-z0-9+/=\s]+$/.test(b64)) return {error:'Không đọc được ảnh.'};
  const bin = Buffer.from(b64, 'base64');
  if (!bin.length) return {error:'Không đọc được ảnh.'};
  if (bin.length > IMG_MAX) return {error:'Ảnh quá nặng (' + (bin.length / 1048576).toFixed(1) + ' MB, tối đa 3 MB).'};
  const mime = imgMime(bin);
  if (!mime) return {error:'File này không phải ảnh JPEG, PNG hay WEBP.'};
  const id = 'im' + crypto.randomBytes(8).toString('hex');
  imgDb().prepare('INSERT INTO img (id, build, mime, w, h, size, data, by_name, at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(id, build, mime, 0, 0, bin.length, bin, [...byName].slice(0, 60).join(''), iso());
  return {id, w:0, h:0, size:bin.length, mime};
}
function imgRoute(req, res){
  const no = (c, m) => { res.writeHead(c, {'Content-Type':'text/plain; charset=utf-8', 'Cache-Control':'no-store'}); res.end(m); };
  const s = session(req);
  if (!s) return no(401, 'Chưa đăng nhập');
  let u = khUserById(String(s.user_id || ''));
  if (!u && !s.user_id) u = {role:s.role === 'staff' ? 'staff' : 'owner', perms:JSON.stringify(KH_PERMS), disabled:0};
  if (!u || u.disabled === 1) return no(401, 'Tài khoản đã bị khoá');
  if (!khMay(u, 'build')) return no(403, 'Chưa được cấp quyền Xây dựng sản phẩm');
  const id = String(new URL(req.url, 'http://x').searchParams.get('id') || '').replace(/[^A-Za-z0-9]/g, '');
  const r = id ? imgDb().prepare('SELECT mime, data FROM img WHERE id = ?').get(id) : null;
  if (!r) return no(404, 'Không có ảnh này');
  res.writeHead(200, {'Content-Type':r.mime, 'Cache-Control':'private, max-age=31536000, immutable', 'Content-Length':r.data.length});
  res.end(Buffer.from(r.data));
}

/* ---------------- máy chủ ---------------- */
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);

  if (p === '/api/img.php'){
    try { imgRoute(req, res); } catch(e){ res.writeHead(500); res.end('lỗi: ' + e.message); }
    return;
  }

  if (p === '/api/cron.php'){
    cron(req, res).catch(e => { res.writeHead(500); res.end('lỗi: ' + e.message); });
    return;
  }

  if (p === '/api/tg.php'){
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2e6) req.destroy(); });
    req.on('end', () => tgHook(req, res, body)
      .catch(e => { res.writeHead(500); res.end('lỗi: ' + e.message); }));
    return;
  }

  if (p === '/api/rival.php'){
    let body = '';
    req.on('data', c => { body += c; if (body.length > 4e6) req.destroy(); });
    req.on('end', () => { try { rivalRoute(req, res, body); } catch(e){
      res.writeHead(500, {'Content-Type':'application/json'});
      res.end(JSON.stringify({ok:false, error:e.message}));
    }});
    return;
  }

  if (p === '/api/chat.php'){
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2e6) req.destroy(); });
    req.on('end', () => { try { chatRoute(req, res, body); } catch(e){
      res.writeHead(500, {'Content-Type':'application/json'});
      res.end(JSON.stringify({ok:false, error:e.message}));
    }});
    return;
  }

  if (p === '/api/bot.php'){
    let body = '';
    req.on('data', c => { body += c; if (body.length > 4e6) req.destroy(); });
    req.on('end', () => { try { botRoute(req, res, body); } catch(e){
      res.writeHead(500, {'Content-Type':'application/json'});
      res.end(JSON.stringify({ok:false, error:e.message}));
    }});
    return;
  }

  if (p === '/api/ingest.php'){
    let body = '';
    req.on('data', c => { body += c; if (body.length > 25e6) req.destroy(); });
    req.on('end', () => { try { ingestRoute(req, res, body); } catch(e){
      res.writeHead(500, {'Content-Type':'application/json'});
      res.end(JSON.stringify({ok:false, error:e.message}));
    }});
    return;
  }

  if (p === '/api/index.php'){
    let body = '';
    req.on('data', c => { body += c; if (body.length > 12e6) req.destroy(); });
    req.on('end', () => { try { api(req, res, body); } catch(e){
      res.writeHead(500, {'Content-Type':'application/json'});
      res.end(JSON.stringify({ok:false, error:e.message}));
    }});
    return;
  }

  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err){ res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(data);
  });
}).listen(PORT, () => {
  console.log('Marketing Hub (' + (useSrc ? 'nguồn' : 'dist') + ') → http://localhost:' + PORT);
  console.log(KH_PASSWORD ? 'API: bật · đăng nhập bằng mật khẩu trong api/config.php'
                          : 'API: chưa có api/config.php → app chạy chế độ chỉ lưu trên máy');
});
