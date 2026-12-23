<?php
/* ============================================================
   lib.php — phần dùng chung giữa index.php (app gọi vào) và
   cron.php (máy chủ tự chạy theo lịch).

   Hai file đó vào bằng hai cửa khác nhau — một cái nhận JSON qua POST,
   một cái bị lịch cron gọi bằng GET — nhưng cùng mở một cơ sở dữ liệu
   và cùng gửi Telegram, nên phần chung nằm ở đây.
   ============================================================ */
declare(strict_types=1);

/* Báo lỗi rồi dừng. index.php có out() riêng để trả JSON; cron.php
   không có, thì trả chữ thường cho người đọc bằng mắt. */
function khFail(string $msg, int $code = 500): never {
  if (function_exists('out')) out(['ok' => false, 'error' => $msg], $code);
  http_response_code($code);
  header('Content-Type: text/plain; charset=utf-8');
  echo $msg;
  exit;
}

/* ---------------- cấu hình ----------------

   Tìm config.php ở hai nơi, theo thứ tự:

     1. api/config.php               — ngay cạnh mã nguồn, cách cũ
     2. <thư mục cha của public_html>/kolhub-data/config.php

   Chỗ thứ hai mới là chỗ nên để. Lý do: mọi cách cập nhật code đều đụng vào
   public_html — xoá sạch rồi upload lại, hay `git pull` — nên bất cứ thứ gì
   nằm trong đó đều có ngày bị cuốn đi. Mật khẩu và cơ sở dữ liệu là hai thứ
   KHÔNG được phép mất, nên chúng ra khỏi public_html hẳn.

   Hostinger: public_html nằm ở /home/uXXXXXXXX/public_html, nên chỗ thứ hai
   là /home/uXXXXXXXX/kolhub-data/ — cùng cấp với public_html, không ai tải
   về qua trình duyệt được vì nó không nằm trong vùng máy chủ web phục vụ. */
$KH_DATA_DIR = dirname(__DIR__, 2) . '/kolhub-data';
$KH_CONFIG = null;
foreach ([__DIR__ . '/config.php', $KH_DATA_DIR . '/config.php'] as $p)
  if (is_file($p)) { $KH_CONFIG = $p; break; }
if (!$KH_CONFIG)
  khFail('Chưa có config.php — hãy chép api/config.example.php thành config.php rồi dán mã mật khẩu vào. '
       . 'Để ngoài public_html thì đặt ở: ' . $KH_DATA_DIR . '/config.php', 503);
require $KH_CONFIG;

if (!defined('KH_PASSWORD') || KH_PASSWORD === '' || str_contains(KH_PASSWORD, 'DAN_MA_VAO_DAY'))
  khFail('Chưa đặt mật khẩu trong api/config.php. Chạy "node tools/hash-password.js" để tạo mã rồi dán vào.', 503);

/* Mật khẩu thứ hai, cho nhân viên. Không khai báo hoặc để trống nghĩa là
   không bật tài khoản nhân viên — app chạy y như cũ, chỉ mình bạn vào được. */
if (!defined('KH_PASSWORD_STAFF')) define('KH_PASSWORD_STAFF', '');

/* Múi giờ để biết "hôm nay" là ngày nào và "mấy giờ rồi" — hosting
   thường chạy giờ UTC, lệch 7 tiếng thì lời nhắc sáng sẽ tới lúc nửa đêm. */
if (!defined('KH_TZ')) define('KH_TZ', 'Asia/Ho_Chi_Minh');

/* ---- nơi để file dữ liệu ----
   Bốn nấc, dừng ở nấc đầu tiên đúng:

     1. KH_DB_FILE trong config.php  — bạn chỉ định thì nghe bạn
     2. api/data/kolhub.sqlite nếu FILE ĐÓ ĐANG CÓ  — bản cài cũ, không được
        đổi chỗ sau lưng: đổi là app mở một file rỗng và trông y như mất sạch
     3. <cha của public_html>/kolhub-data/kolhub.sqlite nếu THƯ MỤC đó đang
        có — bạn đã tạo nó nghĩa là bạn muốn để dữ liệu ở đấy
     4. api/data/kolhub.sqlite  — bản cài mới toanh, chưa có gì cả

   Nấc 2 đứng trước nấc 3 là cố ý. Nếu đảo lại, người đang chạy bản cũ vừa
   tạo thư mục kolhub-data để chuẩn bị chuyển sẽ mất dấu toàn bộ dữ liệu cũ
   ngay lần tải trang kế tiếp — mà không có một dòng lỗi nào. */
if (defined('KH_DB_FILE')) $DB_FILE = KH_DB_FILE;
elseif (is_file(__DIR__ . '/data/kolhub.sqlite')) $DB_FILE = __DIR__ . '/data/kolhub.sqlite';
elseif (is_dir($KH_DATA_DIR)) $DB_FILE = $KH_DATA_DIR . '/kolhub.sqlite';
else $DB_FILE = __DIR__ . '/data/kolhub.sqlite';

/* File dữ liệu có đang nằm trong vùng máy chủ web phục vụ không.
   Nằm trong thì hai chuyện xấu cùng rình: cập nhật code có thể xoá mất nó,
   và chỉ cần .htaccess hỏng một nhịp là ai cũng tải nguyên cơ sở dữ liệu về.
   Cài đặt trong app đọc cờ này để nói thẳng ra. */
$KH_DB_IN_WEB = str_starts_with(realpath(dirname($DB_FILE)) ?: dirname($DB_FILE),
                                realpath(dirname(__DIR__)) ?: dirname(__DIR__));

/* ---------------- kết nối ---------------- */
/* Số thứ tự máy chủ cấp cho MỖI LẦN GHI vào items — app kéo về theo số này
   (action pull, tham số `after`), không theo updated_at nữa. Kéo theo
   updated_at có ba lỗ:
     · updated_at là giờ của máy đã sửa, không phải giờ tới máy chủ. Sửa lúc
       mất sóng 10:00, có sóng lại đẩy lên 10:05, trong khi máy kia đã kéo tới
       mốc 10:03 — bản sửa nằm sau lưng mốc, máy kia không bao giờ thấy nó.
     · máy chủ PHP ghi giờ chỉ tới GIÂY (gmdate không có mili giây). Nhận số
       quảng cáo tự động ghi hàng trăm dòng trong một giây; hơn 500 dòng trùng
       một mốc là lượt kéo đứng nguyên một chỗ mãi mãi.
     · nhân viên không có quyền xem 500 dòng liền nhau thì lượt kéo trả về
       rỗng, máy gọi không có mốc mới để đi tiếp.
   Số thứ tự thì không trùng, chỉ tăng, và máy chủ biết dòng cuối mình đã đọc
   kể cả khi lọc bỏ nó. Cấp bằng trigger để mọi đường ghi — đồng bộ, nhận số
   tự động, nút Telegram — đều được đánh số mà không phải nhớ sửa từng chỗ.
   (Cùng cách với Life Hub.) */
function itemsSeq(PDO $pdo): void {
  $cols = array_column($pdo->query('PRAGMA table_info(items)')->fetchAll(), 'name');
  if (!in_array('seq', $cols, true)) {
    try {
      $pdo->exec('ALTER TABLE items ADD COLUMN seq INTEGER NOT NULL DEFAULT 0');
      $pdo->exec('UPDATE items SET seq = rowid');
    } catch (Throwable $e) { /* yêu cầu khác vừa thêm cột trước — không sao */ }
  }
  $pdo->exec('CREATE INDEX IF NOT EXISTS items_seq ON items(seq)');
  $pdo->exec('CREATE TRIGGER IF NOT EXISTS items_seq_ins AFTER INSERT ON items BEGIN
      UPDATE items SET seq = (SELECT IFNULL(MAX(seq), 0) + 1 FROM items) WHERE rowid = NEW.rowid; END');
  $pdo->exec('CREATE TRIGGER IF NOT EXISTS items_seq_upd AFTER UPDATE OF data, updated_at, deleted ON items BEGIN
      UPDATE items SET seq = (SELECT IFNULL(MAX(seq), 0) + 1 FROM items) WHERE rowid = NEW.rowid; END');
}

/* "database is locked" (22/12/2026). Ở chế độ WAL, đang đọc dở mà chuyển sang ghi, đúng
   lúc máy khác vừa ghi xen vào, thì SQLite từ chối TỨC THÌ, busy_timeout không cứu. Đo
   thử 8 máy cùng lưu: 102/320 lượt bị báo "Ghi dữ liệu lỗi". Hai cách chữa, đặt ở đây
   để mọi chỗ dùng db() đều được:
   - giao dịch xin quyền ghi ngay từ đầu (BEGIN IMMEDIATE), ai đang ghi thì xếp hàng chờ;
   - lấy một dòng xong là đóng câu đọc. Vì vậy KHÔNG đọc nhiều dòng bằng
     while (fetch()): dùng fetchAll(). */
class KhStmt extends PDOStatement {
  #[\ReturnTypeWillChange]
  public function fetch(...$a) { $r = parent::fetch(...$a); $this->closeCursor(); return $r; }
  #[\ReturnTypeWillChange]
  public function fetchColumn(...$a) { $r = parent::fetchColumn(...$a); $this->closeCursor(); return $r; }
}
class KhPdo extends PDO {
  private $dang = false;
  public $sau = [];            // việc để dành tới lúc nhả sổ, xem nhaSoRoi()
  #[\ReturnTypeWillChange]
  public function beginTransaction() { $this->exec('BEGIN IMMEDIATE'); $this->dang = true; return true; }
  #[\ReturnTypeWillChange]
  public function commit() { $this->exec('COMMIT'); $this->dang = false; return true; }
  #[\ReturnTypeWillChange]
  public function rollBack() {
    if ($this->dang) { $this->dang = false; try { $this->exec('ROLLBACK'); } catch (Throwable $e) { /* SQLite đã tự huỷ rồi */ } }
    return true;
  }
  #[\ReturnTypeWillChange]
  public function inTransaction() { return $this->dang; }
}
/* Giữ sổ trong lúc làm $viec (23/12/2026). Việc nào ĐỌC để quyết định rồi mới GHI (ai được
   phép, khách này trả lời chưa, danh sách đang có gì…) thì phải giữ sổ TRƯỚC câu đọc. Không
   giữ thì nơi khác ghi xen được vào giữa, không báo lỗi gì mà một bên mất trắng: hai người
   cùng bấm Gửi là khách nhận hai tin, chủ vừa thu hồi một máy thì bot báo về đúng lúc đó làm
   nó có quyền lại. Ai tới sau thì đợi, tối đa 8 giây.
   Trong này đừng băm mật khẩu hay gọi mạng (cả Hub phải đứng đợi), và đừng gọi out(): nó dừng
   chương trình trước khi sổ kịp lưu, mà app thì được báo là xong. */
function giuSo(callable $viec) {
  $p = db();
  if ($p->inTransaction()) return $viec();
  $p->beginTransaction();
  try { $r = $viec(); $p->commit(); }
  catch (Throwable $e) { $p->rollBack(); $p->sau = []; throw $e; }
  while ($p->sau) array_shift($p->sau)();
  return $r;
}
/* Việc phải chờ mạng (gửi Telegram): đang giữ sổ thì để dành, nhả sổ xong mới làm. */
function nhaSoRoi(callable $viec): void {
  if (db()->inTransaction()) db()->sau[] = $viec; else $viec();
}
/* Giờ đóng cho bản ghi máy chủ sắp đè lên: luôn MỚI HƠN giờ của bản đang có ($cu). App chỉ
   nhận bản có giờ mới hơn bản nó giữ, mà đồng hồ máy của ai đó có khi chạy nhanh hơn máy chủ:
   đóng giờ máy chủ vào thì ra một bản "cũ hơn", app lặng lẽ bỏ qua. Cộng số lẻ ngẫu nhiên chứ
   không cộng đúng 1: hai nơi cùng sửa từ một bản mà trùng giờ thì mỗi máy giữ một nội dung. */
function isoSau(string $cu): string {
  $nay = revIso();
  if ($cu < $nay) return $nay;
  $t = strtotime($cu);
  if ($t === false) return $nay;
  $ms = (int)substr($cu, 20, 3) + mt_rand(1, 999);
  return gmdate('Y-m-d\TH:i:s', $t + intdiv($ms, 1000)) . sprintf('.%03dZ', $ms % 1000);
}
/* Mã bản dựng đang nằm trên máy chủ, đọc ngay từ index.html cạnh api/ (build.js gắn ?v=…).
   Trả kèm mỗi lượt đồng bộ để tab mở sẵn từ hôm trước biết mình đang chạy bản cũ.
   Chạy từ thư mục nguồn thì không có ?v= → '' và trình duyệt bỏ qua. */
function khBan(): string {
  $h = (string)@file_get_contents(dirname(__DIR__) . '/index.html');
  return preg_match('~js/app\.js\?v=([0-9a-f]{6,40})~', $h, $m) ? $m[1] : '';
}
function db(): PDO {
  static $pdo = null;
  if ($pdo) return $pdo;
  global $DB_FILE;

  if (!in_array('sqlite', PDO::getAvailableDrivers(), true))
    khFail('Hosting này không bật pdo_sqlite. Xem phần "Nếu hosting không có SQLite" trong README.', 503);

  $dir = dirname($DB_FILE);
  if (!is_dir($dir)) @mkdir($dir, 0700, true);
  /* chặn tải file cơ sở dữ liệu qua trình duyệt, phòng khi nó nằm trong public_html */
  if (is_dir($dir) && !is_file($dir . '/.htaccess'))
    @file_put_contents($dir . '/.htaccess', "Require all denied\nOrder allow,deny\nDeny from all\n");

  try {
    $pdo = new KhPdo('sqlite:' . $DB_FILE, null, null, [
      PDO::ATTR_STATEMENT_CLASS => [KhStmt::class],
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
  } catch (Throwable $e) {
    khFail('Không mở được cơ sở dữ liệu. Kiểm tra quyền ghi của thư mục '
         . dirname($DB_FILE) . ' (cần 0700 và thuộc về tài khoản hosting của bạn).', 500);
  }
  $pdo->exec('PRAGMA busy_timeout = 8000');      // đặt trước lệnh dưới: chính lệnh dưới cũng có lúc phải chờ
  $pdo->exec('PRAGMA journal_mode = WAL');
  $pdo->exec('CREATE TABLE IF NOT EXISTS items (
      kind TEXT NOT NULL, item_id TEXT NOT NULL, data TEXT NOT NULL,
      updated_at TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (kind, item_id))');
  $pdo->exec('CREATE INDEX IF NOT EXISTS items_upd ON items(updated_at)');
  itemsSeq($pdo);
  $pdo->exec('CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, created_at TEXT, expires_at TEXT, label TEXT)');
  /* Cột vai trò thêm sau, nên bảng cũ chưa có. SQLite không có
     "ADD COLUMN IF NOT EXISTS" — cứ thử, đã có rồi thì bỏ qua lỗi.
     Phiên cũ không ghi vai trò sẽ được coi là chủ (xem roleOf()). */
  try { $pdo->exec("ALTER TABLE sessions ADD COLUMN role TEXT NOT NULL DEFAULT 'owner'"); }
  catch (Throwable $e) { /* đã có cột rồi */ }
  $pdo->exec('CREATE TABLE IF NOT EXISTS login_fails (ip TEXT, at INTEGER)');
  /* Phiên phải nhớ NGƯỜI, không chỉ vai trò: quyền đọc bây giờ đọc từ bảng
     users, nên gỡ quyền hay khoá một người phải có tác dụng ngay ở lượt gọi
     kế tiếp, không đợi họ đăng xuất. */
  try { $pdo->exec("ALTER TABLE sessions ADD COLUMN user_id TEXT NOT NULL DEFAULT ''"); }
  catch (Throwable $e) { /* đã có cột rồi */ }
  /* Tài khoản người dùng. KHÔNG nằm trong bảng items: items là thứ đồng bộ
     xuống trình duyệt, mà mã mật khẩu thì không bao giờ được đi xuống đó. */
  $pdo->exec('CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, norm TEXT NOT NULL UNIQUE,
      pass_hash TEXT NOT NULL, role TEXT NOT NULL, perms TEXT NOT NULL,
      disabled INTEGER NOT NULL DEFAULT 0, created_at TEXT, updated_at TEXT,
      last_seen TEXT)');
  seedUsers($pdo);
  /* kv: những thứ KHÔNG đồng bộ về máy — mã bot Telegram, khoá cron,
     danh sách việc cần nhắc. Mã bot mà đồng bộ xuống trình duyệt thì
     coi như dán nó lên mọi máy từng đăng nhập. */
  $pdo->exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  khTachAds($pdo);
  return $pdo;
}
/* 12/11/2026: Báo cáo Ads và Đánh từ khoá tách khỏi quyền Shopee Ads thành
   quyền riêng. Ai đang có Shopee Ads thì được thêm hai quyền mới — một lần
   duy nhất (cờ trong kv), để không ai mất trang đang dùng vào ngày đưa bản
   mới lên. Sau đó chủ gỡ từng quyền tuỳ ý; lần sau không chạy lại nữa. */
function khTachAds(PDO $pdo): void {
  if ($pdo->query("SELECT 1 FROM kv WHERE k = 'perm_tach_ads'")->fetch()) return;
  $pdo->beginTransaction();
  foreach ($pdo->query('SELECT id, perms FROM users')->fetchAll() as $u) {
    $p = json_decode((string)$u['perms'], true);
    if (!is_array($p) || !in_array('ads', $p, true)) continue;
    $p = array_values(array_unique(array_merge($p, ['adreport', 'keywords'])));
    $pdo->prepare('UPDATE users SET perms = ? WHERE id = ?')->execute([json_encode($p, JSON_UNESCAPED_UNICODE), $u['id']]);
  }
  $pdo->exec("INSERT OR REPLACE INTO kv (k, v) VALUES ('perm_tach_ads', '\"" . gmdate('c') . "\"')");
  $pdo->commit();
}

/* ============================================================
   NGƯỜI DÙNG & QUYỀN

   Mỗi người một tài khoản có tên. Quyền là danh sách trang họ được vào,
   và nó được chặn Ở ĐÂY — trong pull/push — chứ không phải chỉ ẩn mục
   trong thanh bên. Ẩn mục chỉ làm màn hình gọn; ai mở bảng điều khiển
   trình duyệt vẫn gọi thẳng vào api/ được, nên luật thật phải nằm ở máy
   chủ. Đây là toàn bộ lý do phần này tồn tại.
   ============================================================ */

/* Các trang tick được cho một tài khoản. 'today' luôn có nên không nằm đây;
   'settings' và 'review' chỉ chủ vào được nên cũng không tick được.
   'rival' (Theo dõi đối thủ) chỉ là quyền XEM; thêm/sửa/xoá từ khoá, xoá lần
   quét, đánh dấu shop của mình vẫn chỉ chủ (requireOwner ở api/index.php).
   Danh sách này phải khớp PERMS trong js/state.js. */
const KH_PERMS = ['dash','pipeline','kols','clips','postfb','posttt','ads',
                  'improve','newprod','compare','resources','cost','launch',
                  'adreport','keywords','rival','build','giasi',
                  'adtong','botgio','chat'];

/* Bộ dữ liệu nào cần quyền nào. Có MỘT trong số quyền liệt kê là đọc được.

   `products` và `brands` cố ý không có trong danh sách — luôn cho qua. Bài
   TikTok gắn sản phẩm, nên người chỉ được vào tab bài đăng vẫn phải kéo được
   tên sản phẩm về, nếu không cái thẻ sản phẩm trong danh sách của họ sẽ trống
   trơn. Hai bộ này không chứa tiền booking hay doanh thu. */
const KH_KIND_PERM = [
  'kols'      => ['kols','pipeline'],
  'statuses'  => ['kols','pipeline'],
  'templates' => ['kols','pipeline'],
  'bookings'  => ['pipeline','kols','clips'],
  'clips'     => ['clips','pipeline','kols'],
  'adperiods' => ['ads','adreport'],
  'actions'   => ['ads','adreport'],
  'adcamps'   => ['ads','adreport'],
  'addays'    => ['ads','adreport'],
  'adfixes'   => ['ads','adreport'],
  'orderstats'=> ['ads','adreport'],
  'keywords'  => ['ads','keywords'],
  'kwranks'   => ['ads','keywords'],
  /* shops mang cả bảng phí, nên bên Tính chi phí cũng phải đọc được */
  'shops'     => ['ads','cost','adreport','keywords'],
  'costs'     => ['cost'],
  'costlogs'  => ['cost'],
  'projects'  => ['cost'],
  'spweeks'   => ['improve','ads','adreport'],
  'impacts'   => ['improve'],
  'ideas'     => ['newprod'],
  /* Hàng mới về. Dấu "đã xong" (lmarks) mang ROAS hoà vốn nhưng không mang
     giá vốn — cố ý, để người chạy quảng cáo biết ngưỡng mà không biết vốn. */
  'launches'  => ['launch'],
  'lsteps'    => ['launch'],
  'lmarks'    => ['launch'],
  /* Bảng xây dựng sản phẩm (thêm 14/11/2026). Giá vốn của các phân loại dự
     kiến tách ra bộ riêng `bcosts` — người dựng hình, dựng giá không cần biết
     mua vào bao nhiêu, cùng lý do `costs` tách khỏi `products`. */
  'builds'    => ['build'],
  'btasks'    => ['build'],
  'bnotes'    => ['build'],
  'bimgs'     => ['build'],
  'bcosts'    => ['cost'],
  /* Bảng giá sỉ (thêm 17/11/2026): nhân viên bán sỉ (quyền giasi) ĐỌC được,
     không có giá vốn trong đó. Ghi thì phải có quyền cost — xem KH_KIND_GHI. */
  'giasi'     => ['cost','giasi'],
];

function khNorm(string $s): string {
  $s = trim(mb_strtolower($s, 'UTF-8'));
  return preg_replace('/\s+/u', ' ', $s) ?? $s;
}
/* Cùng khuôn với tools/hash-password.js, nên mã tạo ở đây và mã tạo ở máy
   bạn kiểm bằng đúng một hàm. */
function khMakeHash(string $pw): string {
  $iter = 210000;
  $salt = random_bytes(16);
  $h = hash_pbkdf2('sha256', $pw, $salt, $iter, 32, true);
  return 'pbkdf2_sha256$' . $iter . '$' . base64_encode($salt) . '$' . base64_encode($h);
}

function khPerms(array $u): array {
  if (($u['role'] ?? '') === 'owner') return KH_PERMS;
  $p = json_decode((string)($u['perms'] ?? '[]'), true);
  return is_array($p) ? array_values(array_intersect($p, KH_PERMS)) : [];
}
function khMay(array $u, string $perm): bool {
  return ($u['role'] ?? '') === 'owner' || in_array($perm, khPerms($u), true);
}

/* Người này có được đọc/ghi một dòng dữ liệu không.

   `posts` xét theo LUỒNG nằm trong dữ liệu: bài Facebook cần quyền postfb,
   bài TikTok cần posttt. Đây chính là chỗ hai bạn nhân viên không nhìn thấy
   phần của nhau — một dòng của luồng kia không bao giờ rời khỏi máy chủ. */
/* Bộ dữ liệu mà quyền GHI hẹp hơn quyền đọc. Không khai = ghi theo KH_KIND_PERM. */
const KH_KIND_GHI = ['giasi' => ['cost']];
function khMayRow(array $u, string $kind, $data, bool $ghi = false): bool {
  if (($u['role'] ?? '') === 'owner') return true;
  if ($ghi && isset(KH_KIND_GHI[$kind])) {
    foreach (KH_KIND_GHI[$kind] as $p) if (khMay($u, $p)) return true;
    return false;
  }
  if ($kind === 'posts') {
    $flow = is_array($data) ? (string)($data['flow'] ?? 'fb') : 'fb';
    return khMay($u, $flow === 'tt' ? 'posttt' : 'postfb');
  }
  $need = KH_KIND_PERM[$kind] ?? null;
  if ($need === null) return true;                 // products, brands, và bộ mới chưa khai
  foreach ($need as $p) if (khMay($u, $p)) return true;
  return false;
}

/* Lần cuối vào Hub. Phiên sống 60 ngày nên chỉ ghi lúc đăng nhập thì ai cũng như
   cả tháng chưa vào — ghi ở mỗi lượt đồng bộ, thưa nhất 5 phút một lần. */
function khSeen(?array $u): void {
  $id = (string)($u['id'] ?? '');
  if ($id === '' || time() - (strtotime((string)($u['last_seen'] ?? '')) ?: 0) < 300) return;
  try { db()->prepare('UPDATE users SET last_seen = ? WHERE id = ?')->execute([gmdate('c'), $id]); } catch (Throwable $e) {}
}
function khOwnerCount(): int {
  return (int)db()->query("SELECT COUNT(*) c FROM users WHERE role = 'owner' AND disabled = 0")
                  ->fetch()['c'];
}
function khUserById(string $id): ?array {
  if ($id === '') return null;
  $st = db()->prepare('SELECT * FROM users WHERE id = ?');
  $st->execute([$id]);
  return $st->fetch() ?: null;
}
function khUserByName(string $name): ?array {
  $st = db()->prepare('SELECT * FROM users WHERE norm = ?');
  $st->execute([khNorm($name)]);
  return $st->fetch() ?: null;
}

/* Lần đầu chạy sau khi cập nhật: dựng tài khoản từ những gì config.php đang
   có, để không ai bị khoá ngoài vào đúng ngày đưa bản mới lên.

   - KH_PASSWORD       → tài khoản "Chủ", quyền đầy đủ.
   - KH_PASSWORD_STAFF → tài khoản "Nhân viên chung", đủ quyền như trước.
     Đây chỉ là cầu nối: tạo tài khoản riêng cho từng người xong thì xoá nó
     đi và bỏ dòng KH_PASSWORD_STAFF trong config.php, vì mật khẩu dùng
     chung thì không bao giờ biết được ai đã nhập cái gì. */
function seedUsers(PDO $pdo): void {
  $n = (int)$pdo->query('SELECT COUNT(*) c FROM users')->fetch()['c'];
  if ($n > 0) return;
  $now = gmdate('c');
  $add = function(string $name, string $hash, string $role) use ($pdo, $now) {
    $pdo->prepare('INSERT OR IGNORE INTO users
        (id, name, norm, pass_hash, role, perms, disabled, created_at, updated_at)
        VALUES (?,?,?,?,?,?,0,?,?)')
        ->execute([bin2hex(random_bytes(8)), $name, khNorm($name), $hash, $role,
                   json_encode(KH_PERMS), $now, $now]);
  };
  $add('Chủ', KH_PASSWORD, 'owner');
  if (KH_PASSWORD_STAFF !== '') $add('Nhân viên chung', KH_PASSWORD_STAFF, 'staff');
}

/* ---------------- kho khoá–giá trị ---------------- */
function kvGet(string $k, $def = null) {
  $st = db()->prepare('SELECT v FROM kv WHERE k = ?');
  $st->execute([$k]);
  $r = $st->fetch();
  if (!$r) return $def;
  $d = json_decode($r['v'], true);
  return $d === null ? $def : $d;
}
function kvSet(string $k, $v): void {
  db()->prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')
      ->execute([$k, json_encode($v, JSON_UNESCAPED_UNICODE)]);
}

/* Khoá bí mật máy chủ tự sinh một lần rồi dùng mãi (khoá cron, chuỗi webhook) */
function kvBiMat(string $k, int $byte): string {
  $v = (string)(kvGet($k, '') ?: '');
  if ($v !== '') return $v;
  return giuSo(function () use ($k, $byte) {
    $v = (string)(kvGet($k, '') ?: '');
    if ($v === '') { $v = bin2hex(random_bytes($byte)); kvSet($k, $v); }
    return $v;
  });
}

function isHttps(): bool {
  return (($_SERVER['HTTPS'] ?? '') !== '' && ($_SERVER['HTTPS'] ?? '') !== 'off')
      || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'
      || (int)($_SERVER['SERVER_PORT'] ?? 0) === 443;
}
/* Địa chỉ thư mục api/ nhìn từ ngoài internet — để dựng lệnh cron và
   địa chỉ webhook cho đúng tên miền thật, không bắt người dùng tự gõ. */
function apiBase(): string {
  return (isHttps() ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? 'ten-mien-cua-ban')
       . rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php'), '/');
}

/* ---------------- Telegram ---------------- */

/* Ba luồng riêng. Nhắc booking lúc 8 giờ sáng thì hợp lý, nhưng số quảng cáo
   sáng sớm chưa nói lên gì — nên mỗi luồng có giờ riêng, và có thể chỉ về một
   nhánh (topic) riêng trong cùng một group. */
/* Thêm một luồng ở đây là xong: cron, tg_save, hộp thoại Cài đặt đều đọc
   từ ba mảng này chứ không viết cứng tên luồng ở đâu cả. Luồng mới chưa có
   trong cấu hình đã lưu thì tgConfig() vá bằng giá trị mặc định. */
const TG_FEEDS = ['booking', 'clip', 'ads', 'prod', 'post'];
const TG_FEED_LABEL = ['booking' => 'Booking', 'clip' => 'Clip', 'ads' => 'Shopee Ads',
                       'prod' => 'Sản phẩm', 'post' => 'Bài đăng'];
const TG_FEED_HOUR  = ['booking' => 8, 'clip' => 9, 'ads' => 17, 'prod' => 10, 'post' => 16];

function tgConfig(): array {
  $c = array_merge(['token' => '', 'chat' => '', 'enabled' => false, 'feeds' => []],
                   kvGet('tg', []) ?: []);
  $feeds = is_array($c['feeds']) ? $c['feeds'] : [];
  foreach (TG_FEEDS as $f) {
    $g = is_array($feeds[$f] ?? null) ? $feeds[$f] : [];
    $feeds[$f] = [
      'on'    => array_key_exists('on', $g) ? (bool)$g['on'] : true,
      /* để trống thì dùng chat chung — người chỉ có một group không phải điền ba lần */
      'chat'  => trim((string)($g['chat'] ?? '')),
      'topic' => trim((string)($g['topic'] ?? '')),
      'hour'  => max(0, min(23, (int)($g['hour'] ?? TG_FEED_HOUR[$f]))),
      /* Báo trước mấy ngày. 0 = chỉ nhắc khi đã tới hạn (như cũ). Đặt 2 cho
         luồng clip thì còn kịp nhắn KOC trước khi trễ. */
      'lead'  => max(0, min(30, (int)($g['lead'] ?? 0))),
    ];
  }
  $c['feeds'] = $feeds;
  return $c;
}
/* Nơi nhận của một luồng: chat riêng nếu có đặt, không thì chat chung. */
function tgTarget(array $c, string $feed): array {
  $g = $c['feeds'][$feed] ?? [];
  return [($g['chat'] ?? '') !== '' ? (string)$g['chat'] : (string)$c['chat'], (string)($g['topic'] ?? '')];
}

/* Gọi một phương thức bất kỳ của Telegram. Trả [thành công?, dữ liệu-hoặc-lời-giải-thích]. */
function tgApi(string $token, string $method, array $params): array {
  $url  = "https://api.telegram.org/bot$token/$method";
  /* mảng lồng (bàn phím) phải đóng thành JSON trước khi nhét vào form */
  foreach ($params as $k => $v) if (is_array($v)) $params[$k] = json_encode($v, JSON_UNESCAPED_UNICODE);
  $body = http_build_query($params);
  $raw = false;
  $err = '';

  if (function_exists('curl_init')) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
      CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body,
      CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
    ]);
    $raw = curl_exec($ch);
    if ($raw === false) $err = curl_error($ch);
    /* không gọi curl_close(): từ PHP 8.0 nó không còn tác dụng, 8.5 thì báo lỗi thời */
  } else {
    $raw = @file_get_contents($url, false, stream_context_create(['http' => [
      'method' => 'POST', 'timeout' => 15, 'ignore_errors' => true,
      'header' => "Content-Type: application/x-www-form-urlencoded\r\n", 'content' => $body
    ]]));
  }
  if ($raw === false)
    return [false, 'Máy chủ không gọi ra được api.telegram.org (' . ($err ?: 'mạng bị chặn') . ')'];

  $d = json_decode((string)$raw, true);
  if (!is_array($d) || empty($d['ok']))
    return [false, 'Telegram từ chối: ' . ($d['description'] ?? substr((string)$raw, 0, 200))];
  return [true, $d['result'] ?? true];
}
/* Gửi một tin. $topic = nhánh trong group (để trống thì gửi thẳng vào group). */
function tgSend(string $token, string $chat, string $text, string $topic = '', ?array $keyboard = null): array {
  $p = ['chat_id' => $chat, 'text' => $text,
        'parse_mode' => 'HTML', 'disable_web_page_preview' => 'true'];
  if ($topic !== '')   $p['message_thread_id'] = $topic;
  if ($keyboard)       $p['reply_markup'] = ['inline_keyboard' => $keyboard];
  [$ok, $r] = tgApi($token, 'sendMessage', $p);
  return [$ok, $ok ? 'ok' : (string)$r];
}

/* ---------------- soạn tin ---------------- */
function tgEsc($s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

/* Một việc = một tin nhắn, vì bàn phím bấm được phải gắn vào từng tin riêng. */
function tgTaskText(array $t, string $todayYmd): string {
  $late  = (int)floor((strtotime($todayYmd) - strtotime((string)($t['due'] ?? $todayYmd))) / 86400);
  $when  = $late > 0 ? '<b>trễ ' . $late . ' ngày</b>'
         : ($late === 0 ? '<b>hạn hôm nay</b>' : 'còn ' . (-$late) . ' ngày nữa');
  $lines = [($t['icon'] ?? '•') . ' <b>' . tgEsc($t['title'] ?? '') . '</b>'];
  if (!empty($t['sub'])) $lines[] = tgEsc($t['sub']);
  $lines[] = $when . ' · ' . date('d/m/Y', (int)strtotime((string)($t['due'] ?? $todayYmd)));
  return implode("\n", $lines);
}
/* Bàn phím dưới mỗi việc. Nhãn nút "xong" do app quyết định, vì mỗi loại việc
   "xong" một kiểu — đã liên hệ / đã lên clip / bỏ qua lần này. */
function tgTaskKeys(array $t): array {
  $id   = (string)($t['id'] ?? '');
  $rows = [];
  if (!empty($t['doneSet']))
    $rows[] = [['text' => (string)($t['doneLabel'] ?? '✅ Xong'), 'callback_data' => "1|done|$id"]];
  /* hoãn nhắc trong ngày — dữ liệu không đổi, chỉ im tiếng một lúc */
  $rows[] = [['text' => '⏰ 4 giờ',  'callback_data' => "1|s4|$id"],
             ['text' => '⏰ 12 giờ', 'callback_data' => "1|s12|$id"]];
  /* dời hạn thật — sửa hẳn ngày trong dữ liệu, app mở lên là thấy */
  if (!empty($t['dueField']))
    $rows[] = [['text' => '📅 +1 ngày', 'callback_data' => "1|d1|$id"],
               ['text' => '📅 +3 ngày', 'callback_data' => "1|d3|$id"]];
  return $rows;
}
/* Tin mở đầu mỗi luồng, để trong group biết đợt nhắc này của mảng nào */
function tgFeedHead(string $feed, int $n, string $todayYmd): string {
  $label = TG_FEED_LABEL[$feed] ?? $feed;
  return '<b>Marketing Hub · ' . tgEsc($label) . '</b> — ' . date('d/m/Y', (int)strtotime($todayYmd))
       . "\n" . $n . ' việc tới hạn.';
}

/* ---------------- bot nhận số liệu qua tin nhắn ----------------
   Đây là chỗ DUY NHẤT máy chủ phải tự hiểu chữ người gõ, vì lúc bạn nhắn thì
   không có app nào đang mở để soạn hộ. Giữ nó gọn trong việc đọc số và so
   tên — mọi phép tính (CTR, CVR, ROAS) vẫn để app làm, ở đây chỉ lưu 5 con
   số gốc, đúng quy ước "chỉ nhập số gốc" của cả app. */

/* "2tr9" → 2900000 · "630k" → 630000 · "29.400.000" → 29400000
   Cùng quy ước với parseMoney() trong js/state.js. */
function tgNumber(string $s): ?int {
  $s = mb_strtolower(trim($s), 'UTF-8');
  $s = str_replace(['₫', 'đ', 'vnd', 'vnđ', ' '], '', $s);
  if ($s === '') return null;
  if (preg_match('/^(\d+(?:[.,]\d+)?)(k|nghin|nghìn|tr|trieu|triệu|m|ty|tỷ|b)(\d*)$/u', $s, $m)) {
    $u = $m[2];
    $mult = in_array($u, ['k', 'nghin', 'nghìn'], true) ? 1000
          : (in_array($u, ['ty', 'tỷ', 'b'], true) ? 1000000000 : 1000000);
    $base = (float)str_replace(',', '.', $m[1]);
    /* "1tr2" = 1,2 triệu — phần sau đơn vị là phần thập phân */
    $frac = $m[3] !== '' ? (float)('0.' . $m[3]) : 0.0;
    return (int)round(($base + $frac) * $mult);
  }
  if (!preg_match('/^\d[\d.,]*$/', $s)) return null;
  return (int)round((float)str_replace([',', '.'], '', $s));
}

/* Bỏ dấu để so tên: "Kem chống nắng" ↔ "kem chong nang".
   Cùng cách chuẩn hoá với norm() trong js/state.js. */
function tgNorm(string $s): string {
  $s = mb_strtolower(trim($s), 'UTF-8');
  $from = ['à','á','ạ','ả','ã','â','ầ','ấ','ậ','ẩ','ẫ','ă','ằ','ắ','ặ','ẳ','ẵ',
           'è','é','ẹ','ẻ','ẽ','ê','ề','ế','ệ','ể','ễ',
           'ì','í','ị','ỉ','ĩ','ò','ó','ọ','ỏ','õ','ô','ồ','ố','ộ','ổ','ỗ',
           'ơ','ờ','ớ','ợ','ở','ỡ','ù','ú','ụ','ủ','ũ','ư','ừ','ứ','ự','ử','ữ',
           'ỳ','ý','ỵ','ỷ','ỹ','đ'];
  $to   = ['a','a','a','a','a','a','a','a','a','a','a','a','a','a','a','a','a',
           'e','e','e','e','e','e','e','e','e','e','e',
           'i','i','i','i','i','o','o','o','o','o','o','o','o','o','o','o',
           'o','o','o','o','o','o','u','u','u','u','u','u','u','u','u','u','u',
           'y','y','y','y','y','d'];
  $s = str_replace($from, $to, $s);
  return trim(preg_replace('/\s+/', ' ', $s) ?? '');
}

/* Khớp chữ người gõ với một sản phẩm trong danh bạ app đã đẩy lên.
   Trả [id, tên] · [null, lời giải thích] nếu không chắc. */
function tgFindProduct(string $q): array {
  $q = tgNorm($q);
  if ($q === '') return [null, 'Chưa ghi tên sản phẩm.'];
  $dir = kvGet('products', []) ?: [];
  if (!$dir) return [null, 'Máy chủ chưa có danh bạ sản phẩm — mở app một lần cho nó đồng bộ lên.'];

  $hits = [];
  foreach ($dir as $p) {
    foreach ((array)($p['keys'] ?? []) as $k) {
      if ($k !== '' && (str_contains($k, $q) || str_contains($q, $k))) { $hits[] = $p; break; }
    }
  }
  /* Khớp nhiều sản phẩm thì đừng đoán — đoán sai là ghi số vào sai sản phẩm,
     mà sai kiểu đó rất khó phát hiện về sau. */
  if (count($hits) > 1) {
    $names = array_map(fn($p) => (string)($p['name'] ?? '?'), array_slice($hits, 0, 5));
    return [null, 'Khớp nhiều sản phẩm: ' . implode(' · ', $names) . '. Gõ rõ hơn giúp mình.'];
  }
  if (!$hits) return [null, 'Không có sản phẩm nào tên như vậy.'];
  return [(string)$hits[0]['id'], (string)($hits[0]['name'] ?? '')];
}

/* Tạo bản ghi mới trong bảng items. Dùng khi bot ghi một kỳ số liệu. */
function itemNew(string $kind, array $data): string {
  $id = base_convert((string)time(), 10, 36) . bin2hex(random_bytes(3));
  $at = revIso();
  $data['id'] = $id;
  $data['updatedAt'] = $at;
  $data['deleted'] = false;
  /* 'telegram' để về sau phân biệt được số nào bot ghi, số nào nhập tay */
  $data['by'] = 'telegram';
  db()->prepare('INSERT INTO items (kind, item_id, data, updated_at, deleted) VALUES (?,?,?,?,0)')
      ->execute([$kind, $id, json_encode($data, JSON_UNESCAPED_UNICODE), $at]);
  return $id;
}

/* ---------------- vá một dòng dữ liệu ----------------
   Máy chủ cố tình KHÔNG hiểu nghiệp vụ. Nó chỉ ghi vào đúng những ô mà
   danh sách việc (do app soạn) đã chỉ tên sẵn. Đổi luật nghiệp vụ thì sửa
   reminderTasks() trong js/state.js, chỗ này không phải đụng tới. */
function pathSet(array &$o, string $path, $v): void {
  $ks = explode('.', $path);
  $cur = &$o;
  foreach (array_slice($ks, 0, -1) as $k) {
    if (!isset($cur[$k]) || !is_array($cur[$k])) $cur[$k] = [];
    $cur = &$cur[$k];
  }
  $cur[$ks[count($ks) - 1]] = $v;
}
function itemGet(string $kind, string $id): ?array {
  $st = db()->prepare('SELECT data FROM items WHERE kind = ? AND item_id = ? AND deleted = 0');
  $st->execute([$kind, $id]);
  $r = $st->fetch();
  if (!$r) return null;
  $d = json_decode($r['data'], true);
  return is_array($d) ? $d : null;
}
/* Giờ của bản đang có, '' nếu chưa có — để isoSau() đóng giờ đi sau nó */
function itemLuc(string $kind, string $id): string {
  $st = db()->prepare('SELECT updated_at FROM items WHERE kind = ? AND item_id = ?');
  $st->execute([$kind, $id]);
  return (string)($st->fetchColumn() ?: '');
}
/* Ghi lại kèm mốc thời gian mới. Mốc mới hơn nên lần đồng bộ sau app sẽ
   kéo bản này về và ghi đè bản cũ trên máy — đúng luật "ai mới hơn thì thắng".
   Ghi đè CẢ bản ghi, nên bản cầm trong tay phải đúng là bản đang có: itemGet() và
   itemPut() luôn đi chung một giuSo(). Quên thì báo ngay ở đây, chứ để lọt là mất
   chữ người khác vừa sửa mà không ai biết. */
function itemPut(string $kind, string $id, array $data): string {
  if (!db()->inTransaction()) throw new LogicException('itemPut() phải nằm trong giuSo()');
  $at = isoSau(itemLuc($kind, $id));
  $data['id'] = $id;
  $data['updatedAt'] = $at;
  db()->prepare('UPDATE items SET data = ?, updated_at = ? WHERE kind = ? AND item_id = ?')
      ->execute([json_encode($data, JSON_UNESCAPED_UNICODE), $at, $kind, $id]);
  return $at;
}
/* Áp một nhóm ô vào bản ghi. '$today' là chỗ duy nhất máy chủ được tự điền,
   vì app không biết trước bạn sẽ bấm nút vào ngày nào. */
function itemApply(array $ref, array $set, string $todayYmd): array {
  return giuSo(function () use ($ref, $set, $todayYmd) {
    $kind = (string)($ref['kind'] ?? '');
    $id   = (string)($ref['id'] ?? '');
    if ($kind === '' || $id === '') return [false, 'Việc này không gắn với bản ghi nào.'];
    $d = itemGet($kind, $id);
    if ($d === null) return [false, 'Bản ghi đã bị xoá trên máy chủ.'];
    foreach ($set as $path => $v) pathSet($d, (string)$path, $v === '$today' ? $todayYmd : $v);
    itemPut($kind, $id, $d);
    return [true, 'ok'];
  });
}

/* Sửa MỘT việc trong danh sách nhắc: $sua nhận việc đó, trả bản mới (null = rút khỏi danh
   sách). Đọc lại danh sách ngay lúc đã giữ sổ: app có thể vừa đẩy danh sách mới lên, hoặc
   một nút khác vừa rút một việc khác. */
function nhacSua(string $id, callable $sua): void {
  giuSo(function () use ($id, $sua) {
    $ds = [];
    foreach (kvGet('reminders', []) ?: [] as $t) {
      if ((string)($t['id'] ?? '') === $id) $t = $sua($t);
      if ($t !== null) $ds[] = $t;
    }
    kvSet('reminders', $ds);
  });
}

/* ============================================================
   NHẬN SỐ LIỆU QUẢNG CÁO TỰ ĐỘNG (xem api/ingest.php)

   Thiết bị gửi số = một token do script tự sinh. Lưu trong kv dạng
   {id: {hash, label, ok, firstAt, lastAt, last}} — chỉ giữ mã băm, nên đọc
   được bảng kv cũng không gửi số giả mạo được.
   ============================================================ */
const ING_MAX_PENDING = 5;
/* Dòng ngày giữ bao lâu — cùng mặc định với adRules.dayKeep phía app */
const ING_DAY_KEEP = 45;
const ING_TG_HO = 3;            // số đứng quá chừng này ngày thì không ghi "đổi mục tiêu"

function ingestDevs(): array {
  $d = kvGet('ingest_devs', []);
  return is_array($d) ? $d : [];
}
/* Trả [trạng thái, id]: 'ok' · 'pending' · 'off'. Token lạ thì ghi vào
   danh sách chờ — chặn ở 5 cái chờ một lúc, để ai gõ bừa vào cổng này
   cũng không làm phình bảng. */
function ingestDevice(string $tok, string $label): array {
  $h = hash('sha256', $tok);
  $tim = function (array $devs) use ($h): ?array {
    foreach ($devs as $id => $d) {
      if (($d['hash'] ?? '') !== $h) continue;
      if (!empty($d['ok'])) return ['ok', (string)$id];
      return [!empty($d['off']) ? 'off' : 'pending', (string)$id];
    }
    return null;
  };
  /* Máy quen thì chỉ đọc. Máy lạ mới phải ghi vào danh sách, nên giữ sổ rồi tìm lại */
  return $tim(ingestDevs()) ?? giuSo(function () use ($tim, $h, $label) {
    $devs = ingestDevs();
    if ($co = $tim($devs)) return $co;
    $cho = array_filter($devs, fn($d) => empty($d['ok']) && empty($d['off']));
    if (count($cho) >= ING_MAX_PENDING) {
      uasort($cho, fn($a, $b) => strcmp((string)$a['firstAt'], (string)$b['firstAt']));
      unset($devs[array_key_first($cho)]);
    }
    $id = 'dv' . bin2hex(random_bytes(4));
    $devs[$id] = ['hash' => $h, 'label' => mb_substr(trim($label) ?: 'Không tên', 0, 80),
                  'ok' => false, 'off' => false, 'firstAt' => gmdate('c'), 'lastAt' => gmdate('c'),
                  'ip' => (string)($_SERVER['REMOTE_ADDR'] ?? ''), 'last' => null];
    kvSet('ingest_devs', $devs);
    return ['pending', $id];
  });
}
function ingestTouch(string $id, array $r): void {
  giuSo(function () use ($id, $r) {
    $devs = ingestDevs();
    if (!isset($devs[$id])) return;
    $devs[$id]['lastAt'] = gmdate('c');
    $devs[$id]['last'] = ['rows' => $r['rows'], 'shops' => $r['shops'],
                          'dates' => $r['dates'], 'adcamps' => $r['adcamps'], 'addays' => $r['addays']];
    /* "Đã gửi lịch sử" tính RIÊNG từng thiết bị: một máy khác nạp file cũ
       không được làm tác vụ tưởng Hub đã có đủ lịch sử của nó. */
    if (($r['span'] ?? 0) >= 28) $devs[$id]['full'] = gmdate('c');
    kvSet('ingest_devs', $devs);
  });
}
function ingestNeedFull(string $id): bool {
  return empty(ingestDevs()[$id]['full']);
}

/* Đọc CSV có tiêu đề thành mảng dòng [tên cột => giá trị]. Tên sản phẩm có
   dấu phẩy, dấu ngoặc kép — nên phải dùng fgetcsv, không tách tay. */
function ingCsv(string $text): array {
  if (trim($text) === '') return [];
  $f = fopen('php://memory', 'r+');
  fwrite($f, $text); rewind($f);
  $head = fgetcsv($f, 0, ',', '"', '');
  if (!$head) return [];
  $head = array_map(fn($h) => trim((string)$h, " \t\r\n\xEF\xBB\xBF"), $head);
  $out = [];
  while (($row = fgetcsv($f, 0, ',', '"', '')) !== false) {
    if (count($row) === 1 && trim((string)$row[0]) === '') continue;
    $out[] = array_combine($head, array_pad(array_slice($row, 0, count($head)), count($head), ''));
  }
  fclose($f);
  return $out;
}
/* "26130827297.0" (pandas ghi số thành số thực) → "26130827297" */
function ingId($v): string {
  $s = trim((string)$v);
  if ($s === '' || strtolower($s) === 'nan') return '';
  if (preg_match('/^(\d+)(\.0+)?$/', $s, $m)) return $m[1];
  return $s;
}
/* Nhãn trạng thái và cách đấu thầu viết GIỐNG HỆT file CSV Shopee xuất ra,
   vì app đọc chữ này (adcampRunning tìm "đã dừng") và vì cùng một chiến dịch
   đã nạp tay tháng trước phải trông y như vậy. */
function ingStatus(string $st): string {
  $s = strtolower(trim($st));
  if (in_array($s, ['ongoing', 'running', 'active', 'scheduled', 'normal'], true)) return 'Đang diễn ra';
  if ($s === 'paused') return 'Tạm dừng';
  return 'Đã dừng';
}
function ingBid(array $m): string {
  $t = strtolower((string)($m['type'] ?? ''));
  if ((float)($m['roas_target'] ?? 0) > 0) return 'Tối đa Doanh thu Tùy chỉnh ROAS';
  if (str_contains($t, 'shop') || str_contains($t, 'gmv') || str_contains($t, 'auto')) return 'GMV Max Auto Bidding (Shop)';
  return (string)($m['type'] ?? '');
}
/* Khoá nhận diện một chiến dịch trong một gian hàng: mã sản phẩm (nếu có)
   CỘNG tên — đúng như adcampKey() bên app. Phải có cả tên: Shopee cho chạy
   nhiều quảng cáo trên cùng một sản phẩm và đặt tên "… [2]", "… [3]", chỉ
   theo mã thì hai con dồn vào một. Cùng khoá thì tháng đã nạp tay từ file
   CSV được GHI ĐÈ đúng bản ghi cũ, không đẻ thêm một bản thứ hai. */
function ingKey(string $sku, string $name): string {
  return ($sku !== '' ? 's:' . $sku . '|' : '') . 'n:' . mb_strtolower(trim($name), 'UTF-8');
}
function ingItemSave(string $kind, string $id, array $data, bool $co): void {
  $at = isoSau($co ? itemLuc($kind, $id) : '');
  $data['id'] = $id; $data['updatedAt'] = $at; $data['deleted'] = false; $data['by'] = 'auto';
  $j = json_encode($data, JSON_UNESCAPED_UNICODE);
  if ($co) db()->prepare('UPDATE items SET data = ?, updated_at = ?, deleted = 0 WHERE kind = ? AND item_id = ?')
               ->execute([$j, $at, $kind, $id]);
  else     db()->prepare('INSERT INTO items (kind, item_id, data, updated_at, deleted) VALUES (?,?,?,?,0)')
               ->execute([$kind, $id, $j, $at]);
}
function ingItems(string $kind): array {
  $st = db()->prepare('SELECT item_id, data FROM items WHERE kind = ? AND deleted = 0');
  $st->execute([$kind]);
  $out = [];
  foreach ($st->fetchAll() as $r) {
    $d = json_decode((string)$r['data'], true);
    if (is_array($d)) { $d['id'] = (string)$r['item_id']; $out[] = $d; }
  }
  return $out;
}

/* Mã gian hàng theo tên, chưa có thì tạo. Tìm và tạo trong một lần giữ sổ: tác vụ sáng và
   bot cùng gửi số của một gian hàng mới thì vẫn chỉ ra một gian hàng. */
function ingShopId(string $ten, string $ghiChu): string {
  return giuSo(function () use ($ten, $ghiChu) {
    $k = mb_strtolower(trim($ten), 'UTF-8');
    foreach (ingItems('shops') as $s)
      if (mb_strtolower(trim((string)($s['name'] ?? '')), 'UTF-8') === $k) return (string)$s['id'];
    $id = 'sh' . base_convert((string)time(), 10, 36) . bin2hex(random_bytes(3));
    ingItemSave('shops', $id, ['name' => trim($ten), 'code' => '', 'note' => $ghiChu, 'archived' => false], false);
    return $id;
  });
}

/* Kho thô của số liệu quảng cáo. Tạo nếu chưa có, và thêm các cột ra đời sau
   (conv, atc, budget, start — mục Radar cần) cho kho đã tạo từ bản trước. */
function adTables(PDO $pdo): void {
  $pdo->exec('CREATE TABLE IF NOT EXISTS ad_raw (shop TEXT NOT NULL, cid TEXT NOT NULL, date TEXT NOT NULL,
      cost INTEGER, gmv INTEGER, orders INTEGER, sold INTEGER, impr INTEGER, clicks INTEGER,
      PRIMARY KEY (shop, cid, date))');
  $pdo->exec('CREATE TABLE IF NOT EXISTS ad_meta (shop TEXT NOT NULL, cid TEXT NOT NULL, title TEXT,
      type TEXT, state TEXT, roas REAL, item TEXT, PRIMARY KEY (shop, cid))');
  /* ad_tg_log: mỗi lần ROAS mục tiêu của một chiến dịch đổi (thấy lúc nhận
     số buổi sáng). ad_meta chỉ giữ số HIỆN TẠI nên không có bảng này thì
     không biết mục tiêu vừa đổi hôm nào — mà gợi ý nâng mục tiêu phải chờ đủ
     3 ngày chạy theo mức mới rồi mới xét lại (xem adTgUp). date = ngày nhận. */
  $pdo->exec('CREATE TABLE IF NOT EXISTS ad_tg_log (shop TEXT NOT NULL, cid TEXT NOT NULL, date TEXT NOT NULL,
      old REAL, new REAL, PRIMARY KEY (shop, cid, date))');
  $them = ['ad_raw' => ['conv' => 'INTEGER', 'atc' => 'INTEGER'],
           'ad_meta' => ['budget' => 'INTEGER', 'start' => 'INTEGER']];
  foreach ($them as $bang => $cot) {
    $co = array_column($pdo->query("PRAGMA table_info($bang)")->fetchAll(), 'name');
    foreach ($cot as $ten => $kieu)
      if (!in_array($ten, $co, true)) $pdo->exec("ALTER TABLE $bang ADD COLUMN $ten $kieu");
  }
}

/* Nhận hai file của tác vụ, ghi vào kho thô, rồi dựng lại:
     adcamps — tổng THÁNG, chỉ cho tháng đã kết thúc và có trọn số liệu từ
               ngày 1 tới ngày cuối. Tháng đang chạy mà ghi vào thì báo cáo
               tháng đem nửa tháng so với cả tháng trước, cờ "tụt" kêu ầm ĩ.
     addays  — từng ngày trong 45 ngày gần nhất, chỉ dòng có tiêu tiền (như
               lúc nạp file ngày bằng tay). */
function adIngest(string $histCsv, string $campCsv): array {
  $pdo = db();
  adTables($pdo);

  $meta = ingCsv($campCsv);
  $rows = ingCsv($histCsv);
  $tz = new DateTimeZone(KH_TZ);
  $homNay = (new DateTime('now', $tz))->format('Y-m-d');
  $thangNay = substr($homNay, 0, 7);
  $giuTu = (new DateTime('now', $tz))->modify('-' . ING_DAY_KEEP . ' days')->format('Y-m-d');

  $pdo->beginTransaction();
  $insM = $pdo->prepare('INSERT INTO ad_meta (shop,cid,title,type,state,roas,item,budget,start) VALUES (?,?,?,?,?,?,?,?,?)
      ON CONFLICT(shop,cid) DO UPDATE SET title=excluded.title, type=excluded.type, state=excluded.state,
      roas=excluded.roas, item=excluded.item, budget=excluded.budget, start=excluded.start');
  /* Mục tiêu đang lưu, để biết lần nhận này có đổi không. Cùng ngày đổi hai
     lần thì giữ `old` của lần đầu, `new` của lần sau cùng. */
  $tgCu = [];
  foreach ($pdo->query('SELECT shop, cid, roas FROM ad_meta')->fetchAll() as $r) $tgCu[$r['shop'] . "\0" . $r['cid']] = (float)$r['roas'];
  $insL = $pdo->prepare('INSERT INTO ad_tg_log (shop, cid, date, old, new) VALUES (?,?,?,?,?)
      ON CONFLICT(shop, cid, date) DO UPDATE SET new = excluded.new');
  /* Số đứng lâu rồi mới nhận lại thì mục tiêu đã đổi lúc nào không ai biết:
     ghi là "đổi hôm nay" thì vạch trên biểu đồ sai chỗ, mà gợi ý nâng mục tiêu
     cũng im oan mấy ngày. Hở quá ING_TG_HO ngày thì chỉ nhận mức mới, không ghi. */
  $tgTu = (new DateTime('now', $tz))->modify('-' . ING_TG_HO . ' days')->format('Y-m-d');
  $tgLien = [];
  foreach ($pdo->query('SELECT shop, MAX(date) d FROM ad_raw GROUP BY shop')->fetchAll() as $r) $tgLien[$r['shop']] = (string)$r['d'] >= $tgTu;
  $botChinh = adBotChinh();
  foreach ($meta as $m) {
    $shop = trim((string)($m['shop'] ?? '')); $cid = ingId($m['campaign_id'] ?? '');
    if ($shop === '' || $cid === '') continue;
    $tgMoi = (float)($m['roas_target'] ?? 0);
    if (!empty($tgLien[$shop]) && !isset($botChinh[$shop . "\0" . $cid]) && isset($tgCu[$shop . "\0" . $cid]) && abs($tgCu[$shop . "\0" . $cid] - $tgMoi) > 0.001)
      $insL->execute([$shop, $cid, $homNay, $tgCu[$shop . "\0" . $cid], $tgMoi]);
    $insM->execute([$shop, $cid, trim((string)($m['title'] ?? '')), (string)($m['type'] ?? ''),
                    (string)($m['state'] ?? ''), (float)($m['roas_target'] ?? 0), ingId($m['item_id'] ?? ''),
                    (int)round((float)($m['budget'] ?? 0)), (int)round((float)($m['start_time'] ?? 0))]);
  }
  $insR = $pdo->prepare('INSERT INTO ad_raw (shop,cid,date,cost,gmv,orders,sold,impr,clicks,conv,atc)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(shop,cid,date) DO UPDATE SET cost=excluded.cost, gmv=excluded.gmv, orders=excluded.orders,
      sold=excluded.sold, impr=excluded.impr, clicks=excluded.clicks, conv=excluded.conv, atc=excluded.atc');
  $dung = [];          // shop => [date => true]
  $n = 0;
  foreach ($rows as $r) {
    $shop = trim((string)($r['shop'] ?? '')); $cid = ingId($r['campaign_id'] ?? '');
    $date = (string)($r['date'] ?? '');
    if ($shop === '' || $cid === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || $date >= $homNay) continue;
    $insR->execute([$shop, $cid, $date, (int)round((float)$r['cost']), (int)round((float)$r['gmv']),
                    (int)$r['orders'], (int)($r['sold'] ?? 0), (int)$r['impr'], (int)$r['clicks'],
                    (int)($r['conv'] ?? 0), (int)($r['atc'] ?? 0)]);
    $dung[$shop][$date] = true;
    $n++;
  }
  $pdo->commit();

  /* ---- gian hàng: khớp theo tên, chưa có thì tạo ---- */
  $shopId = [];
  foreach (array_keys($dung) as $ten) $shopId[$ten] = ingShopId((string)$ten, 'tự tạo khi nhận số liệu quảng cáo tự động');

  $metaQ = $pdo->prepare('SELECT * FROM ad_meta WHERE shop = ?');
  $nCamp = 0; $nDay = 0; $thangs = [];

  /* Mỗi gian hàng một giao dịch: vài nghìn dòng ghi lẻ là vài nghìn lần chờ đĩa trên
     máy chủ, còn gộp hết vào một thì máy khác phải đợi lâu mới lưu được. */
  foreach ($dung as $ten => $dates) {
    $pdo->beginTransaction();
    /* đọc bản đang có SAU khi giữ sổ: có người vừa sửa hay vừa nạp file tay xong thì phần
       họ thêm vẫn còn, mà cũng không đẻ thêm bản thứ hai của cùng một ngày */
    $camps = ingItems('adcamps');
    $days  = ingItems('addays');
    $sid = $shopId[$ten];
    $metaQ->execute([$ten]);
    $M = [];
    foreach ($metaQ->fetchAll() as $m) $M[(string)$m['cid']] = $m;
    $nhan = function (string $cid) use ($M): array {
      $m = $M[$cid] ?? null;
      $sku = $m ? (string)$m['item'] : '';
      $name = $m && trim((string)$m['title']) !== '' ? trim((string)$m['title']) : 'Chiến dịch ' . $cid;
      return [$sku, $name, $m ? ingStatus((string)$m['state']) : '',
              $m ? ingBid(['type' => $m['type'], 'roas_target' => $m['roas']]) : ''];
    };

    /* tháng: chỉ tháng đã hết, và kho thô có ĐỦ TỪNG NGÀY của tháng đó.
       Không xét kiểu "ngày sớm nhất ≤ mùng 1": có tháng 4 nạp từ file cũ mà
       tháng 7 chỉ có từ ngày 10 thì tháng 7 vẫn lọt — và đè mất tháng 7 đầy
       đủ đã nạp tay từ CSV. */
    $q = $pdo->prepare('SELECT COUNT(DISTINCT date) n FROM ad_raw WHERE shop = ? AND date BETWEEN ? AND ?');
    $yms = array_unique(array_map(fn($d) => substr($d, 0, 7), array_keys($dates)));
    $theoKhoa = [];
    foreach ($camps as $i => $c) if (($c['shopId'] ?? '') === $sid)
      $theoKhoa[($c['ym'] ?? '') . '|' . ingKey((string)($c['sku'] ?? ''), (string)($c['name'] ?? ''))] = $i;
    foreach ($yms as $ym) {
      if ($ym >= $thangNay) continue;
      $dau = $ym . '-01';
      $cuoi = (new DateTime($dau))->modify('last day of this month')->format('Y-m-d');
      $q->execute([$ten, $dau, $cuoi]);
      if ((int)$q->fetch()['n'] < (int)substr($cuoi, 8, 2)) continue;
      $s = $pdo->prepare('SELECT cid, SUM(cost) cost, SUM(gmv) gmv, SUM(orders) orders, SUM(sold) sold,
          SUM(impr) impr, SUM(clicks) clicks FROM ad_raw WHERE shop = ? AND date BETWEEN ? AND ? GROUP BY cid');
      $s->execute([$ten, $dau, $cuoi]);
      foreach (ingGom($s->fetchAll(), $nhan) as $k0 => $t) {
        if (!(int)$t['impr'] && !(int)$t['cost']) continue;
        [$sku, $name, $st, $bid] = [$t['sku'], $t['name'], $t['st'], $t['bid']];
        $k = $ym . '|' . $k0;
        $cu = isset($theoKhoa[$k]) ? $camps[$theoKhoa[$k]] : null;
        $rec = array_merge($cu ?: [], [
          'ym' => $ym, 'from' => $dau, 'to' => $cuoi, 'name' => $name, 'sku' => $sku,
          'status' => $st ?: (string)($cu['status'] ?? ''), 'bid' => $bid ?: (string)($cu['bid'] ?? ''),
          'impressions' => (int)$t['impr'], 'clicks' => (int)$t['clicks'],
          /* "Sản phẩm đã bán" — đúng cột app đọc làm số đơn khi nạp CSV */
          'orders' => (int)$t['sold'] ?: (int)$t['orders'],
          'cost' => (int)$t['cost'], 'gmv' => (int)$t['gmv'], 'shopId' => $sid,
          'src' => 'auto', 'cid' => (string)$t['cid']]);
        $id = $cu ? (string)$cu['id'] : 'aa' . substr(hash('sha1', $sid . '|' . $t['cid'] . '|' . $ym), 0, 14);
        ingItemSave('adcamps', $id, $rec, (bool)$cu || ingExists('adcamps', $id));
        $nCamp++;
      }
      $thangs[$ym] = true;
    }

    /* ngày: 45 ngày gần nhất, dòng có tiêu tiền */
    $theoNgay = [];
    foreach ($days as $i => $c) if (($c['shopId'] ?? '') === $sid)
      $theoNgay[($c['date'] ?? '') . '|' . ingKey((string)($c['sku'] ?? ''), (string)($c['name'] ?? ''))] = $i;
    $s = $pdo->prepare('SELECT * FROM ad_raw WHERE shop = ? AND date = ?');
    foreach (array_keys($dates) as $date) {
      if ($date < $giuTu) continue;
      $s->execute([$ten, $date]);
      foreach (ingGom($s->fetchAll(), $nhan) as $k0 => $t) {
        [$sku, $name, $st, $bid] = [$t['sku'], $t['name'], $t['st'], $t['bid']];
        $k = $date . '|' . $k0;
        $cu = isset($theoNgay[$k]) ? $days[$theoNgay[$k]] : null;
        if (!(int)$t['cost'] && !$cu) continue;
        $rec = array_merge($cu ?: [], [
          'ym' => substr($date, 0, 7), 'from' => $date, 'to' => $date, 'date' => $date,
          'name' => $name, 'sku' => $sku, 'status' => $st, 'bid' => $bid,
          'impressions' => (int)$t['impr'], 'clicks' => (int)$t['clicks'],
          'orders' => (int)$t['sold'] ?: (int)$t['orders'],
          'cost' => (int)$t['cost'], 'gmv' => (int)$t['gmv'], 'shopId' => $sid,
          'partial' => false, 'atHour' => 23, 'src' => 'auto', 'cid' => (string)$t['cid']]);
        $id = $cu ? (string)$cu['id'] : 'ad' . substr(hash('sha1', $sid . '|' . $t['cid'] . '|' . $date), 0, 14);
        ingItemSave('addays', $id, $rec, (bool)$cu || ingExists('addays', $id));
        $nDay++;
      }
    }
    $pdo->commit();
  }

  /* Dọn dòng ngày tự động quá 45 ngày — app chỉ dọn lúc có người nạp file
     tay, mà giờ không ai nạp tay nữa thì kho ngày cứ phình mãi. */
  $don = $pdo->prepare('UPDATE items SET deleted = 1, updated_at = ? WHERE kind = ? AND item_id = ?');
  $pdo->beginTransaction();
  foreach (ingItems('addays') as $c) if (($c['src'] ?? '') === 'auto' && ($c['date'] ?? '') !== '' && $c['date'] < $giuTu)
    $don->execute([isoSau(itemLuc('addays', (string)$c['id'])), 'addays', (string)$c['id']]);
  $pdo->commit();

  $soNgay = 0;
  foreach ($dung as $ds) $soNgay = max($soNgay, count($ds));
  if ($soNgay >= 28) kvSet('ingest_full', gmdate('c'));      // chỉ để Cài đặt hiện ra
  $tatCa = array_merge(...array_map('array_keys', array_values($dung) ?: [[]]));
  sort($tatCa);
  return ['rows' => $n, 'shops' => array_keys($dung),
          'dates' => $tatCa ? [$tatCa[0], end($tatCa)] : [],
          'months' => array_keys($thangs), 'adcamps' => $nCamp, 'addays' => $nDay, 'span' => $soNgay];
}
/* Hai chiến dịch cùng một sản phẩm (một con tay, một con tự động chẳng hạn)
   ra cùng một khoá — gộp số lại như lúc nạp CSV, đừng để con sau đè con trước. */
function ingGom(array $rows, callable $nhan): array {
  $g = [];
  foreach ($rows as $t) {
    [$sku, $name, $st, $bid] = $nhan((string)$t['cid']);
    $k = ingKey($sku, $name);
    if (!isset($g[$k])) { $g[$k] = $t + ['sku' => $sku, 'name' => $name, 'st' => $st, 'bid' => $bid]; continue; }
    foreach (['cost', 'gmv', 'orders', 'sold', 'impr', 'clicks'] as $f) $g[$k][$f] = (int)$g[$k][$f] + (int)$t[$f];
    /* một con còn chạy là coi như cả cụm đang chạy */
    if ($st === 'Đang diễn ra') $g[$k]['st'] = $st;
  }
  return $g;
}
function ingExists(string $kind, string $id): bool {
  $st = db()->prepare('SELECT 1 FROM items WHERE kind = ? AND item_id = ?');
  $st->execute([$kind, $id]);
  return (bool)$st->fetch();
}

/* ============================================================
   RADAR — số liệu cho mục Báo cáo Ads → Radar (radar.html)

   Đúng hình dạng DATA của trang "Radar Quảng Cáo Shopee" cũ, để trang đó
   chạy gần như nguyên vẹn: dates là dải ngày liền, mỗi chiến dịch mang d =
   {chỉ số ngày: [cost, gmv, orders, conv, sold, impr, clicks, atc]}.
   Đọc thẳng kho thô ad_raw, không qua adcamps/addays: hai kho đó đã gộp theo
   tháng hoặc chỉ giữ 45 ngày, còn Radar cần từng ngày của cả lịch sử.
   ============================================================ */
function adRadarData(int $soNgay = 400): array {
  $pdo = db();
  adTables($pdo);
  $tz = new DateTimeZone(KH_TZ);
  $tu = (new DateTime('now', $tz))->modify('-' . $soNgay . ' days')->format('Y-m-d');
  $rows = $pdo->prepare('SELECT shop, cid, date, cost, gmv, orders, conv, sold, impr, clicks, atc
      FROM ad_raw WHERE date >= ? ORDER BY date');
  $rows->execute([$tu]);
  $rows = $rows->fetchAll();
  $out = ['updated' => (new DateTime('now', $tz))->format('Y-m-d'), 'dates' => [], 'shops' => [], 'camps' => []];
  if (!$rows) return $out;
  $d0 = $rows[0]['date']; $dl = end($rows)['date'];
  for ($d = new DateTime($d0); $d->format('Y-m-d') <= $dl; $d->modify('+1 day')) $out['dates'][] = $d->format('Y-m-d');
  $t0 = (new DateTime($d0 . ' 00:00:00', new DateTimeZone('UTC')))->getTimestamp();
  $shopIdx = []; $camp = [];
  foreach ($rows as $r) {
    $shop = (string)$r['shop'];
    if (!isset($shopIdx[$shop])) { $shopIdx[$shop] = count($out['shops']); $out['shops'][] = $shop; }
    $k = $shop . "\0" . $r['cid'];
    if (!isset($camp[$k])) $camp[$k] = ['s' => $shopIdx[$shop], 'id' => (string)$r['cid'], 'd' => []];
    $i = intdiv((new DateTime($r['date'] . ' 00:00:00', new DateTimeZone('UTC')))->getTimestamp() - $t0, 86400);
    $camp[$k]['d'][(string)$i] = [(int)$r['cost'], (int)$r['gmv'], (int)$r['orders'], (int)$r['conv'],
                                  (int)$r['sold'], (int)$r['impr'], (int)$r['clicks'], (int)$r['atc']];
  }
  $meta = [];
  foreach ($pdo->query('SELECT * FROM ad_meta')->fetchAll() as $m) $meta[$m['shop'] . "\0" . $m['cid']] = $m;
  $doi = [];          // shop\0cid => [[ngày nhận, cũ, mới], …] cũ → mới
  foreach ($pdo->query('SELECT * FROM ad_tg_log ORDER BY date')->fetchAll() as $r)
    $doi[$r['shop'] . "\0" . $r['cid']][] = [(string)$r['date'], (float)$r['old'], (float)$r['new']];
  $out['tgUp'] = adTgUp();
  foreach ($camp as $k => $c) {
    $m = $meta[$k] ?? [];
    if (isset($doi[$k])) $c['tgc'] = array_slice($doi[$k], -5);
    $c['d'] = (object)$c['d'];      // giữ dạng {chỉ số: …}, kể cả khi chỉ số liền 0,1,2…
    $out['camps'][] = $c + [
      't' => trim((string)($m['title'] ?? '')) ?: 'Chiến dịch ' . $c['id'],
      'ty' => (string)($m['type'] ?? ''), 'st' => (string)($m['state'] ?? ''),
      'b' => (int)($m['budget'] ?? 0), 'tg' => (float)($m['roas'] ?? 0),
      'item' => (string)($m['item'] ?? ''), 'start' => (int)($m['start'] ?? 0)];
  }
  return $out;
}

/* ============================================================
   MỐC CẢI TIẾN SẢN PHẨM — trang 📈 Tổng quan QC

   Người dùng sửa sản phẩm (ảnh bìa, giá, mô tả, combo…) rồi muốn biết ROAS
   có khá lên không. Mỗi lần sửa ghi một mốc {date, note} cho chiến dịch của
   sản phẩm đó; trang Tổng quan so số TRƯỚC và SAU mốc. kv 'ad_moc' =
   {"shop|cid": [{id, date, note, by, at}, …]}, tối đa 20 mốc mỗi chiến dịch.
   Bản Node ở serve.js.
   ============================================================ */
function adMocs(): array {
  $m = kvGet('ad_moc', []);
  return is_array($m) ? $m : [];
}
function adMocSet(array $in, string $by): array {
  $key = mb_substr(trim((string)($in['key'] ?? '')), 0, 170, 'UTF-8');
  if ($key === '' || strpos($key, '|') === false) return ['error' => 'Thiếu chiến dịch.'];
  return giuSo(function () use ($in, $by, $key) {
    $all = adMocs();
    $ds = is_array($all[$key] ?? null) ? $all[$key] : [];
    $xoa = trim((string)($in['del'] ?? ''));
    if ($xoa !== '') $ds = array_values(array_filter($ds, fn($x) => (string)($x['id'] ?? '') !== $xoa));
    else {
      $date = (string)($in['date'] ?? '');
      if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) return ['error' => 'Ngày không hợp lệ.'];
      $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 160, 'UTF-8');
      if ($note === '') return ['error' => 'Ghi ngắn đã sửa gì (vd. Đổi ảnh bìa).'];
      $ds[] = ['id' => bin2hex(random_bytes(5)), 'date' => $date, 'note' => $note, 'by' => mb_substr($by, 0, 60, 'UTF-8'),
               'at' => gmdate('Y-m-d\TH:i:s\Z')];
      usort($ds, fn($a, $b) => strcmp((string)$a['date'], (string)$b['date']));
      $ds = array_slice($ds, -20);
    }
    if ($ds) $all[$key] = $ds; else unset($all[$key]);
    kvSet('ad_moc', $all);
    return ['moc' => (object)$all];
  });
}

/* ============================================================
   GỢI Ý NÂNG ROAS MỤC TIÊU

   Chiến dịch "Tối đa doanh thu — tuỳ chỉnh ROAS" của Shopee cố giữ ROAS thực
   QUANH mức mục tiêu. Sản phẩm được tối ưu (ảnh bìa, giá, đánh giá…) thì ROAS
   thực lên cao hơn mục tiêu — Shopee hiểu là còn dư địa và tự đẩy giá thầu,
   đẩy chi tiêu lên cho tới khi ROAS lùi về gần mục tiêu. Tức là phần lời có
   được từ tối ưu bị đổi thành chi tiêu quảng cáo. Nâng mục tiêu một nhịp thì
   giữ lại được phần lời đó (đổi lại có thể ít đơn hơn một chút).

   Luật (đọc kho thô ad_raw, mỗi shop tính tới ngày cuối có số của shop đó):
     · chiến dịch đang chạy, có đặt ROAS mục tiêu
     · AD_TG_NGAY ngày gần nhất: chi ≥ AD_TG_CHI, ≥ AD_TG_DON đơn
     · CẢ AD_TG_NGAY ngày, ngày nào cũng tự đạt mục tiêu, VÀ ROAS gộp cả mấy
       ngày (doanh thu ÷ chi phí, không phải trung bình cộng ROAS từng ngày)
       ≥ mục tiêu × AD_TG_VUOT
     · mục tiêu vừa đổi thì chờ đủ AD_TG_NGAY ngày chạy theo mức mới mới xét
     · số liệu của shop cũ quá AD_TG_CU ngày (tác vụ buổi sáng ngừng gửi) thì
       thôi — "3 ngày gần nhất" lúc đó đã là chuyện tuần trước
     · đã bấm "Đã xử lý" (adTgMute) thì im tới khi mục tiêu đổi, hoặc hết
       AD_TG_IM ngày
   Mức đề xuất: nâng tối đa AD_TG_BUOC một lần, và chừa ít nhất 10% dưới ROAS
   thực (AD_TG_CHUA) để Shopee vẫn còn đơn mà chạy; làm tròn 0,1.

   VÌ SAO PHẢI CẢ BA NGÀY. Bản đầu chỉ đòi 2/3 ngày đạt. Chạy lại luật đó trên
   122 ngày số thật (10/07–08/11/2026, 224 chiến dịch, lấy mục tiêu hiện tại
   làm mốc) thì nó bật 24 đợt, và 86% số đợt ấy 7 ngày kế tiếp ROAS tự rơi lại
   dưới mục tiêu (trung vị còn 0,67 lần mục tiêu) — toàn là một ngày trúng đơn
   lớn kéo cả cửa sổ lên. Nâng mục tiêu theo những lần đó là sai. Đòi cả ba
   ngày đều đạt thì còn 4 đợt; 3 đợt có số tuần sau để đối chứng thì 2 đợt vẫn
   nằm trên mục tiêu. Vượt sát nút (gộp 1,05–1,09 lần) thì cả 4 lần đều rơi
   lại — nên giữ ngưỡng 1,15. Ngày sale đôi (8/8, 9/9, 10/10) ROAS toàn shop
   chỉ cao hơn quanh đó ~10%, dưới ngưỡng, nên không cần luật riêng cho sale.
   Cũng từ số đó: ROAS thực hiếm khi chạm mục tiêu (3.844 cửa sổ đủ chi tiêu,
   2% có tuần kế tiếp đạt, trung vị 60%) — gợi ý này sẽ hiếm, và đáng đọc.
   Bản Node ở serve.js.
   ============================================================ */
const AD_TG_NGAY = 3;
const AD_TG_VUOT = 1.15;
const AD_TG_CHI  = 45000;
const AD_TG_DON  = 3;
const AD_TG_BUOC = 1.15;
const AD_TG_CHUA = 0.9;
const AD_TG_CU   = 4;
const AD_TG_IM   = 14;

/* id cố định theo chiến dịch: Telegram nhớ "hôm nay đã nhắc việc này chưa" và
   nút dưới tin nhắn gọi lại đúng việc bằng id này. */
function adTgId(string $shop, string $cid): string {
  return 'tgup_' . substr(sha1($shop . '|' . $cid), 0, 12);
}
/* Những chiến dịch bot đang tự chỉnh mục tiêu theo giờ. Mức nhận lúc sáng chỉ là
   mức của khung giờ đó: ghi "đã đổi mục tiêu" thì ngày nào cũng có một dấu, còn
   khuyên nâng tay thì khung giờ sau bot lại đè lên. Bot im quá 2 ngày thì coi như
   không ai chỉnh nữa, gợi ý lại như thường. */
function adBotChinh(): array {
  $pdo = db();
  botTables($pdo);
  $o = [];
  $moc = gmdate('Y-m-d\TH:i:s\Z', time() - 2 * 86400);
  foreach ($pdo->query('SELECT shop, cid, data, at FROM bot_camp')->fetchAll() as $r) {
    $d = json_decode((string)$r['data'], true);
    if (is_array($d) && !empty($d['managed']) && ($d['live'] ?? true) !== false && (string)$r['at'] > $moc)
      $o[$r['shop'] . "\0" . $r['cid']] = true;
  }
  return $o;
}
function adTgUp(): array {
  $pdo = db();
  adTables($pdo);
  $botChinh = adBotChinh();
  $tz = new DateTimeZone(KH_TZ);
  $quaCu = (new DateTime('now', $tz))->modify('-' . AD_TG_CU . ' days')->format('Y-m-d');
  $imTu  = (new DateTime('now', $tz))->modify('-' . AD_TG_IM . ' days')->format('Y-m-d');
  $im = kvGet('ad_tg_mute', []) ?: [];
  $cuoi = [];
  foreach ($pdo->query('SELECT shop, MAX(date) d FROM ad_raw GROUP BY shop')->fetchAll() as $r) $cuoi[$r['shop']] = (string)$r['d'];
  $doi = [];
  foreach ($pdo->query('SELECT * FROM ad_tg_log ORDER BY date')->fetchAll() as $r) $doi[$r['shop'] . "\0" . $r['cid']] = $r;
  $q = $pdo->prepare('SELECT cost, gmv, orders FROM ad_raw WHERE shop = ? AND cid = ? AND date BETWEEN ? AND ?');
  $out = [];
  foreach ($pdo->query("SELECT * FROM ad_meta WHERE roas > 0 AND state = 'ongoing'")->fetchAll() as $m) {
    $shop = (string)$m['shop']; $cid = (string)$m['cid']; $tg = (float)$m['roas'];
    if (isset($botChinh[$shop . "\0" . $cid])) continue;
    $den = $cuoi[$shop] ?? '';
    if ($den === '' || $den < $quaCu) continue;
    $tu = (new DateTime($den))->modify('-' . (AD_TG_NGAY - 1) . ' days')->format('Y-m-d');
    $c = $doi[$shop . "\0" . $cid] ?? null;
    if ($c && (string)$c['date'] > $tu) continue;
    $q->execute([$shop, $cid, $tu, $den]);
    $cost = 0; $gmv = 0; $don = 0; $dat = 0;
    foreach ($q->fetchAll() as $r) {
      $cost += (int)$r['cost']; $gmv += (int)$r['gmv']; $don += (int)$r['orders'];
      if ((int)$r['cost'] > 0 && (int)$r['gmv'] / (int)$r['cost'] >= $tg) $dat++;
    }
    /* $dat đếm ngày CÓ số và tự đạt mục tiêu — ngày không chạy cũng là không đạt */
    if ($cost < AD_TG_CHI || $don < AD_TG_DON || $dat < AD_TG_NGAY) continue;
    $r3 = $gmv / $cost;
    if ($r3 < $tg * AD_TG_VUOT) continue;
    $id = adTgId($shop, $cid);
    $i0 = is_array($im[$id] ?? null) ? $im[$id] : null;
    if ($i0 && abs((float)($i0['tg'] ?? 0) - $tg) < 0.001 && (string)($i0['at'] ?? '') > $imTu) continue;
    $out[] = ['id' => $id, 'shop' => $shop, 'cid' => $cid, 't' => trim((string)$m['title']) ?: 'Chiến dịch ' . $cid,
              'item' => (string)$m['item'], 'tg' => $tg, 'r3' => round($r3, 2),
              'cost' => $cost, 'gmv' => $gmv, 'orders' => $don, 'from' => $tu, 'to' => $den,
              'goi' => round(max($tg + 0.1, min($tg * AD_TG_BUOC, $r3 * AD_TG_CHUA)), 1),
              'doi' => $c ? [(string)$c['date'], (float)$c['old'], (float)$c['new']] : null];
  }
  usort($out, fn($a, $b) => $b['cost'] <=> $a['cost']);
  return $out;
}
/* "Đã xử lý": đã nâng mục tiêu trên Shopee, hoặc cố ý giữ mức này. Ghi lại
   MỨC MỤC TIÊU lúc bấm — sáng hôm sau Hub nhận mức mới thì dấu này hết tác
   dụng (và luật chờ 3 ngày theo mức mới lo phần còn lại); còn giữ nguyên mức
   cũ thì im AD_TG_IM ngày rồi mới nhắc lại nếu ROAS vẫn vượt. Không có nó thì
   một chiến dịch chạy tốt đều sẽ bị nhắc mỗi ngày không dứt, và người ta tắt
   luôn cả luồng nhắc. Trả false khi gợi ý đó không còn. */
function adTgMute(string $id): bool {
  foreach (adTgUp() as $x) {
    if ($x['id'] !== $id) continue;
    $tz = new DateTimeZone(KH_TZ);
    $cu = (new DateTime('now', $tz))->modify('-60 days')->format('Y-m-d');
    $nay = (new DateTime('now', $tz))->format('Y-m-d');
    giuSo(function () use ($id, $x, $cu, $nay) {
      $im = array_filter(kvGet('ad_tg_mute', []) ?: [], fn($v) => is_array($v) && (string)($v['at'] ?? '') >= $cu);
      $im[$id] = ['tg' => $x['tg'], 'at' => $nay];
      kvSet('ad_tg_mute', (object)$im);
    });
    return true;
  }
  return false;
}
/* Cùng gợi ý đó dưới dạng một việc trong danh sách nhắc — hiện ở trang Hôm
   nay và đi Telegram (luồng Shopee Ads). Máy chủ tự dựng chứ không đợi app
   đẩy lên: số về lúc sáng sớm, cả khi chưa ai mở app. Nút "xong" của việc
   này là adTgMute() — doneSet chỉ để nút hiện ra, không phải ô dữ liệu nào
   (auto:true báo cho app và tg.php đi đường riêng). */
function adTgTasks(): array {
  $nay = (new DateTime('now', new DateTimeZone(KH_TZ)))->format('Y-m-d');
  $so = fn($v) => rtrim(rtrim(number_format((float)$v, 2, ',', '.'), '0'), ',');
  $ng = fn($d) => substr($d, 8, 2) . '/' . substr($d, 5, 2);
  return array_map(fn($x) => [
    'id' => $x['id'],
    'feed' => 'ads', 'due' => $nay, 'icon' => '🎯', 'auto' => true,
    'title' => 'Nâng ROAS mục tiêu ' . $so($x['tg']) . ' → ' . $so($x['goi']) . ': ' . $x['t'],
    'sub' => $x['shop'] . ' · ' . AD_TG_NGAY . ' ngày ' . $ng($x['from']) . '–' . $ng($x['to']) . ' ngày nào cũng đạt mục tiêu, ROAS gộp '
           . $so($x['r3']) . ' (vượt ' . round(($x['r3'] / $x['tg'] - 1) * 100) . '%) · ' . $x['orders'] . ' đơn · chi '
           . number_format($x['cost'], 0, ',', '.') . 'đ. Giữ mục tiêu cũ thì Shopee sẽ đẩy chi tiêu lên.',
    'ref' => ['kind' => 'radar', 'shop' => $x['shop'], 'cid' => $x['cid']],
    'doneLabel' => '✅ Đã xử lý', 'doneSet' => ['im' => 1],
    'x' => $x], adTgUp());
}

/* ============================================================
   THEO DÕI ĐỐI THỦ (rival)

   Mỗi tuần một tác vụ mở Metric, phân tích từng từ khoá đang theo dõi và
   gửi danh sách sản phẩm đứng đầu vào api/rival.php. Mỗi lần quét là một
   "bản chụp" — Hub so bản mới với bản trước để thấy ai lên, ai tụt, ai đổi
   giá, đổi ảnh bìa.

   Cả mục này nằm ở máy chủ, KHÔNG đồng bộ về máy như các bộ dữ liệu khác:
   25 từ khoá × 20 sản phẩm × mỗi tuần sẽ phình nhanh, mà chỉ chủ xem. App
   hỏi máy chủ khi mở trang (action rival_*). Bản Node ở serve.js.

     rv_kw    từ khoá đang theo dõi
     rv_scan  một bản chụp = (từ khoá, ngày quét, nguồn). data = JSON mảng
              sản phẩm đã rút gọn, xếp theo doanh số trong kỳ giảm dần.
     rv_mine  gian hàng của mình (theo mã shop Shopee) — để tô nổi trong bảng
     rv_sp    bản chụp trang sản phẩm trên Shopee (giá chi tiết, voucher, phân loại)
   ============================================================ */
const RV_TOP = 20;            // Metric trả 20 sản phẩm đầu cho mỗi lần phân tích
const RV_TICKET_GIO = 6;      // vé quét sống bao lâu
const RV_SP_TOP = 10;          // mỗi từ khoá đọc trang Shopee của mấy sản phẩm đứng đầu
const RV_SP_GIU = 400;         // bản chụp trang Shopee giữ bao nhiêu ngày
/* Đọc bổ sung (thêm 16/11/2026): sản phẩm NGOÀI RV_SP_TOP — hạng 11–20 của từ
   khoá, hạng 11–60 của quét sâu gian hàng — trước kia không bao giờ được đọc
   nên cứ "chưa đọc" giá. Giờ đọc dần: chỉ cái chưa có bản chụp hoặc bản chụp
   cũ hơn RV_SP_BU_NGAY ngày, mỗi lượt tối đa RV_SP_BU_MAX cái (chưa đọc bao giờ
   trước, rồi hạng cao trước) — vài lượt là phủ hết mà không lượt nào dài quá
   để Shopee đòi xác minh. */
const RV_SP_BU_NGAY = 7;
const RV_SP_BU_MAX = 60;
/* Bao lâu quét một từ khoá (ngày). Từ khoá ít biến động quét thưa để đỡ tốn
   lượt Metric. Tới hạn sớm hơn RV_HAN_SOM ngày cho đợt quét xê dịch một hai
   hôm vẫn bắt kịp: đợt hằng tuần quét từ khoá "mỗi tháng" ở đợt thứ tư (28 ngày). */
const RV_TAN = [7, 14, 30];
const RV_HAN_SOM = 2;

function rvTables(PDO $pdo): void {
  /* Mỗi yêu cầu gọi hàm này 4–6 lần (mỗi hàm rv… một lần) — làm một lần là đủ */
  static $xong = false;
  if ($xong) return;
  $xong = true;
  $pdo->exec('CREATE TABLE IF NOT EXISTS rv_kw (id TEXT PRIMARY KEY, kw TEXT NOT NULL, kind TEXT,
      note TEXT, off INTEGER DEFAULT 0, created TEXT)');
  $pdo->exec('CREATE TABLE IF NOT EXISTS rv_scan (kw_id TEXT NOT NULL, date TEXT NOT NULL, src TEXT NOT NULL,
      d_from TEXT, d_to TEXT, at TEXT, data TEXT, PRIMARY KEY (kw_id, date, src))');
  $pdo->exec('CREATE TABLE IF NOT EXISTS rv_mine (shop_id TEXT PRIMARY KEY, name TEXT)');
  /* rv_vol: lượt tìm kiếm của từ khoá (trang "Phân tích từ khoá" của Metric),
     mỗi lần quét một dòng. rel = JSON các từ khoá liên quan kèm lượt tìm. */
  $pdo->exec('CREATE TABLE IF NOT EXISTS rv_vol (kw_id TEXT NOT NULL, date TEXT NOT NULL, d_from TEXT, d_to TEXT,
      vol INTEGER, at TEXT, rel TEXT, PRIMARY KEY (kw_id, date))');
  /* extra (thêm sau): tổng quan thị trường + khoảng giá + top thương hiệu/gian hàng của bản chụp */
  if (!in_array('extra', array_column($pdo->query('PRAGMA table_info(rv_scan)')->fetchAll(), 'name'), true))
    $pdo->exec('ALTER TABLE rv_scan ADD COLUMN extra TEXT');
  /* rv_sp: bản chụp TRANG SẢN PHẨM trên Shopee — thứ Metric không có: bảng
     "Chi tiết giá" (giá gốc → giảm giá → voucher → giá cuối), từng phân loại
     kèm giá, voucher của shop, cả bộ ảnh. Theo SẢN PHẨM chứ không theo từ
     khoá: một sản phẩm đứng top ở ba từ khoá vẫn chỉ đọc một lần. */
  $pdo->exec('CREATE TABLE IF NOT EXISTS rv_sp (item_id TEXT NOT NULL, date TEXT NOT NULL, at TEXT, data TEXT,
      PRIMARY KEY (item_id, date))');
  /* rv_spdesc (thêm 16/11/2026): mô tả sản phẩm — chữ + ảnh chèn trong mô tả,
     một bản mới nhất mỗi sản phẩm (xem rvSpSave) */
  $pdo->exec('CREATE TABLE IF NOT EXISTS rv_spdesc (item_id TEXT PRIMARY KEY, date TEXT, at TEXT, data TEXT)');
  /* every (thêm sau): bao nhiêu ngày quét một lần — xem RV_TAN */
  if (!in_array('every', array_column($pdo->query('PRAGMA table_info(rv_kw)')->fetchAll(), 'name'), true))
    $pdo->exec('ALTER TABLE rv_kw ADD COLUMN every INTEGER DEFAULT 7');
  /* up (thêm 26/11/2026): từ khoá cấp trên — tên hãng thuộc một từ khoá chính,
     tên sản phẩm thuộc một tên hãng (hoặc thẳng một từ khoá chính). Rỗng = đứng riêng. */
  if (!in_array('up', array_column($pdo->query('PRAGMA table_info(rv_kw)')->fetchAll(), 'name'), true))
    $pdo->exec("ALTER TABLE rv_kw ADD COLUMN up TEXT DEFAULT ''");
  /* Gian hàng đối thủ (thêm 13/11/2026) — xem rvShopSave() */
  $pdo->exec('CREATE TABLE IF NOT EXISTS rv_shop (id TEXT PRIMARY KEY, name TEXT, shops TEXT, created TEXT)');
  $pdo->exec('CREATE TABLE IF NOT EXISTS rv_shscan (shop_id TEXT NOT NULL, date TEXT NOT NULL, d_from TEXT, d_to TEXT,
      at TEXT, data TEXT, PRIMARY KEY (shop_id, date))');
  /* Quét sâu từng gian hàng (thêm 14/11/2026) — xem rvShopDeepSave() */
  $pdo->exec('CREATE TABLE IF NOT EXISTS rv_shdeep (shop_id TEXT NOT NULL, date TEXT NOT NULL, d_from TEXT, d_to TEXT,
      at TEXT, data TEXT, extra TEXT, PRIMARY KEY (shop_id, date))');
  if (!in_array('every', array_column($pdo->query('PRAGMA table_info(rv_shop)')->fetchAll(), 'name'), true))
    $pdo->exec('ALTER TABLE rv_shop ADD COLUMN every INTEGER DEFAULT ' . RV_SH_SAU_MD);
}
function rvTan($v): int {
  return in_array((int)$v, RV_TAN, true) ? (int)$v : 7;
}
/* Từ khoá có tới hạn quét ở đợt này chưa: [tới hạn?, ngày lần tới theo lịch].
   Chưa quét lần nào thì tới hạn ngay. `last` là ngày của lần quét mới nhất
   (lần quét bù mang ngày cũ nên không đẩy lịch đi). */
function rvKwHan(string $last, int $every, bool $off, string $nay): array {
  if ($last === '') return [!$off, ''];
  $d = new DateTime($last);
  $next = (clone $d)->modify('+' . $every . ' days')->format('Y-m-d');
  $han = $d->modify('+' . ($every - RV_HAN_SOM) . ' days')->format('Y-m-d');
  return [!$off && $han <= $nay, $next];
}
function rvNorm(string $s): string {
  return (string)preg_replace('/\s+/u', ' ', mb_strtolower(trim($s), 'UTF-8'));
}
function rvNgay(string $s): string {         // '20261102' hoặc '2026-11-02' → '2026-11-02'
  $s = preg_replace('/\D/', '', $s);
  return strlen($s) === 8 ? substr($s, 0, 4) . '-' . substr($s, 4, 2) . '-' . substr($s, 6, 2) : '';
}
/* Một sản phẩm Metric trả về → bản rút gọn Hub lưu. Tên trường gốc của Metric
   chỉ xuất hiện ở đây; Metric đổi tên trường thì sửa đúng một hàm này. */
function rvItem(array $p): ?array {
  $b = explode('__', (string)($p['product_base_id'] ?? ''));
  $item = preg_replace('/\D/', '', (string)($b[1] ?? ''));
  if ($item === '') return null;
  $url = (string)($p['url_product'] ?? '');
  $img = (string)($p['url_thumbnail'] ?? '');
  $so = fn($k) => (int)round((float)($p[$k] ?? 0));
  return [
    'id' => $item, 'sid' => preg_replace('/\D/', '', (string)($b[2] ?? '')),
    'n' => trim((string)preg_replace('/\s+/u', ' ', (string)($p['product_name'] ?? ''))),
    'img' => str_starts_with($img, 'https://') ? $img : '',
    'url' => str_starts_with($url, 'https://shopee.vn/') ? $url : '',
    'shop' => trim((string)($p['shop_name'] ?? '')), 'mall' => (int)($p['official_type'] ?? 0) === 1,
    'brand' => trim((string)($p['final_brand'] ?? '')),
    'created' => substr((string)($p['platform_created_at'] ?? ''), 0, 10),
    'p' => $so('price'), 'pmin' => $so('price_min'), 'pmax' => $so('price_max'),
    'sold' => $so('order_count'), 'rev' => $so('revenue'),
    'rc' => $so('rating_count'), 'ra' => round((float)($p['rating_avg'] ?? 0), 2),
    /* trong kỳ đã chọn (mặc định 30 ngày) và kỳ liền trước cùng độ dài */
    'o' => $so('order_custom'), 'op' => $so('previous_order_custom'),
    'r' => $so('revenue_custom'), 'rp' => $so('previous_revenue_custom'),
  ];
}
/* Ba cấp từ khoá (26/11/2026): chính → tên hãng → tên sản phẩm. RV_CAP = cấp. */
const RV_CAP = ['main' => 0, 'brand' => 1, 'sp' => 2];
function rvKind($k): string { return isset(RV_CAP[(string)$k]) ? (string)$k : 'main'; }
/* Cấp trên hợp lệ: phải có thật và đứng CAO hơn (chính > hãng > sản phẩm). Sai = bỏ trống. */
function rvKwUp(string $up, string $kind, string $id): string {
  if ($up === '' || $up === $id || $kind === 'main') return '';
  foreach (rvKwList(true) as $k) if ($k['id'] === $up) return RV_CAP[$k['kind']] < RV_CAP[$kind] ? $up : '';
  return '';
}
function rvKwList(bool $caTat = true): array {
  $pdo = db(); rvTables($pdo);
  $rows = $pdo->query('SELECT k.*, (SELECT MAX(date) FROM rv_scan s WHERE s.kw_id = k.id) last,
      (SELECT COUNT(*) FROM rv_scan s WHERE s.kw_id = k.id) n FROM rv_kw k ORDER BY k.created')->fetchAll();
  $nay = (new DateTime('now', new DateTimeZone(KH_TZ)))->format('Y-m-d');
  $out = [];
  foreach ($rows as $r) {
    $off = (int)$r['off'] === 1;
    if (!$caTat && $off) continue;
    $every = rvTan($r['every'] ?? 7);
    $last = (string)($r['last'] ?? '');
    [$due, $next] = rvKwHan($last, $every, $off, $nay);
    $out[] = ['id' => (string)$r['id'], 'kw' => (string)$r['kw'], 'kind' => rvKind($r['kind'] ?? ''),
              'up' => (string)($r['up'] ?? ''), 'note' => (string)$r['note'], 'off' => $off, 'every' => $every, 'due' => $due, 'next' => $next,
              'last' => $last, 'n' => (int)$r['n']];
  }
  return $out;
}
/* Tìm từ khoá mà gói gửi lên nói tới, và chắc rằng kết quả đúng là của nó.
   Trả [từ khoá, ''] hoặc [null, lỗi]. Dùng chung cho bản chụp và lượt tìm. */
function rvKwCheck(PDO $pdo, array $in): array {
  $st = $pdo->prepare('SELECT * FROM rv_kw WHERE id = ?');
  $st->execute([(string)($in['kw_id'] ?? '')]);
  $kw = $st->fetch();
  /* create: tác vụ được phép thêm một từ khoá mới ngay lúc gửi kết quả đầu
     tiên của nó — để quét thử một từ khoá không bắt chủ vào khai trước. Phải
     nói rõ `create`, và kết quả phải là của đúng MỘT từ khoá. */
  if (!$kw && !empty($in['create']) && count((array)($in['query'] ?? [])) === 1) {
    $ten = trim((string)preg_replace('/\s+/u', ' ', (string)$in['query'][0]));
    foreach (rvKwList(true) as $k) if (rvNorm($k['kw']) === rvNorm($ten)) $kw = ['id' => $k['id'], 'kw' => $k['kw']];
    if (!$kw && $ten !== '' && mb_strlen($ten, 'UTF-8') <= 120) {
      $kw = ['id' => 'rk' . bin2hex(random_bytes(6)), 'kw' => $ten];
      $pdo->prepare('INSERT INTO rv_kw (id, kw, kind, note, off, created) VALUES (?,?,?,?,0,?)')
          ->execute([$kw['id'], $ten, 'main', '', gmdate('c')]);
    }
  }
  if (!$kw) return [null, 'Không thấy từ khoá này trong danh sách theo dõi.'];
  /* Chốt chặn gửi nhầm: kết quả đang hiện trên Metric phải đúng là của từ
     khoá này. Tác vụ quét hàng chục từ khoá liên tiếp — lệch một nhịp là số
     của "sáp vuốt tóc" chui vào "gôm xịt tóc" mà nhìn bảng không ai biết. */
  $qs = array_map(fn($q) => rvNorm((string)$q), (array)($in['query'] ?? []));
  if (count($qs) !== 1 || $qs[0] !== rvNorm((string)$kw['kw']))
    return [null, 'Kết quả gửi lên là của "' . implode(', ', $qs) . '", không phải "' . $kw['kw'] . '".'];
  return [$kw, ''];
}
function rvNgayQuet(array $in): string {
  $nay = (new DateTime('now', new DateTimeZone(KH_TZ)))->format('Y-m-d');
  $date = rvNgay((string)($in['date'] ?? ''));
  return ($date === '' || $date > $nay) ? $nay : $date;
}
/* Phần "ngoài bảng sản phẩm" của một lần phân tích thị trường trên Metric:
     market — cả thị trường của từ khoá: doanh số, lượt bán, số sản phẩm và số
              gian hàng có lượt bán, kèm số kỳ liền trước (…P)
     price  — doanh số và lượt bán theo từng khoảng giá
     brands, shops — 10 thương hiệu / gian hàng đứng đầu
   Trả null nếu gói gửi lên không kèm phần này. */
function rvExtra(array $in): ?array {
  $aggs = (array)($in['basic'] ?? []);
  if (!$aggs) return null;
  $tong = function (?array $e): int {
    $t = 0; foreach ((array)($e['platforms'] ?? []) as $p) $t += (float)($p['value'] ?? 0);
    return (int)round($t);
  };
  $A = [];
  foreach ($aggs as $a) if (is_array($a) && isset($a['aggregation'])) $A[(string)$a['aggregation']] = $a;
  $mot = fn(string $k) => isset($A[$k]) ? $tong($A[$k]['entity'] ?? null) : 0;
  $gia = [];
  foreach (['REVENUE__BY__PRICE_RANGE_CUSTOM' => 'r', 'ORDER_COUNT__BY__PRICE_RANGE_CUSTOM' => 'o'] as $k => $f)
    foreach ((array)($A[$k]['entities'] ?? []) as $e) {
      $tu = (int)($e['from'] ?? 0); $den = isset($e['to']) ? (int)$e['to'] : 0;
      $kk = $tu . '-' . $den;
      $gia[$kk] = ($gia[$kk] ?? ['f' => $tu, 't' => $den, 'r' => 0, 'o' => 0]);
      $gia[$kk][$f] = $tong($e);
    }
  $gia = array_values($gia);
  usort($gia, fn($a, $b) => $a['f'] <=> $b['f']);
  $so = fn($x, $k) => (int)round((float)($x[$k] ?? 0));
  $brands = [];
  foreach (array_slice((array)($in['groups'] ?? []), 0, 10) as $g) if (is_array($g))
    $brands[] = ['b' => trim((string)($g['brand'] ?? '')), 'r' => $so($g, 'revenue_custom_sum'),
                 'rp' => $so($g, 'previous_revenue_custom_sum'), 'o' => $so($g, 'order_custom_sum'),
                 'np' => $so($g, 'product_total'), 'ns' => $so($g, 'shop_total'), 'ap' => $so($g, 'avg_price')];
  $shops = [];
  foreach (array_slice((array)($in['shops'] ?? []), 0, 10) as $g) if (is_array($g))
    $shops[] = ['sid' => preg_replace('/\D/', '', (string)($g['shop_platform_id'] ?? '')),
                'n' => trim((string)($g['shop_name'] ?? '')), 'mall' => (int)($g['official_type'] ?? 0) === 1,
                'r' => $so($g, 'revenue_custom_sum'), 'rp' => $so($g, 'previous_revenue_custom_sum'),
                'o' => $so($g, 'order_custom_sum'), 'np' => $so($g, 'product_total'), 'ap' => $so($g, 'avg_price'),
                'tb' => trim((string)($g['top_brand'] ?? ''))];
  return ['market' => ['r' => $mot('REVENUE_TOTAL_CUSTOM'), 'rp' => $mot('PREVIOUS_REVENUE_TOTAL_CUSTOM'),
                       'o' => $mot('ORDER_TOTAL_CUSTOM'), 'op' => $mot('PREVIOUS_ORDER_TOTAL_CUSTOM'),
                       'np' => $mot('PRODUCT_TOTAL'), 'npp' => $mot('PREVIOUS_PRODUCT_TOTAL'),
                       'ns' => $mot('SHOP_TOTAL'), 'nsp' => $mot('PREVIOUS_SHOP_TOTAL')],
          'price' => $gia, 'brands' => $brands, 'shops' => $shops];
}
/* Ghi một bản chụp. Trả ['ok'=>true,…] hoặc ['error'=>…]. */
function rvScanSave(array $in): array {
  $pdo = db(); rvTables($pdo);
  return giuSo(function () use ($pdo, $in) {
    [$kw, $loi] = rvKwCheck($pdo, $in);
    if (!$kw) return ['error' => $loi];
    $items = [];
    foreach ((array)($in['products'] ?? []) as $p) {
      $x = is_array($p) ? rvItem($p) : null;
      if ($x) $items[$x['id']] = $x;
    }
    if (!$items) return ['error' => 'Không có sản phẩm nào trong kết quả.'];
    $items = array_values($items);
    usort($items, fn($a, $b) => $b['r'] <=> $a['r']);
    $items = array_slice($items, 0, RV_TOP);
    $date = rvNgayQuet($in);
    $tu = rvNgay((string)($in['from'] ?? '')); $den = rvNgay((string)($in['to'] ?? ''));
    $extra = rvExtra($in);
    /* Gửi lại cùng ngày mà không kèm phần thị trường thì giữ phần đã có */
    $pdo->prepare('INSERT INTO rv_scan (kw_id, date, src, d_from, d_to, at, data, extra) VALUES (?,?,?,?,?,?,?,?)
        ON CONFLICT(kw_id, date, src) DO UPDATE SET d_from=COALESCE(NULLIF(excluded.d_from, \'\'), rv_scan.d_from),
        d_to=COALESCE(NULLIF(excluded.d_to, \'\'), rv_scan.d_to),
        at=excluded.at, data=excluded.data, extra=COALESCE(excluded.extra, rv_scan.extra)')
        ->execute([(string)$kw['id'], $date, 'metric', $tu, $den, gmdate('c'),
                   json_encode($items, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                   $extra ? json_encode($extra, JSON_UNESCAPED_UNICODE) : null]);
    return ['ok' => true, 'kw' => (string)$kw['kw'], 'kw_id' => (string)$kw['id'], 'date' => $date, 'from' => $tu, 'to' => $den,
            'n' => count($items), 'top' => $items[0]['shop'] . ' — ' . mb_substr($items[0]['n'], 0, 50, 'UTF-8'),
            'market' => $extra ? $extra['market']['r'] : null, 'price' => $extra ? count($extra['price']) : 0];
  });
}
/* Ghi lượt tìm kiếm của từ khoá (trang "Phân tích từ khoá" của Metric).
   Metric trả cả chùm từ khoá liên quan; dòng trùng đúng từ khoá là `vol`,
   15 dòng còn lại nhiều lượt tìm nhất giữ làm gợi ý. */
function rvVolSave(array $in): array {
  $pdo = db(); rvTables($pdo);
  return giuSo(function () use ($pdo, $in) {
    [$kw, $loi] = rvKwCheck($pdo, $in);
    if (!$kw) return ['error' => $loi];
    $vol = null; $rel = [];
    foreach ((array)($in['keywords'] ?? []) as $k) {
      if (!is_array($k)) continue;
      $ten = trim((string)($k['keyword'] ?? '')); $v = (int)round((float)($k['search_volume'] ?? 0));
      if ($ten === '') continue;
      if (rvNorm($ten) === rvNorm((string)$kw['kw'])) $vol = $v; else $rel[] = ['k' => $ten, 'v' => $v];
    }
    if ($vol === null && !$rel) return ['error' => 'Không có từ khoá nào trong kết quả.'];
    usort($rel, fn($a, $b) => $b['v'] <=> $a['v']);
    $rel = array_slice($rel, 0, 15);
    $date = rvNgayQuet($in);
    $tu = rvNgay((string)($in['from'] ?? '')); $den = rvNgay((string)($in['to'] ?? ''));
    $pdo->prepare('INSERT INTO rv_vol (kw_id, date, d_from, d_to, vol, at, rel) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(kw_id, date) DO UPDATE SET d_from=excluded.d_from, d_to=excluded.d_to, vol=excluded.vol,
        at=excluded.at, rel=excluded.rel')
        ->execute([(string)$kw['id'], $date, $tu, $den, $vol, gmdate('c'), json_encode($rel, JSON_UNESCAPED_UNICODE)]);
    return ['ok' => true, 'kw' => (string)$kw['kw'], 'kw_id' => (string)$kw['id'], 'date' => $date, 'vol' => $vol, 'rel' => count($rel)];
  });
}
function rvVols(string $kwId, int $max = 60): array {
  $pdo = db(); rvTables($pdo);
  $st = $pdo->prepare('SELECT date, d_from, d_to, vol, rel FROM rv_vol WHERE kw_id = ? ORDER BY date DESC LIMIT ' . $max);
  $st->execute([$kwId]);
  $out = [];
  foreach ($st->fetchAll() as $r) {
    $d = json_decode((string)$r['rel'], true);
    $out[] = ['date' => (string)$r['date'], 'from' => (string)$r['d_from'], 'to' => (string)$r['d_to'],
              'vol' => $r['vol'] === null ? null : (int)$r['vol'], 'rel' => is_array($d) ? $d : []];
  }
  return $out;
}
function rvScans(string $kwId, int $max = 60): array {
  $pdo = db(); rvTables($pdo);
  $st = $pdo->prepare('SELECT date, src, d_from, d_to, at, data, extra FROM rv_scan WHERE kw_id = ? ORDER BY date DESC LIMIT ' . $max);
  $st->execute([$kwId]);
  $out = [];
  foreach ($st->fetchAll() as $r) {
    $d = json_decode((string)$r['data'], true);
    $out[] = ['date' => (string)$r['date'], 'src' => (string)$r['src'], 'from' => (string)$r['d_from'],
              'to' => (string)$r['d_to'], 'at' => (string)$r['at'], 'items' => is_array($d) ? $d : [],
              'extra' => json_decode((string)($r['extra'] ?? ''), true) ?: null];
  }
  return $out;
}
/* ---------- Trang sản phẩm Shopee (rv_sp) ----------
   Trang Shopee (tools/shopee-quet.js) tự rút gọn rồi gửi lên; ở đây chỉ còn
   việc ÉP KIỂU và CHẶN ĐỘ DÀI — không tin một con số hay một chuỗi nào tới
   từ trang web bên ngoài. Tiền đã là đồng (trang đã chia 100000).

     id, sid · n (tên) · shop · img, imgs (mã ảnh Shopee) · video
     sold ("300k+") · ra, rc (điểm, số đánh giá) · liked
     def    phân loại Shopee chọn sẵn: {n, pb (giá gốc), f (giá cuối Shopee hiện)}
     lines  các dòng của bảng "Chi tiết giá" cho phân loại đó:
            {k: sp|shop|platform|ads|other, lab, amt, min, pct, val, cap, code}
     models từng phân loại: {n, p (giá bán), pb (giá gốc), ok (còn hàng)}
     tiers  nhóm phân loại: {n, o:[…]}
     vouchers  voucher shop đang phát: {code, min, val, pct, cap, coin, start, end, used, lab}
               (start/end là giây Unix — voucher chưa tới ngày hoặc đã dùng hết thì
               app không tính vào giá cuối)
     tags   nhãn khuyến mãi ("Mua để nhận quà", "Flash Sale"…) */
function rvSpClean(array $x): ?array {
  $id = preg_replace('/\D/', '', (string)($x['id'] ?? ''));
  if ($id === '' || strlen($id) > 20) return null;
  $chu = fn($v, int $n) => mb_substr(trim((string)preg_replace('/\s+/u', ' ', is_scalar($v) ? (string)$v : '')), 0, $n, 'UTF-8');
  $tien = fn($v) => max(0, min(2000000000, (int)round(is_numeric($v) ? (float)$v : 0)));
  $anh = fn($v) => preg_match('/^[A-Za-z0-9._-]{8,80}$/', is_scalar($v) ? (string)$v : '') ? (string)$v : '';
  $mang = fn($v) => is_array($v) ? array_values($v) : [];
  $lines = [];
  foreach (array_slice($mang($x['lines'] ?? null), 0, 8) as $l) if (is_array($l))
    $lines[] = ['k' => in_array($l['k'] ?? '', ['sp', 'shop', 'platform', 'ads'], true) ? $l['k'] : 'other',
                'lab' => $chu($l['lab'] ?? '', 60), 'amt' => $tien($l['amt'] ?? 0), 'min' => $tien($l['min'] ?? 0),
                'pct' => max(0, min(100, round((float)(is_numeric($l['pct'] ?? null) ? $l['pct'] : 0), 1))),
                'val' => $tien($l['val'] ?? 0), 'cap' => $tien($l['cap'] ?? 0), 'code' => $chu($l['code'] ?? '', 40)];
  $models = [];
  foreach (array_slice($mang($x['models'] ?? null), 0, 80) as $m) if (is_array($m) && $chu($m['n'] ?? '', 120) !== '')
    $models[] = ['n' => $chu($m['n'], 120), 'p' => $tien($m['p'] ?? 0), 'pb' => $tien($m['pb'] ?? 0), 'ok' => !empty($m['ok'])];
  $tiers = [];
  foreach (array_slice($mang($x['tiers'] ?? null), 0, 3) as $t) if (is_array($t))
    $tiers[] = ['n' => $chu($t['n'] ?? '', 60),
                'o' => array_map(fn($o) => $chu($o, 80), array_slice($mang($t['o'] ?? null), 0, 60))];
  $vs = [];
  foreach (array_slice($mang($x['vouchers'] ?? null), 0, 12) as $v) if (is_array($v))
    $vs[] = ['code' => $chu($v['code'] ?? '', 40), 'min' => $tien($v['min'] ?? 0), 'val' => $tien($v['val'] ?? 0),
             'pct' => max(0, min(100, round((float)(is_numeric($v['pct'] ?? null) ? $v['pct'] : 0), 1))),
             'cap' => $tien($v['cap'] ?? 0), 'coin' => !empty($v['coin']),
             'start' => max(0, (int)($v['start'] ?? 0)),
             'end' => max(0, (int)($v['end'] ?? 0)), 'used' => max(0, min(100, (int)($v['used'] ?? 0))),
             'lab' => $chu($v['lab'] ?? '', 60)];
  $def = is_array($x['def'] ?? null) ? $x['def'] : [];
  return [
    'id' => $id, 'sid' => preg_replace('/\D/', '', (string)($x['sid'] ?? '')),
    'n' => $chu($x['n'] ?? '', 300), 'shop' => $chu($x['shop'] ?? '', 120),
    'img' => $anh($x['img'] ?? ''),
    'imgs' => array_values(array_filter(array_map($anh, array_slice($mang($x['imgs'] ?? null), 0, 12)))),
    'video' => !empty($x['video']), 'sold' => $chu($x['sold'] ?? '', 20),
    'ra' => round(max(0, min(5, (float)(is_numeric($x['ra'] ?? null) ? $x['ra'] : 0))), 2),
    'rc' => $tien($x['rc'] ?? 0), 'liked' => $tien($x['liked'] ?? 0),
    'def' => ['n' => $chu($def['n'] ?? '', 120), 'pb' => $tien($def['pb'] ?? 0), 'f' => $tien($def['f'] ?? 0)],
    'lines' => $lines, 'models' => $models, 'tiers' => $tiers, 'vouchers' => $vs,
    'tags' => array_values(array_filter(array_map(fn($t) => $chu($t, 40), array_slice($mang($x['tags'] ?? null), 0, 6)))),
    /* mô tả — rvSpSave() tách ra bảng rv_spdesc, không nằm lại trong rv_sp */
    'dimgs' => array_values(array_unique(array_filter(array_map($anh, array_slice($mang($x['dimgs'] ?? null), 0, 40))))),
    'desc' => rvMoTaSach($x['desc'] ?? ''),
  ];
}
/* Chữ mô tả: giữ xuống dòng (chủ đọc như trên Shopee), bỏ khoảng trắng thừa,
   tối đa hai dòng trống liền nhau, cắt 4000 ký tự. */
function rvMoTaSach($v): string {
  $t = str_replace(["\r\n", "\r"], "\n", is_scalar($v) ? (string)$v : '');
  $t = (string)preg_replace('/[^\S\n]+/u', ' ', $t);
  $t = (string)preg_replace('/ *\n */u', "\n", $t);
  $t = (string)preg_replace('/\n{3,}/u', "\n\n", $t);
  return mb_substr(trim($t), 0, 4000, 'UTF-8');
}
/* Mô tả mới nhất của một loạt sản phẩm: {mã: {date, dimgs, desc}} */
function rvDescs(array $ids): array {
  $pdo = db(); rvTables($pdo);
  $ids = array_slice(array_values(array_unique(array_filter(array_map(fn($i) => preg_replace('/\D/', '', (string)$i), $ids)))), 0, 80);
  if (!$ids) return [];
  $st = $pdo->prepare('SELECT item_id, date, data FROM rv_spdesc WHERE item_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
  $st->execute($ids);
  $out = [];
  foreach ($st->fetchAll() as $r) {
    $d = json_decode((string)$r['data'], true);
    if (is_array($d)) $out[(string)$r['item_id']] = ['date' => (string)$r['date'], 'dimgs' => $d['dimgs'] ?? [], 'desc' => $d['desc'] ?? ''];
  }
  return $out;
}
function rvSpSave(array $in): array {
  $pdo = db(); rvTables($pdo);
  return giuSo(function () use ($pdo, $in) {
    $x = is_array($in['item'] ?? null) ? rvSpClean($in['item']) : null;
    if (!$x) return ['error' => 'Gói gửi lên không có sản phẩm.'];
    if ($x['n'] === '' || (!$x['models'] && !$x['def']['f']))
      return ['error' => 'Sản phẩm ' . $x['id'] . ' không có tên, hoặc không có giá lẫn phân loại — trang chưa tải xong?'];
    $date = rvNgayQuet($in);
    /* Mô tả gần như không đổi, lại dài — giữ MỘT bản mới nhất ở rv_spdesc, khỏi
       nhân lên theo từng bản chụp (rival_shops tải cả chục bản chụp mỗi sản phẩm).
       Trang không có mô tả (Shopee đổi tên trường?) thì giữ nguyên bản cũ. */
    $mt = ['dimgs' => $x['dimgs'], 'desc' => $x['desc']];
    unset($x['dimgs'], $x['desc']);
    $x['nd'] = count($mt['dimgs']);
    if ($mt['dimgs'] || $mt['desc'] !== '')
      $pdo->prepare('INSERT INTO rv_spdesc (item_id, date, at, data) VALUES (?,?,?,?)
          ON CONFLICT(item_id) DO UPDATE SET date=excluded.date, at=excluded.at, data=excluded.data')
          ->execute([$x['id'], $date, gmdate('c'), json_encode($mt, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
    $pdo->prepare('INSERT INTO rv_sp (item_id, date, at, data) VALUES (?,?,?,?)
        ON CONFLICT(item_id, date) DO UPDATE SET at=excluded.at, data=excluded.data')
        ->execute([$x['id'], $date, gmdate('c'), json_encode($x, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
    /* Dọn bản chụp quá cũ của chính sản phẩm này — không thì bảng cứ phình mãi
       (vài trăm sản phẩm × mỗi tuần một lần × cả các ngày sale). */
    $pdo->prepare('DELETE FROM rv_sp WHERE item_id = ? AND date < ?')
        ->execute([$x['id'], (new DateTime($date))->modify('-' . RV_SP_GIU . ' days')->format('Y-m-d')]);
    return ['ok' => true, 'id' => $x['id'], 'date' => $date, 'models' => count($x['models']),
            'lines' => count($x['lines']), 'f' => $x['def']['f'], 'nd' => $x['nd'], 'desc' => mb_strlen($mt['desc'], 'UTF-8')];
  });
}
/* Những sản phẩm tác vụ cần mở trên Shopee: RV_SP_TOP sản phẩm đứng đầu ở lần
   quét gần nhất của từng từ khoá đang bật, cộng sản phẩm của shop mình trong
   top. `done` = hôm nay đã đọc rồi (chạy lại giữa chừng thì bỏ qua). */
function rvSpList(int $buMax = RV_SP_BU_MAX): array {
  $pdo = db(); rvTables($pdo);
  $mine = array_column($pdo->query('SELECT shop_id FROM rv_mine')->fetchAll(), 'shop_id');
  $nay = (new DateTime('now', new DateTimeZone(KH_TZ)))->format('Y-m-d');
  $out = []; $bu = [];
  $buThem = function (array $x, int $hang, string $nhan) use (&$bu) {
    $id = (string)($x['id'] ?? '');
    if ($id === '' || empty($x['url'])) return;
    if (!isset($bu[$id])) $bu[$id] = ['id' => $id, 'sid' => (string)($x['sid'] ?? ''), 'url' => (string)$x['url'],
                                      'shop' => (string)($x['shop'] ?? ''), 'kws' => [], 'hang' => $hang];
    $bu[$id]['hang'] = min($bu[$id]['hang'], $hang);
    if (!in_array($nhan, $bu[$id]['kws'], true)) $bu[$id]['kws'][] = $nhan;
  };
  foreach (rvKwList(false) as $k) {
    $st = $pdo->prepare('SELECT data FROM rv_scan WHERE kw_id = ? ORDER BY date DESC LIMIT 1');
    $st->execute([$k['id']]);
    $items = json_decode((string)$st->fetchColumn(), true);
    foreach ((is_array($items) ? $items : []) as $i => $x) {
      if ($i >= RV_SP_TOP && !in_array((string)($x['sid'] ?? ''), $mine, true)) { $buThem($x, $i, $k['kw']); continue; }
      $id = (string)($x['id'] ?? '');
      if ($id === '' || empty($x['url'])) continue;
      if (!isset($out[$id])) $out[$id] = ['id' => $id, 'sid' => (string)($x['sid'] ?? ''), 'url' => (string)$x['url'],
                                          'shop' => (string)($x['shop'] ?? ''), 'kws' => []];
      $out[$id]['kws'][] = $k['kw'];
    }
  }
  /* Gian hàng đối thủ: mọi sản phẩm bán chạy + sản phẩm mới lên kệ của lần quét gần nhất */
  foreach (rvShopScans(1) as $sh) {
    $s = $sh['scans'][0] ?? null;
    if (!$s) continue;
    $moiTu = (new DateTime($s['date']))->modify('-' . RV_SH_MOI_NGAY . ' days')->format('Y-m-d');
    foreach (array_merge($s['top'], array_filter($s['new'], fn($x) => ($x['created'] ?? '') >= $moiTu)) as $x) {
      $id = (string)($x['id'] ?? '');
      if ($id === '' || empty($x['url'])) continue;
      if (!isset($out[$id])) $out[$id] = ['id' => $id, 'sid' => (string)($x['sid'] ?? ''), 'url' => (string)$x['url'],
                                          'shop' => (string)($x['shop'] ?? ''), 'kws' => []];
      $nhan = 'Gian hàng: ' . $sh['name'];
      if (!in_array($nhan, $out[$id]['kws'], true)) $out[$id]['kws'][] = $nhan;
    }
  }
  /* …và RV_SP_TOP sản phẩm đầu của lần quét sâu gần nhất mỗi gian hàng */
  foreach (rvShopScans(1, 1) as $sh) {
    $dp = $sh['deep'][0] ?? null;
    if (!$dp) continue;
    foreach (array_slice($dp['items'], RV_SP_TOP) as $i => $x) $buThem($x, RV_SP_TOP + $i, 'Gian hàng: ' . $sh['name']);
    foreach (array_slice($dp['items'], 0, RV_SP_TOP) as $x) {
      $id = (string)($x['id'] ?? '');
      if ($id === '' || empty($x['url'])) continue;
      if (!isset($out[$id])) $out[$id] = ['id' => $id, 'sid' => (string)($x['sid'] ?? ''), 'url' => (string)$x['url'],
                                          'shop' => (string)($x['shop'] ?? ''), 'kws' => []];
      $nhan = 'Gian hàng: ' . $sh['name'];
      if (!in_array($nhan, $out[$id]['kws'], true)) $out[$id]['kws'][] = $nhan;
    }
  }
  /* đọc bổ sung — xem RV_SP_BU_NGAY */
  $bu = array_diff_key($bu, $out);
  $GLOBALS['rvSpBuCon'] = 0;
  if ($bu) {
    $cu = [];
    foreach (array_chunk(array_keys($bu), 300) as $lo) {
      $st = $pdo->prepare('SELECT item_id, MAX(date) d FROM rv_sp WHERE item_id IN (' . implode(',', array_fill(0, count($lo), '?')) . ') GROUP BY item_id');
      $st->execute(array_map('strval', $lo));
      foreach ($st->fetchAll() as $r) $cu[(string)$r['item_id']] = (string)$r['d'];
    }
    $han = (new DateTime($nay))->modify('-' . RV_SP_BU_NGAY . ' days')->format('Y-m-d');
    /* cái đã đọc bổ sung HÔM NAY vẫn giữ trong danh sách (done) và tính vào
       RV_SP_BU_MAX — chạy lại giữa chừng không kéo thêm 60 cái mới */
    $can = array_filter($bu, fn($x) => ($cu[$x['id']] ?? '') < $han || ($cu[$x['id']] ?? '') === $nay);
    $k = fn($x) => [($cu[$x['id']] ?? '') === $nay ? 0 : 1, isset($cu[$x['id']]) ? 1 : 0, $x['hang']];
    usort($can, fn($a, $b) => $k($a) <=> $k($b));
    $GLOBALS['rvSpBuCon'] = count(array_filter($can, fn($x) => ($cu[$x['id']] ?? '') !== $nay));
    foreach (array_slice($can, 0, max(0, min(500, $buMax))) as $x) { unset($x['hang']); $x['bu'] = true; $out[$x['id']] = $x; }
  }
  if ($out) {
    $st = $pdo->prepare('SELECT item_id FROM rv_sp WHERE date = ?');
    $st->execute([$nay]);
    $xong = array_flip(array_column($st->fetchAll(), 'item_id'));
    foreach ($out as $id => &$o) $o['done'] = isset($xong[$id]);
    unset($o);
  }
  return array_values($out);
}
/* Bản chụp trang Shopee của một loạt sản phẩm, mới nhất trước:
   {mã sản phẩm: [{date, …}, …]} */
function rvSps(array $ids, int $max = 8): array {
  $pdo = db(); rvTables($pdo);
  $ids = array_values(array_unique(array_filter(array_map(fn($i) => preg_replace('/\D/', '', (string)$i), $ids))));
  $out = [];
  foreach (array_chunk($ids, 200) as $lo) {
    /* Chỉ lấy $max bản mới nhất của MỖI sản phẩm ngay trong câu hỏi — không
       kéo cả năm bản chụp lên rồi mới bỏ bớt. */
    $st = $pdo->prepare('SELECT item_id, date, data FROM rv_sp WHERE item_id IN (' . implode(',', array_fill(0, count($lo), '?')) .
                        ') AND date IN (SELECT s2.date FROM rv_sp s2 WHERE s2.item_id = rv_sp.item_id ORDER BY s2.date DESC LIMIT ' . (int)$max .
                        ') ORDER BY date DESC');
    $st->execute($lo);
    foreach ($st->fetchAll() as $r) {
      $id = (string)$r['item_id'];
      $d = json_decode((string)$r['data'], true);
      if (is_array($d)) $out[$id][] = ['date' => (string)$r['date']] + $d;
    }
  }
  return $out;
}
/* Mã sản phẩm xuất hiện trong các bản chụp Metric của một từ khoá */
function rvScanIds(array $scans, int $lan = 8): array {
  $ids = [];
  foreach (array_slice($scans, 0, $lan) as $s) foreach ($s['items'] as $x) $ids[(string)($x['id'] ?? '')] = 1;
  return array_keys($ids);
}
/* ---------- Gian hàng đối thủ (rv_shop, rv_shscan) ----------
   Trang "Theo dõi đối thủ" của Metric (metric.vn/analytics/shop-tracking): chủ
   khai các gian hàng đối thủ ở đó, bấm Phân tích MỘT lần (1 lượt cho tất cả,
   kiểm ngày 13/11/2026: 7 gian hàng vẫn chỉ trừ 1 lượt) là Metric trả cho mỗi
   gian hàng: doanh số / lượt bán trong kỳ + kỳ liền trước, doanh số từng tuần,
   số sản phẩm, 5 sản phẩm bán chạy nhất và 5 sản phẩm mới lên kệ nhất.

   Danh sách gian hàng vì thế do Metric giữ — Hub chỉ chép lại cái được quét:
   thêm / bớt đối thủ thì làm trên Metric, lần quét sau Hub tự có.
   Một "nhóm" của Metric (rv_shop) có thể gồm vài gian hàng Shopee.

   Một bản chụp (rv_shscan.data):
     sum  {r, rp, o, op (doanh số, lượt bán kỳ này / kỳ liền trước), np (số sản phẩm),
           wk: [{f, t, v}] doanh số từng tuần trong kỳ}
     top  sản phẩm bán chạy, xếp theo doanh số kỳ giảm dần   (cùng khuôn rvItem)
     new  sản phẩm mới lên kệ, mới nhất trước */
const RV_SH_GIU = 10;          // mỗi danh sách giữ tối đa mấy sản phẩm của một gian hàng
const RV_SH_TAN = 7;           // bao nhiêu ngày quét gian hàng một lần
const RV_SH_MOI_NGAY = 45;     // sản phẩm lên kệ trong chừng này ngày thì đọc trang Shopee
/* Quét sâu: trang "Theo dõi đối thủ" của Metric chỉ trả 5 sản phẩm bán chạy mỗi
   gian hàng. Muốn nhiều hơn thì phân tích riêng từng gian hàng ở trang Phân
   tích, gõ link shop vào ô từ khoá: 1 lượt mỗi gian hàng, trả 20 sản phẩm một
   trang, lật trang 2, 3 KHÔNG tốn thêm lượt (kiểm 14/11/2026: 290 → 289 sau
   khi phân tích rồi lật sang trang 2 và 3). Giữ tối đa RV_SH_SAU sản phẩm.
   Tần suất chọn riêng cho từng gian hàng: 0 = không quét sâu. */
const RV_SH_SAU = 60;
const RV_SH_SAU_TAN = [0, 7, 14, 30];
const RV_SH_SAU_MD = 14;
function rvShopSave(array $in): array {
  $pdo = db(); rvTables($pdo);
  return giuSo(function () use ($pdo, $in) {
    $d = is_array($in['data'] ?? null) ? $in['data'] : [];
    $sum = is_array($d['summary'] ?? null) ? $d['summary'] : [];
    if (!$sum) return ['error' => 'Gói gửi lên không có gian hàng nào (thiếu summary).'];
    $ds = fn($k) => is_array($d[$k]['data'] ?? null) ? $d[$k]['data'] : [];
    $top = $ds('products_top_selling');
    /* Metric đặt tên không đều: xin "products_new_products", trả "products_new_product" */
    $moi = $ds('products_new_product') ?: $ds('products_new_products');
    $chu = fn($v, int $n) => mb_substr(trim((string)preg_replace('/\s+/u', ' ', is_scalar($v) ? (string)$v : '')), 0, $n, 'UTF-8');
    $so = fn($x, $k) => (int)round((float)(is_array($x) && is_numeric($x[$k] ?? null) ? $x[$k] : 0));
    $date = rvNgayQuet($in);
    $tu = rvNgay((string)($in['from'] ?? '')); $den = rvNgay((string)($in['to'] ?? ''));
    $ins = $pdo->prepare('INSERT INTO rv_shscan (shop_id, date, d_from, d_to, at, data) VALUES (?,?,?,?,?,?)
        ON CONFLICT(shop_id, date) DO UPDATE SET d_from=excluded.d_from, d_to=excluded.d_to, at=excluded.at, data=excluded.data');
    $insS = $pdo->prepare('INSERT INTO rv_shop (id, name, shops, created) VALUES (?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name, shops=excluded.shops');
    $xong = [];
    foreach (array_slice($sum, 0, 60) as $g) {
      if (!is_array($g)) continue;
      $gid = preg_replace('/[^A-Za-z0-9_-]/', '', (string)($g['id'] ?? $g['shop_group_tag'] ?? ''));
      if ($gid === '' || strlen($gid) > 40) continue;
      $shops = []; $ten = [];
      foreach (array_slice((array)($g['shops'] ?? []), 0, 10) as $x) {
        if (!is_array($x)) continue;
        $sid = preg_replace('/\D/', '', (string)($x['shop_platform_id'] ?? ''));
        if ($sid === '') continue;
        $img = (string)($x['shop_url_image'] ?? '');
        $shops[] = ['sid' => $sid, 'n' => $chu($x['shop_name'] ?? '', 120), 'user' => $chu($x['shop_username'] ?? '', 80),
                    'mall' => (int)($x['official_type'] ?? 0) === 1, 'img' => str_starts_with($img, 'https://') ? $img : ''];
        $ten[$sid] = $shops[count($shops) - 1]['n'];
      }
      if (!$shops) continue;
      $name = $chu($g['title'] ?? '', 120) ?: $shops[0]['n'];
      $loc = function (array $ps) use ($ten): array {
        $out = [];
        foreach ($ps as $p) {
          if (!is_array($p)) continue;
          $sid = preg_replace('/\D/', '', (string)(explode('__', (string)($p['shop_base_id'] ?? ''))[1] ?? ''));
          if (!isset($ten[$sid])) continue;
          if (trim((string)($p['shop_name'] ?? '')) === '') $p['shop_name'] = $ten[$sid];
          $x = rvItem($p);
          if ($x) $out[$x['id']] = $x;
        }
        return array_values($out);
      };
      $t = $loc($top); usort($t, fn($a, $b) => $b['r'] <=> $a['r']);
      $m = $loc($moi); usort($m, fn($a, $b) => strcmp($b['created'], $a['created']));
      $wk = [];
      foreach (array_slice((array)($g['revenue_by_time'] ?? []), 0, 16) as $w) if (is_array($w))
        $wk[] = ['f' => rvNgay((string)($w['start_date'] ?? '')), 't' => rvNgay((string)($w['end_date'] ?? '')), 'v' => $so($w, 'value')];
      $data = ['sum' => ['r' => $so($g, 'order_revenue_custom'), 'rp' => $so($g, 'order_revenue_custom_previous'),
                         'o' => $so($g, 'order_count_custom'), 'op' => $so($g, 'order_count_custom_previous'),
                         'np' => $so($g, 'total_products'), 'wk' => $wk],
               'top' => array_slice($t, 0, RV_SH_GIU), 'new' => array_slice($m, 0, RV_SH_GIU)];
      $insS->execute([$gid, $name, json_encode($shops, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), gmdate('c')]);
      $ins->execute([$gid, $date, $tu, $den, gmdate('c'), json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
      $xong[] = ['id' => $gid, 'name' => $name, 'r' => $data['sum']['r'], 'top' => count($data['top']), 'new' => count($data['new'])];
    }
    if (!$xong) return ['error' => 'Không đọc được gian hàng nào trong gói gửi lên.'];
    return ['ok' => true, 'date' => $date, 'from' => $tu, 'to' => $den, 'n' => count($xong), 'shops' => $xong];
  });
}
/* Mọi gian hàng kèm $max bản chụp mới nhất của từng cái (mới nhất trước), và
   $maxSau lần quét sâu mới nhất: deep = [{date, from, to, at, items, extra}] */
function rvShopScans(int $max = 12, int $maxSau = 8): array {
  $pdo = db(); rvTables($pdo);
  $out = [];
  $st = $pdo->prepare('SELECT date, d_from, d_to, at, data FROM rv_shscan WHERE shop_id = ? ORDER BY date DESC LIMIT ' . (int)$max);
  $stS = $pdo->prepare('SELECT date, d_from, d_to, at, data, extra FROM rv_shdeep WHERE shop_id = ? ORDER BY date DESC LIMIT ' . (int)$maxSau);
  foreach ($pdo->query('SELECT * FROM rv_shop ORDER BY created, id')->fetchAll() as $r) {
    $stS->execute([(string)$r['id']]);
    $deep = [];
    foreach ($stS->fetchAll() as $s) {
      $d = json_decode((string)$s['data'], true);
      if (!is_array($d)) continue;
      $deep[] = ['date' => (string)$s['date'], 'from' => (string)$s['d_from'], 'to' => (string)$s['d_to'], 'at' => (string)$s['at'],
                 'items' => $d, 'extra' => json_decode((string)($s['extra'] ?? ''), true) ?: null];
    }
    $st->execute([(string)$r['id']]);
    $scans = [];
    foreach ($st->fetchAll() as $s) {
      $d = json_decode((string)$s['data'], true);
      if (!is_array($d)) continue;
      $scans[] = ['date' => (string)$s['date'], 'from' => (string)$s['d_from'], 'to' => (string)$s['d_to'], 'at' => (string)$s['at'],
                  'sum' => is_array($d['sum'] ?? null) ? $d['sum'] : [],
                  'top' => is_array($d['top'] ?? null) ? $d['top'] : [], 'new' => is_array($d['new'] ?? null) ? $d['new'] : []];
    }
    $sh = json_decode((string)$r['shops'], true);
    $out[] = ['id' => (string)$r['id'], 'name' => (string)$r['name'], 'shops' => is_array($sh) ? $sh : [], 'scans' => $scans,
              'every' => rvShSauTan($r['every'] ?? RV_SH_SAU_MD), 'deep' => $deep];
  }
  return $out;
}
function rvShSauTan($v): int {
  return in_array((int)$v, RV_SH_SAU_TAN, true) ? (int)$v : RV_SH_SAU_MD;
}
/* Ghi một lần quét sâu của MỘT gian hàng (trang Phân tích, gõ link shop).
   Kết quả phải đúng là của gian hàng đó: mỗi câu tìm là link của một shop
   trong nhóm, và chỉ giữ sản phẩm của các shop đó. */
function rvShopDeepSave(array $in): array {
  $pdo = db(); rvTables($pdo);
  return giuSo(function () use ($pdo, $in) {
    $gid = (string)($in['shop_id'] ?? '');
    $st = $pdo->prepare('SELECT * FROM rv_shop WHERE id = ?');
    $st->execute([$gid]);
    $sh = $st->fetch();
    if (!$sh) return ['error' => 'Không thấy gian hàng này trong Hub — quét trang Theo dõi đối thủ (do:"shops") trước.'];
    $sids = array_column(json_decode((string)$sh['shops'], true) ?: [], 'sid');
    $qs = (array)($in['query'] ?? []);
    $qSid = [];
    foreach ($qs as $q) if (preg_match('~shopee\.vn/shop/(\d+)~', (string)$q, $m) || preg_match('~^\s*(\d{5,})\s*$~', (string)$q, $m)) $qSid[] = $m[1];
    sort($qSid); $muon = $sids; sort($muon);
    if (!$qs || count($qSid) !== count($qs) || array_diff($qSid, $muon))
      return ['error' => 'Kết quả gửi lên là của "' . implode(', ', array_map('strval', $qs)) . '", không phải link shop của "' . $sh['name'] .
                         '" (' . implode(', ', array_map(fn($x) => 'https://shopee.vn/shop/' . $x, $sids)) . ').'];
    $items = [];
    foreach ((array)($in['products'] ?? []) as $p) {
      $x = is_array($p) ? rvItem($p) : null;
      if ($x && in_array($x['sid'], $sids, true)) $items[$x['id']] = $x;
    }
    if (!$items) return ['error' => 'Không có sản phẩm nào của gian hàng này trong kết quả.'];
    $items = array_values($items);
    usort($items, fn($a, $b) => $b['r'] <=> $a['r']);
    $items = array_slice($items, 0, RV_SH_SAU);
    $date = rvNgayQuet($in);
    $tu = rvNgay((string)($in['from'] ?? '')); $den = rvNgay((string)($in['to'] ?? ''));
    $extra = rvExtra($in);
    $pdo->prepare('INSERT INTO rv_shdeep (shop_id, date, d_from, d_to, at, data, extra) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(shop_id, date) DO UPDATE SET d_from=excluded.d_from, d_to=excluded.d_to, at=excluded.at,
        data=excluded.data, extra=COALESCE(excluded.extra, rv_shdeep.extra)')
        ->execute([$gid, $date, $tu, $den, gmdate('c'), json_encode($items, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                   $extra ? json_encode($extra, JSON_UNESCAPED_UNICODE) : null]);
    return ['ok' => true, 'shop_id' => $gid, 'name' => (string)$sh['name'], 'date' => $date, 'from' => $tu, 'to' => $den,
            'n' => count($items), 'top' => mb_substr($items[0]['n'], 0, 50, 'UTF-8')];
  });
}
/* Tình hình quét gian hàng cho tác vụ: có mấy gian hàng, lần gần nhất, đã tới hạn chưa */
function rvShopHan(): array {
  $pdo = db(); rvTables($pdo);
  $n = (int)$pdo->query('SELECT COUNT(*) FROM rv_shop')->fetchColumn();
  $last = (string)($pdo->query('SELECT MAX(date) FROM rv_shscan')->fetchColumn() ?: '');
  $nay = (new DateTime('now', new DateTimeZone(KH_TZ)))->format('Y-m-d');
  [$due, $next] = rvKwHan($last, RV_SH_TAN, false, $nay);
  /* Từng gian hàng: link để gõ vào ô từ khoá, và lần quét sâu đã tới hạn chưa */
  $list = [];
  foreach ($pdo->query('SELECT s.*, (SELECT MAX(date) FROM rv_shdeep d WHERE d.shop_id = s.id) last FROM rv_shop s ORDER BY s.created, s.id')->fetchAll() as $r) {
    $every = rvShSauTan($r['every'] ?? RV_SH_SAU_MD);
    $l = (string)($r['last'] ?? '');
    [$d2, $n2] = $every ? rvKwHan($l, $every, false, $nay) : [false, ''];
    $list[] = ['id' => (string)$r['id'], 'name' => (string)$r['name'],
               'links' => array_map(fn($x) => 'https://shopee.vn/shop/' . $x['sid'], json_decode((string)$r['shops'], true) ?: []),
               'every' => $every, 'last' => $l, 'due' => $d2, 'next' => $n2];
  }
  return ['n' => $n, 'last' => $last, 'every' => RV_SH_TAN, 'due' => $due, 'next' => $next, 'list' => $list];
}
/* ⏰ NHẮC QUÉT ĐỐI THỦ (26/11/2026)

   Tác vụ quét hằng tuần có lúc không chạy (máy tắt, Chrome hồ sơ quét chưa mở…)
   mà không ai hay — 16/11 → 26/11 trôi qua mười ngày. Nên máy chủ tự nhìn lịch:
   có từ khoá / gian hàng tới hạn là dựng MỘT việc "Quét đối thủ" cho trang Hôm
   nay và Telegram (luồng Sản phẩm). Quét xong thì hết tới hạn, việc tự biến mất.
   Không có nút "xong" — xong nghĩa là đã quét. Hoãn được 4 / 12 giờ như việc khác.

   Hạn của việc = ngày tới hạn SỚM NHẤT trong số đang chờ (từ khoá chưa quét lần
   nào thì là hôm nay). id mang ngày đó, nên hoãn rồi vẫn giữ đúng một việc. */
function rvNhac(): array {
  $nay = (new DateTime('now', new DateTimeZone(KH_TZ)))->format('Y-m-d');
  $kws = array_values(array_filter(rvKwList(false), fn($k) => $k['due']));
  $sh = rvShopHan();
  $sau = array_values(array_filter($sh['list'], fn($x) => $x['due']));
  $hans = array_merge(array_map(fn($k) => $k['next'] ?: $nay, $kws),
                      $sh['due'] && $sh['n'] ? [$sh['next'] ?: $nay] : [],
                      array_map(fn($x) => $x['next'] ?: $nay, $sau));
  $luot = count($kws) + ($sh['due'] && $sh['n'] ? 1 : 0) + count($sau);
  $tasks = [];
  if ($hans) {
    sort($hans);
    $han = $hans[0];
    $dem = [];
    foreach (['main' => 'từ khoá chính', 'brand' => 'tên hãng', 'sp' => 'tên sản phẩm'] as $k => $t) {
      $n = count(array_filter($kws, fn($x) => $x['kind'] === $k));
      if ($n) $dem[] = $n . ' ' . $t;
    }
    if ($sh['due'] && $sh['n']) $dem[] = $sh['n'] . ' gian hàng';
    if ($sau) $dem[] = count($sau) . ' quét sâu';
    $cu = $kws ? array_reduce($kws, fn($a, $k) => $a === null || ($k['last'] ?: '0') < ($a['last'] ?: '0') ? $k : $a) : null;
    $tasks[] = [
      'id' => 'rvscan_' . $han, 'feed' => 'prod', 'due' => $han, 'icon' => '🎯',
      'title' => 'Quét đối thủ: ' . count($kws) . ' từ khoá' . ($sh['due'] && $sh['n'] ? ' + gian hàng' : '') . ' đã tới hạn',
      'sub' => implode(' · ', $dem) . ' · tốn khoảng ' . $luot . ' lượt Metric'
             . ($cu ? ' · lâu nhất: "' . $cu['kw'] . '" ' . ($cu['last'] ? '(quét ' . substr($cu['last'], 8, 2) . '/' . substr($cu['last'], 5, 2) . ')' : '(chưa quét lần nào)') : ''),
      'ref' => ['kind' => 'rvlich'], 'rv' => true];
  }
  return ['tasks' => $tasks, 'luot' => $luot, 'shops' => $sh];
}
function rvNhacTasks(): array { return rvNhac()['tasks']; }
function rvShopIds(array $shops, int $lan = 6): array {
  $ids = [];
  foreach ($shops as $sh) {
    foreach (array_slice($sh['scans'], 0, $lan) as $s)
      foreach (array_merge($s['top'], $s['new']) as $x) $ids[(string)($x['id'] ?? '')] = 1;
    foreach (array_slice($sh['deep'] ?? [], 0, 2) as $s)
      foreach ($s['items'] as $x) $ids[(string)($x['id'] ?? '')] = 1;
  }
  return array_keys($ids);
}
/* Vé quét: tác vụ đổi token thiết bị lấy một vé ngắn hạn, rồi trang Metric
   dùng vé đó để gửi kết quả. Token thật vì thế không bao giờ phải đi qua
   trang web của bên thứ ba. */
function rvTicketNew(): string {
  $t = bin2hex(random_bytes(20));
  kvSet('rv_ticket', ['hash' => hash('sha256', $t), 'exp' => time() + RV_TICKET_GIO * 3600]);
  return $t;
}
function rvTicketOk(string $t): bool {
  $v = kvGet('rv_ticket', null);
  return is_array($v) && strlen($t) >= 32 && (int)($v['exp'] ?? 0) > time()
      && hash_equals((string)($v['hash'] ?? ''), hash('sha256', $t));
}

/* ============================================================
   🛡 LỊCH SỬ SỬA CỦA NHÂN VIÊN (10/12/2026)

   Nhân viên đã không xoá được gì (chặn ở push). Nhưng "sửa" thì vẫn phá được:
   xoá trắng tên, giá, chính sách của một bảng là xong. Nên mỗi lần một tài
   khoản NHÂN VIÊN ghi đè lên một dòng đang có, máy chủ chép bản CŨ vào
   items_rev trước. Chủ xem ở Cài đặt → 🛡 Thay đổi của nhân viên và bấm hoàn
   tác — từng mục, hay mọi thay đổi của một người trong một ngày.

   - Gộp: cùng người sửa cùng một dòng trong REV_GOP_PHUT phút thì chỉ giữ bản
     trước lần sửa đầu (gõ từng chữ không đẻ ra trăm bản).
   - Giữ REV_KEEP_DAYS ngày rồi tự dọn.
   - Sửa hàng loạt: một người đè lên ≥ REV_BAO_SO mục trong 30 phút thì nhắn
     Telegram cho chủ (luồng Sản phẩm), mỗi người tối đa một tin / giờ.
   - Chủ sửa thì không chép (chủ không phải đối tượng cần đề phòng), trừ lúc
     hoàn tác: bản đang có được chép lại để hoàn tác nhầm còn đường quay về.
   ============================================================ */
const REV_KEEP_DAYS = 90;
const REV_GOP_PHUT  = 15;
const REV_BAO_SO    = 40;
function revTables(PDO $p): void {
  $p->exec('CREATE TABLE IF NOT EXISTS items_rev (id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL, item_id TEXT NOT NULL, data TEXT, updated_at TEXT, deleted INTEGER NOT NULL DEFAULT 0,
      by_id TEXT, by_name TEXT, at TEXT NOT NULL, lam TEXT NOT NULL DEFAULT \'sua\', undone INTEGER NOT NULL DEFAULT 0)');
  $p->exec('CREATE INDEX IF NOT EXISTS items_rev_at ON items_rev(at)');
  $p->exec('CREATE INDEX IF NOT EXISTS items_rev_item ON items_rev(kind, item_id)');
}
/* Giờ cùng khuôn với new Date().toISOString() — app trộn bản ghi bằng so sánh chuỗi */
function revIso(float $t = 0): string {
  $t = $t ?: microtime(true);
  return gmdate('Y-m-d\TH:i:s', (int)$t) . sprintf('.%03dZ', (int)(($t - floor($t)) * 1000));
}
/* Chép bản cũ của một dòng trước khi nhân viên ghi đè. $old = [data, updated_at, deleted] */
function revSave(PDO $p, array $u, string $kind, string $id, array $old, string $lam = 'sua'): bool {
  $by = (string)($u['id'] ?? '');
  if ($lam === 'sua' || $lam === 'xoa') {
    $st = $p->prepare('SELECT 1 FROM items_rev WHERE kind = ? AND item_id = ? AND by_id = ? AND undone = 0 AND at > ? LIMIT 1');
    $st->execute([$kind, $id, $by, revIso(microtime(true) - REV_GOP_PHUT * 60)]);
    if ($st->fetch()) return false;
  }
  $p->prepare('INSERT INTO items_rev (kind, item_id, data, updated_at, deleted, by_id, by_name, at, lam) VALUES (?,?,?,?,?,?,?,?,?)')
    ->execute([$kind, $id, (string)$old['data'], (string)$old['updated_at'], (int)$old['deleted'], $by,
               mb_substr((string)($u['name'] ?? ''), 0, 60, 'UTF-8'), revIso(), $lam]);
  return true;
}
/* Tên hiện ra cho một dòng: thử lần lượt các trường hay dùng làm tên */
function revTen($d): string {
  if (!is_array($d)) return '';
  foreach (['name', 'title', 'cap', 'kw', 'text', 'note', 'code'] as $k)
    if (isset($d[$k]) && is_string($d[$k]) && trim($d[$k]) !== '') return mb_substr(trim($d[$k]), 0, 80, 'UTF-8');
  return '';
}
/* Các trường khác nhau giữa hai bản (bỏ qua dấu giờ / người sửa) */
function revKhac($a, $b): array {
  $a = is_array($a) ? $a : []; $b = is_array($b) ? $b : [];
  $out = [];
  foreach (array_unique(array_merge(array_keys($a), array_keys($b))) as $k) {
    if (in_array($k, ['updatedAt', 'by', 'id', 'deleted'], true)) continue;   // xoá hay không: xét theo cột deleted
    if (json_encode($a[$k] ?? null) !== json_encode($b[$k] ?? null)) $out[] = (string)$k;
  }
  return $out;
}
/* Sau một lượt push của nhân viên: dọn bản quá hạn (thỉnh thoảng) và báo chủ nếu sửa hàng loạt */
function revSau(PDO $p, array $u, int $moi): void {
  if (mt_rand(1, 50) === 1)
    $p->prepare('DELETE FROM items_rev WHERE at < ?')->execute([revIso(microtime(true) - REV_KEEP_DAYS * 86400)]);
  if ($moi <= 0) return;
  $by = (string)($u['id'] ?? '');
  $st = $p->prepare("SELECT COUNT(DISTINCT kind || '|' || item_id) n FROM items_rev WHERE by_id = ? AND undone = 0 AND lam IN ('sua','xoa') AND at > ?");
  $st->execute([$by, revIso(microtime(true) - 1800)]);
  $n = (int)$st->fetch()['n'];
  if ($n < REV_BAO_SO) return;
  $bao = giuSo(function () use ($by, $u, $n) {
    $k = 'rev_bao_' . $by;
    if ((int)kvGet($k, 0) > time() - 3600) return false;
    kvSet($k, time());
    /* 🩺 trang Hôm nay của chủ cũng báo (ttDanhSach) — Telegram chưa cài thì đây là nơi duy nhất */
    kvSet('rev_canh', ['at' => gmdate('Y-m-d\TH:i:s\Z'), 'by' => mb_substr((string)($u['name'] ?? ''), 0, 60, 'UTF-8'), 'n' => $n]);
    return true;
  });
  if (!$bao) return;
  try {
    $c = tgConfig();
    if ($c['token'] === '') return;
    [$chat, $topic] = tgTarget($c, 'prod');
    if ($chat === '') return;
    tgSend($c['token'], $chat, '🛡 <b>' . tgEsc($u['name'] ?? 'Một nhân viên') . '</b> vừa sửa <b>' . $n
      . "</b> mục trong 30 phút.\nNếu không phải bạn giao việc này, mở Marketing Hub → Cài đặt → "
      . '<b>Thay đổi của nhân viên</b> để xem và hoàn tác. Khoá tài khoản ở mục Người dùng.', $topic);
  } catch (Throwable $e) { /* không gửi được thì thôi — bản cũ vẫn nằm trong items_rev */ }
}
/* Danh sách cho chủ: $days ngày gần nhất, mới nhất trước */
function revList(int $days): array {
  $p = db(); revTables($p);
  $st = $p->prepare('SELECT r.id, r.kind, r.item_id, r.data, r.deleted, r.by_name, r.at, r.lam, r.undone,
      i.data cur, i.deleted cur_del, i.updated_at cur_up
      FROM items_rev r LEFT JOIN items i ON i.kind = r.kind AND i.item_id = r.item_id
      WHERE r.at >= ? ORDER BY r.at DESC LIMIT 800');
  $st->execute([revIso(microtime(true) - max(1, min(REV_KEEP_DAYS, $days)) * 86400)]);
  $out = [];
  foreach ($st->fetchAll() as $r) {
    $o = json_decode((string)$r['data'], true); $c = json_decode((string)$r['cur'], true);
    $khac = revKhac($o, $c);
    $out[] = ['id' => (int)$r['id'], 'kind' => $r['kind'], 'item' => $r['item_id'], 'by' => $r['by_name'],
              'at' => $r['at'], 'lam' => $r['lam'], 'undone' => (bool)$r['undone'],
              'ten' => revTen($c) ?: revTen($o), 'tenCu' => revTen($o),
              'xoa' => (bool)$r['cur_del'] && !$r['deleted'],
              'khac' => array_slice($khac, 0, 10), 'giong' => !$khac && (bool)$r['cur_del'] === (bool)$r['deleted']];
  }
  return $out;
}
/* Một bản cũ + bản đang có, để chủ so trước khi hoàn tác */
function revGet(int $id): ?array {
  $p = db(); revTables($p);
  $st = $p->prepare('SELECT r.*, i.data cur, i.deleted cur_del FROM items_rev r
      LEFT JOIN items i ON i.kind = r.kind AND i.item_id = r.item_id WHERE r.id = ?');
  $st->execute([$id]);
  $r = $st->fetch();
  if (!$r) return null;
  return ['id' => (int)$r['id'], 'kind' => $r['kind'], 'item' => $r['item_id'], 'by' => $r['by_name'], 'at' => $r['at'],
          'cu' => json_decode((string)$r['data'], true), 'cuXoa' => (bool)$r['deleted'],
          'nay' => json_decode((string)$r['cur'], true), 'nayXoa' => (bool)$r['cur_del']];
}
/* Hoàn tác: mỗi dòng về bản CŨ NHẤT trong số được chọn (= trước lần sửa đầu).
   Bản đang có được chép lại (lam 'hoantac') để còn quay về nếu bấm nhầm. */
function revUndo(array $ids, array $owner): int {
  $p = db(); revTables($p);
  $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
  if (!$ids) return 0;
  $in = implode(',', array_fill(0, count($ids), '?'));
  return giuSo(function () use ($p, $ids, $in, $owner) {
    $st = $p->prepare("SELECT * FROM items_rev WHERE id IN ($in) ORDER BY at ASC, id ASC");
    $st->execute($ids);
    $first = [];
    foreach ($st->fetchAll() as $r) { $k = $r['kind'] . '|' . $r['item_id']; if (!isset($first[$k])) $first[$k] = $r; }
    $n = 0;
    foreach ($first as $r) {
      $cur = $p->prepare('SELECT data, updated_at, deleted FROM items WHERE kind = ? AND item_id = ?');
      $cur->execute([$r['kind'], $r['item_id']]);
      $c = $cur->fetch();
      if ($c) revSave($p, $owner, $r['kind'], $r['item_id'], $c, 'hoantac');
      $now = isoSau($c ? (string)$c['updated_at'] : '');
      $d = json_decode((string)$r['data'], true);
      if (is_array($d)) { $d['updatedAt'] = $now; $d['by'] = 'owner'; $d['deleted'] = (bool)$r['deleted']; }
      $json = json_encode($d, JSON_UNESCAPED_UNICODE);
      if ($c) $p->prepare('UPDATE items SET data = ?, updated_at = ?, deleted = ? WHERE kind = ? AND item_id = ?')
                ->execute([$json, $now, (int)$r['deleted'], $r['kind'], $r['item_id']]);
      else    $p->prepare('INSERT INTO items (kind, item_id, data, updated_at, deleted) VALUES (?,?,?,?,?)')
                ->execute([$r['kind'], $r['item_id'], $json, $now, (int)$r['deleted']]);
      $n++;
    }
    $p->prepare("UPDATE items_rev SET undone = 1 WHERE id IN ($in)")->execute($ids);
    return $n;
  });
}

/* ============================================================
   ẢNH CỦA BẢNG XÂY DỰNG SẢN PHẨM

   Ảnh nhân viên tải lên (ảnh bìa nháp, ảnh phụ, ảnh mô tả). Nằm trong một
   file SQLite RIÊNG cạnh file dữ liệu chính — để file chính không phình lên
   vài trăm MB, sao lưu / kéo đồng bộ vẫn nhẹ như cũ.

   Trình duyệt đã thu ảnh về cạnh dài ≤ 1600px và nén JPEG trước khi gửi, nên
   ở đây chỉ còn việc kiểm: đúng là ảnh (JPEG/PNG/WEBP theo mấy byte đầu), không
   quá IMG_MAX byte. Không tin đuôi file, không tin kiểu MIME trình duyệt khai.
   Thông tin ảnh (thuộc bảng nào, vị trí, duyệt chưa) nằm ở bộ `bimgs` đồng bộ
   như mọi bản ghi khác; ở đây chỉ giữ chính cái ảnh.
   ============================================================ */
const IMG_MAX = 3 * 1024 * 1024;
function imgDb(): PDO {
  static $p = null;
  if ($p) return $p;
  global $DB_FILE;
  db();                                     // dựng thư mục + .htaccess chặn tải nếu chưa có
  $p = new PDO('sqlite:' . dirname($DB_FILE) . '/kolhub-img.sqlite', null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
  $p->exec('CREATE TABLE IF NOT EXISTS img (id TEXT PRIMARY KEY, build TEXT, mime TEXT, w INTEGER, h INTEGER,
      size INTEGER, data BLOB, by_name TEXT, at TEXT)');
  return $p;
}
function imgMime(string $b): string {
  if (strncmp($b, "\xFF\xD8\xFF", 3) === 0) return 'image/jpeg';
  if (strncmp($b, "\x89PNG\r\n\x1A\n", 8) === 0) return 'image/png';
  if (strncmp($b, 'RIFF', 4) === 0 && substr($b, 8, 4) === 'WEBP') return 'image/webp';
  return '';
}
/* Trả ['id'=>…] hoặc ['error'=>…] */
function imgSave(string $build, string $dataUrl, string $byName): array {
  $build = preg_replace('/[^A-Za-z0-9_-]/', '', $build);
  if ($build === '') return ['error' => 'Thiếu bảng xây dựng.'];
  $b64 = preg_replace('~^data:[^,]*,~', '', $dataUrl);
  $bin = base64_decode((string)$b64, true);
  if ($bin === false || $bin === '') return ['error' => 'Không đọc được ảnh.'];
  if (strlen($bin) > IMG_MAX) return ['error' => 'Ảnh quá nặng (' . round(strlen($bin) / 1048576, 1) . ' MB, tối đa 3 MB).'];
  $mime = imgMime($bin);
  if ($mime === '') return ['error' => 'File này không phải ảnh JPEG, PNG hay WEBP.'];
  $w = $h = 0;
  if (function_exists('getimagesizefromstring')) {
    $sz = @getimagesizefromstring($bin);
    if (!$sz) return ['error' => 'Ảnh hỏng, không đọc được kích thước.'];
    [$w, $h] = $sz;
  }
  $id = 'im' . bin2hex(random_bytes(8));
  $st = imgDb()->prepare('INSERT INTO img (id, build, mime, w, h, size, data, by_name, at) VALUES (?,?,?,?,?,?,?,?,?)');
  $st->bindValue(1, $id); $st->bindValue(2, $build); $st->bindValue(3, $mime);
  $st->bindValue(4, (int)$w, PDO::PARAM_INT); $st->bindValue(5, (int)$h, PDO::PARAM_INT);
  $st->bindValue(6, strlen($bin), PDO::PARAM_INT); $st->bindValue(7, $bin, PDO::PARAM_LOB);
  $st->bindValue(8, mb_substr($byName, 0, 60, 'UTF-8')); $st->bindValue(9, gmdate('c'));
  $st->execute();
  return ['id' => $id, 'w' => (int)$w, 'h' => (int)$h, 'size' => strlen($bin), 'mime' => $mime];
}
function imgGet(string $id): ?array {
  $st = imgDb()->prepare('SELECT mime, data FROM img WHERE id = ?');
  $st->execute([$id]);
  return $st->fetch() ?: null;
}
function imgDel(string $id): void {
  imgDb()->prepare('DELETE FROM img WHERE id = ?')->execute([$id]);
}

/* ============================================================
   BOT ROAS THEO GIỜ (api/bot.php) — mục Báo cáo Ads → Bot giờ

   Bot chạy trên VPS riêng (trình duyệt ngầm đăng nhập Kênh Người Bán), tới
   giờ thì nâng/hạ ROAS mục tiêu của vài chiến dịch. Hub chỉ là nơi XEM và
   nơi BẤM DỪNG: bot gửi lên trạng thái từng chiến dịch, nhật ký từng lần
   chỉnh, số quảng cáo theo giờ, và bản đơn hàng đã cộng sẵn theo tháng
   (đổ thẳng vào mục Khung giờ có sẵn). Mỗi lần gửi, Hub trả lại cờ dừng.

   Lịch Đẩy/Giữ/Siết và các luật (sàn, bước %) nằm ở bot — Hub hiển thị
   đúng bản bot gửi lên chứ không tự tính, để không có hai nơi giữ luật.
   Bảng chỉ ở máy chủ, không đồng bộ xuống trình duyệt.
   ============================================================ */
const BOT_LOG_MAX = 5000;     // giữ bấy nhiêu dòng nhật ký gần nhất
const BOT_HOUR_KEEP = 400;    // ngày

function botTables(PDO $pdo): void {
  $pdo->exec('CREATE TABLE IF NOT EXISTS bot_camp (shop TEXT NOT NULL, cid TEXT NOT NULL, data TEXT NOT NULL,
      at TEXT NOT NULL, PRIMARY KEY (shop, cid));
    CREATE TABLE IF NOT EXISTS bot_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL,
      shop TEXT NOT NULL, cid TEXT NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bot_hour (shop TEXT NOT NULL, date TEXT NOT NULL, hour INTEGER NOT NULL,
      cost INTEGER NOT NULL DEFAULT 0, gmv INTEGER NOT NULL DEFAULT 0, orders INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (shop, date, hour));
    CREATE TABLE IF NOT EXISTS bot_ad (shop TEXT NOT NULL, cid TEXT NOT NULL, data TEXT NOT NULL,
      at TEXT NOT NULL, PRIMARY KEY (shop, cid));');
}
function botCfg(): array {
  $c = kvGet('bot_cfg', []);
  if (!is_array($c)) $c = [];
  $off = $c['off'] ?? [];
  $san = [];
  foreach ((is_array($c['san'] ?? null) ? $c['san'] : []) as $k => $v)
    if (is_numeric($v) && $v > 0) $san[(string)$k] = round((float)$v, 1);
  $live = [];
  foreach ((is_array($c['live'] ?? null) ? $c['live'] : []) as $k => $v) $live[(string)$k] = !empty($v);
  /* 1.19: hs["shop|cid"] = hệ số Giữ riêng (mặc định 1,2 ở bot); ct["shop|cid"] = ROAS chuẩn chủ tự đặt */
  $hs = []; $ct = [];
  foreach ((is_array($c['hs'] ?? null) ? $c['hs'] : []) as $k => $v) if (is_numeric($v) && $v > 0) $hs[(string)$k] = round((float)$v, 2);
  foreach ((is_array($c['ct'] ?? null) ? $c['ct'] : []) as $k => $v) if (is_numeric($v) && $v > 0) $ct[(string)$k] = round((float)$v, 1);
  /* 1.20: dy["shop|cid"] = mức Đẩy riêng (% hạ mục tiêu ở khung Đẩy, 0–30; 0 = không Đẩy); không có = mặc định 10% ở bot */
  $dy = [];
  foreach ((is_array($c['dy'] ?? null) ? $c['dy'] : []) as $k => $v) if (is_numeric($v) && $v >= 0 && $v <= 30) $dy[(string)$k] = round((float)$v, 1);
  /* pick["shop|cid"] = {on, by, at, title}: chủ chọn trên Hub chiến dịch nào bot quản (on) / thôi quản (!on).
     Không có trong pick = theo config.json trên VPS. */
  $pick = [];
  foreach ((is_array($c['pick'] ?? null) ? $c['pick'] : []) as $k => $v)
    if (is_array($v)) $pick[(string)$k] = ['on' => !empty($v['on']), 'by' => (string)($v['by'] ?? ''),
                                           'at' => (string)($v['at'] ?? ''), 'title' => (string)($v['title'] ?? '')];
  /* dn["shop|cid"] = {on, by, at}: lệnh bật/tắt Đẩy Nhanh, bot làm một lần cho mỗi `at` */
  $dn = [];
  foreach ((is_array($c['dn'] ?? null) ? $c['dn'] : []) as $k => $v)
    if (is_array($v)) $dn[(string)$k] = ['on' => !empty($v['on']), 'by' => (string)($v['by'] ?? ''), 'at' => (string)($v['at'] ?? '')];
  return ['paused' => !empty($c['paused']), 'off' => is_array($off) ? $off : [], 'san' => $san, 'live' => $live, 'hs' => $hs, 'ct' => $ct, 'dy' => $dy,
          'pick' => $pick, 'dn' => $dn, 'by' => (string)($c['by'] ?? ''), 'at' => (string)($c['at'] ?? '')];
}
/* Bản trả ra ngoài: off rỗng vẫn phải là {} (json_encode mảng rỗng ra []) */
function botCfgOut(?array $c = null): array {
  $c = $c ?? botCfg();
  $c['off'] = (object)$c['off'];
  $c['san'] = (object)($c['san'] ?? []);
  $c['live'] = (object)($c['live'] ?? []);
  $c['hs'] = (object)($c['hs'] ?? []);
  $c['ct'] = (object)($c['ct'] ?? []);
  $c['dy'] = (object)($c['dy'] ?? []);
  $c['pick'] = (object)($c['pick'] ?? []);
  $c['dn'] = (object)($c['dn'] ?? []);
  return $c;
}
function botTxt($v, int $n = 200): string { return mb_substr(trim((string)$v), 0, $n, 'UTF-8'); }
function botNum($v): ?float { return is_numeric($v) ? round((float)$v, 4) : null; }

/* Một bản đơn hàng đã cộng sẵn cho một tháng — cùng khuôn ShopeeOrders.parse()
   ở js/shopee.js, ghi đè bản cùng gian hàng + tháng như lúc nạp tay. */
function botOstat(string $shop, array $r): array {
  $ym = (string)($r['ym'] ?? '');
  if (!preg_match('/^\d{4}-\d{2}$/', $ym)) return ['error' => 'Thiếu tháng (ym).'];
  $gio = $r['gio'] ?? null; $thu = $r['thu'] ?? null;
  if (!is_array($gio) || count($gio) !== 24 || !is_array($thu) || count($thu) !== 7) return ['error' => 'gio phải 24 ô, thu phải 7 ô.'];
  $int = fn($v) => (int)round((float)$v);
  $rec = ['ym' => $ym, 'from' => botTxt($r['from'] ?? '', 10), 'to' => botTxt($r['to'] ?? '', 10),
          'orders' => $int($r['orders'] ?? 0), 'units' => $int($r['units'] ?? 0), 'gmv' => $int($r['gmv'] ?? 0),
          'huyOrders' => $int($r['huyOrders'] ?? 0), 'huyGmv' => $int($r['huyGmv'] ?? 0), 'spTong' => $int($r['spTong'] ?? 0),
          'gio' => array_map(fn($g) => ['orders' => $int($g['orders'] ?? 0), 'units' => $int($g['units'] ?? 0),
                                        'gmv' => $int($g['gmv'] ?? 0), 'huy' => $int($g['huy'] ?? 0)], array_values($gio)),
          'thu' => array_map(fn($g) => ['orders' => $int($g['orders'] ?? 0), 'gmv' => $int($g['gmv'] ?? 0)], array_values($thu)),
          'sp' => []];
  foreach (array_slice(is_array($r['sp'] ?? null) ? $r['sp'] : [], 0, 25) as $x) {
    $g = is_array($x['gio'] ?? null) && count($x['gio']) === 24 ? array_map($int, array_values($x['gio'])) : array_fill(0, 24, 0);
    $rec['sp'][] = ['name' => botTxt($x['name'] ?? '', 255), 'sku' => botTxt($x['sku'] ?? '', 80),
                    'units' => $int($x['units'] ?? 0), 'gmv' => $int($x['gmv'] ?? 0), 'gio' => $g];
  }
  $sid = giuSo(function () use ($shop, $ym, $rec) {
    $sid = ingShopId($shop, 'tự tạo khi bot ROAS gửi số');
    $rec['shopId'] = $sid;
    $co = null;
    foreach (ingItems('orderstats') as $o) if (($o['shopId'] ?? '') === $sid && ($o['ym'] ?? '') === $ym) { $co = $o; break; }
    $id = $co ? (string)$co['id'] : 'os' . base_convert((string)time(), 10, 36) . bin2hex(random_bytes(3));
    ingItemSave('orderstats', $id, $rec, (bool)$co);
    return $sid;
  });
  return ['ok' => true, 'ym' => $ym, 'shopId' => $sid];
}

/* Nhận gói từ bot. Trả về kết quả + cấu hình hiện tại (cờ dừng) */
function botSave(array $in): array {
  $pdo = db(); botTables($pdo);
  $now = gmdate('Y-m-d\TH:i:s\Z');
  $do = (string)($in['do'] ?? '');
  $r = ['ok' => true];

  if ($do === 'state') {
    $ins = $pdo->prepare('INSERT INTO bot_camp (shop, cid, data, at) VALUES (?,?,?,?)
        ON CONFLICT(shop, cid) DO UPDATE SET data = excluded.data, at = excluded.at');
    $n = 0; $giu = [];
    $pdo->beginTransaction();            // thêm, sửa, bỏ bớt vào một lượt: không ai đọc phải nửa cũ nửa mới
    foreach (array_slice(is_array($in['camps'] ?? null) ? $in['camps'] : [], 0, 100) as $c) {
      $shop = botTxt($c['shop'] ?? '', 120); $cid = botTxt($c['cid'] ?? '', 40);
      if ($shop === '' || $cid === '') continue;
      $plan = is_array($c['plan'] ?? null) && count($c['plan']) === 24
        ? array_map(fn($m) => in_array($m, ['day', 'giu', 'siet', 'nhe'], true) ? $m : 'giu', array_values($c['plan'])) : null;
      $d = ['title' => botTxt($c['title'] ?? '', 255), 'managed' => !empty($c['managed']),
            'base' => botNum($c['base'] ?? null), 'floor' => botNum($c['floor'] ?? null), 'cur' => botNum($c['cur'] ?? null),
            'std' => botNum($c['std'] ?? null), 'stepUp' => botNum($c['stepUp'] ?? null), 'stepDown' => botNum($c['stepDown'] ?? null),
            'mode' => botTxt($c['mode'] ?? '', 10), 'roas' => botNum($c['roas'] ?? null),
            'cost' => botNum($c['cost'] ?? null), 'gmv' => botNum($c['gmv'] ?? null), 'budget' => botNum($c['budget'] ?? null),
            'boost' => !empty($c['boost']), 'next' => botTxt($c['next'] ?? '', 60), 'note' => botTxt($c['note'] ?? '', 300),
            'plan' => $plan, 'bien' => botNum($c['bien'] ?? null), 'floorT' => botNum($c['floorT'] ?? null), 'bienSP' => botNum($c['bienSP'] ?? null), 'live' => array_key_exists('live', $c) ? !empty($c['live']) : null,
            'sanSrc' => botTxt($c['sanSrc'] ?? '', 8), 'heSoGiu' => botNum($c['heSoGiu'] ?? null), 'kDN' => botNum($c['kDN'] ?? null), 'som' => botNum($c['som'] ?? null), 'thu' => botNum($c['thu'] ?? null),
            'heSoRieng' => !empty($c['heSoRieng']), 'nguon' => botTxt($c['nguon'] ?? '', 8), 'ghiChuan' => botTxt($c['ghiChuan'] ?? '', 160),
            'thang' => array_map(fn($t) => ['m' => botTxt($t['m'] ?? '', 7), 'c' => botNum($t['c'] ?? null), 'g' => botNum($t['g'] ?? null),
                         'o' => botNum($t['o'] ?? null), 'd' => botNum($t['d'] ?? null), 'r' => botNum($t['r'] ?? null), 'chuan' => botNum($t['chuan'] ?? null),
                         'nguon' => botTxt($t['nguon'] ?? '', 8), 'hs' => botNum($t['hs'] ?? null),
                         'bg' => is_array($t['bg'] ?? null) ? array_map('botNum', array_intersect_key($t['bg'], array_flip(['c', 'g', 'o', 'd', 'giu', 'mt', 'r', 'nen']))) : null],
                       array_values(array_filter(array_slice(is_array($c['thang'] ?? null) ? $c['thang'] : [], -13), 'is_array'))),
            'dyRieng' => !empty($c['dyRieng']),
            'dg' => is_array($c['dg'] ?? null) ? array_merge(array_map('botNum', array_intersect_key($c['dg'], array_flip(['d', 'c', 'o', 'giu', 'mt', 'thuc', 'tho', 'nen', 'hs', 'giuNen']))),
                     ['tt' => botTxt($c['dg']['tt'] ?? '', 6), 'm' => botTxt($c['dg']['m'] ?? '', 7), 'ghi' => botTxt($c['dg']['ghi'] ?? '', 200),
                      'tam' => !empty($c['dg']['tam']), 'vuot' => !empty($c['dg']['vuot'])]) : null,
            'xk' => botTxt($c['xk'] ?? '', 12), 'nsGoc' => botNum($c['nsGoc'] ?? null), 'nsLan' => botNum($c['nsLan'] ?? null),
            'std30' => is_array($c['std30'] ?? null) ? ['cost' => botNum($c['std30']['cost'] ?? null), 'gmv' => botNum($c['std30']['gmv'] ?? null),
                         'orders' => botNum($c['std30']['orders'] ?? null), 'roas' => botNum($c['std30']['roas'] ?? null),
                         'days' => botNum($c['std30']['days'] ?? null), 'skip' => botNum($c['std30']['skip'] ?? null)] : null];
      $ins->execute([$shop, $cid, json_encode($d, JSON_UNESCAPED_UNICODE), $now]);
      $giu[$shop][] = $cid;
      $n++;
    }
    /* Bot gửi đủ danh sách của các shop vừa chạy (shops) → chiến dịch bot thôi quản thì bỏ khỏi bảng */
    foreach (array_slice(is_array($in['shops'] ?? null) ? $in['shops'] : [], 0, 20) as $sh) {
      $sh = botTxt($sh, 120); $ids = $giu[$sh] ?? [];
      if ($sh === '') continue;
      $q = $pdo->prepare('DELETE FROM bot_camp WHERE shop = ?' . ($ids ? ' AND cid NOT IN (' . implode(',', array_fill(0, count($ids), '?')) . ')' : ''));
      $q->execute(array_merge([$sh], $ids));
    }
    $pdo->commit();
    $r['camps'] = $n;
  } elseif ($do === 'log') {
    $ins = $pdo->prepare('INSERT INTO bot_log (at, shop, cid, data) VALUES (?,?,?,?)');
    $n = 0;
    $pdo->beginTransaction();
    foreach (array_slice(is_array($in['entries'] ?? null) ? $in['entries'] : [], 0, 200) as $e) {
      $at = botTxt($e['at'] ?? '', 30);
      if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/', $at)) $at = $now;
      $d = ['kind' => botTxt($e['kind'] ?? 'roas', 12), 'title' => botTxt($e['title'] ?? '', 255),
            'old' => botNum($e['old'] ?? null), 'new' => botNum($e['new'] ?? null), 'mode' => botTxt($e['mode'] ?? '', 10),
            'reason' => botTxt($e['reason'] ?? '', 400), 'roas' => botNum($e['roas'] ?? null),
            'cost' => botNum($e['cost'] ?? null), 'ok' => !array_key_exists('ok', $e) || !empty($e['ok']),
            'err' => botTxt($e['err'] ?? '', 400)];
      $ins->execute([$at, botTxt($e['shop'] ?? '', 120), botTxt($e['cid'] ?? '', 40), json_encode($d, JSON_UNESCAPED_UNICODE)]);
      $n++;
    }
    $pdo->exec('DELETE FROM bot_log WHERE id <= (SELECT id FROM bot_log ORDER BY id DESC LIMIT 1 OFFSET ' . BOT_LOG_MAX . ')');
    $pdo->commit();
    $r['logged'] = $n;
  } elseif ($do === 'hours') {
    $shop = botTxt($in['shop'] ?? '', 120);
    if ($shop === '') return ['error' => 'Thiếu tên gian hàng.'];
    $ins = $pdo->prepare('INSERT INTO bot_hour (shop, date, hour, cost, gmv, orders, clicks) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(shop, date, hour) DO UPDATE SET cost = excluded.cost, gmv = excluded.gmv,
        orders = excluded.orders, clicks = excluded.clicks');
    $pdo->beginTransaction();
    $n = 0;
    foreach (array_slice(is_array($in['rows'] ?? null) ? $in['rows'] : [], 0, 24 * 120) as $x) {
      $date = (string)($x['date'] ?? ''); $h = (int)($x['hour'] ?? -1);
      if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || $h < 0 || $h > 23) continue;
      $ins->execute([$shop, $date, $h, (int)round((float)($x['cost'] ?? 0)), (int)round((float)($x['gmv'] ?? 0)),
                     (int)($x['orders'] ?? 0), (int)($x['clicks'] ?? 0)]);
      $n++;
    }
    $giu = (new DateTime('now', new DateTimeZone(KH_TZ)))->modify('-' . BOT_HOUR_KEEP . ' days')->format('Y-m-d');
    $pdo->prepare('DELETE FROM bot_hour WHERE date < ?')->execute([$giu]);
    $pdo->commit();
    $r['rows'] = $n;
  } elseif ($do === 'ads') {
    /* Mọi quảng cáo của một shop (đang chạy / tạm dừng / có chi 30 ngày) — thay cả bộ của shop đó */
    $shop = botTxt($in['shop'] ?? '', 120);
    if ($shop === '') return ['error' => 'Thiếu tên gian hàng.'];
    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM bot_ad WHERE shop = ?')->execute([$shop]);
    $ins = $pdo->prepare('INSERT OR REPLACE INTO bot_ad (shop, cid, data, at) VALUES (?,?,?,?)');
    $n = 0;
    foreach (array_slice(is_array($in['rows'] ?? null) ? $in['rows'] : [], 0, 1500) as $x) {
      $cid = botTxt($x['cid'] ?? '', 40);
      if ($cid === '' || !is_array($x)) continue;
      $d = ['title' => botTxt($x['title'] ?? '', 255), 'st' => botTxt($x['st'] ?? '', 12), 'ty' => botTxt($x['ty'] ?? '', 24),
            'ok' => !empty($x['ok']), 'quan' => !empty($x['quan']), 'dn' => !empty($x['dn']), 'img' => botTxt($x['img'] ?? '', 80)];
      foreach (['cur', 'bud', 'c', 'g', 'o', 'c30', 'g30', 'o30', 'r30', 'd30', 'c7', 'g7'] as $k) $d[$k] = botNum($x[$k] ?? null);
      /* 1.10 xu hướng: tuan = 8 điểm [ROAS 30N, GMV/ngày, chi/ngày] cũ → mới; xu = nhận định 7 ngày vs 30 ngày trước */
      $d['tuan'] = array_map(fn($w) => is_array($w) ? array_map('botNum', array_slice(array_values($w), 0, 3)) : null,
                             array_slice(is_array($x['tuan'] ?? null) ? array_values($x['tuan']) : [], 0, 12));
      $xu = is_array($x['xu'] ?? null) ? $x['xu'] : null;
      $d['xu'] = $xu ? ['k' => botTxt($xu['k'] ?? '', 6), 'r7' => botNum($xu['r7'] ?? null), 'g7' => botNum($xu['g7'] ?? null),
                        'rP' => botNum($xu['rP'] ?? null), 'gP' => botNum($xu['gP'] ?? null), 'dR' => botNum($xu['dR'] ?? null), 'dG' => botNum($xu['dG'] ?? null)] : null;
      $ins->execute([$shop, $cid, json_encode($d, JSON_UNESCAPED_UNICODE), $now]);
      $n++;
    }
    $pdo->commit();
    $r['ads'] = $n;
  } elseif ($do === 'ostat') {
    $shop = botTxt($in['shop'] ?? '', 120);
    if ($shop === '' || !is_array($in['rec'] ?? null)) return ['error' => 'Thiếu gian hàng hoặc bản ghi.'];
    $o = botOstat($shop, $in['rec']);
    if (isset($o['error'])) return $o;
    $r += $o;
  } elseif ($do === 'canh') {
    /* 10/12/2026: bot tự báo lượt hỏng — xem botAlert* bên dưới */
    $loai = (string)($in['loai'] ?? '');
    if (!in_array($loai, ['dangxuat', 'hong', 'may', 'han'], true)) return ['error' => 'Loại báo động lạ.'];
    $tu = botTxt($in['tu'] ?? '', 30);
    giuSo(function () use ($in, $loai, $tu) {
      $a0 = kvGet('bot_alert', null);
      $l0 = is_array($a0) ? (string)($a0['loai'] ?? '') : '';
      $nhe = botAlertNhe($loai);
      /* thứ tự ưu tiên: bot hỏng (dangxuat / hong ≥ 3 lượt / im) > may > han. Một lượt lỗi lẻ không đè báo động máy. */
      if ($nhe && !empty($in['het'])) { if ($l0 === $loai) botAlertXong(true); }
      elseif ($nhe && $l0 !== '' && $l0 !== $loai && !($loai === 'may' && $l0 === 'han')) { /* đang có báo động quan trọng hơn */ }
      elseif ($loai === 'hong' && botAlertNhe($l0) && (int)($in['lan'] ?? 1) < 3) { /* lỗi lẻ: giữ báo động máy */ }
      else botAlertSet($loai, botTxt($in['ly'] ?? '', 200), preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/', $tu) ? $tu : null,
                  max(1, (int)($in['lan'] ?? 1)));
    });
    $r['canh'] = true;
  } elseif ($do === 'fsale_ban') {
    /* số bán từng Flash Sale tính từ file đơn (VPS fs_ban.py) — gộp theo mã FS, giữ 300 cái mới nhất */
    $shop = botTxt($in['shop'] ?? '', 120);
    if ($shop === '' || !is_array($in['rows'] ?? null)) return ['error' => 'Thiếu gian hàng hoặc số bán.'];
    giuSo(function () use ($shop, $in) {
      $all = kvGet('fs_ban', []) ?: [];
      $cu = $all[$shop] ?? [];
      foreach ($in['rows'] as $id => $v) if (is_array($v)) $cu[(string)$id] = $v;
      uasort($cu, fn($a, $b) => strcmp((string)($a['tu'] ?? ''), (string)($b['tu'] ?? '')));
      $all[$shop] = array_slice($cu, -300, null, true);
      kvSet('fs_ban', $all);
    });
    $r['fsban'] = count($in['rows']);
  } elseif ($do === 'fsale_ds') {
    /* danh sách Flash Sale đang có trên Shopee (VPS fs.js theo-doi, mỗi giờ) → trang ⚡ Flash Sale */
    $shop = botTxt($in['shop'] ?? '', 120);
    if ($shop === '' || !is_array($in['rows'] ?? null)) return ['error' => 'Thiếu gian hàng hoặc danh sách.'];
    $ds = array_slice($in['rows'], 0, 300);
    giuSo(function () use ($shop, $ds, $now) {
      $all = kvGet('fs_ds', []) ?: [];
      $all[$shop] = ['at' => $now, 'rows' => $ds];
      kvSet('fs_ds', $all);
    });
    $r['fsds'] = count($ds);
  } elseif ($do === 'fsale') {
    /* 10/12/2026: đề xuất Flash Sale của Shop (VPS fs/fs.js) — lưu + gửi luồng Telegram Shopee Ads, mỗi shop+ngày một lần */
    $o = botFsale($in);
    if (isset($o['error'])) return $o;
    $r += $o;
  } elseif ($do !== 'cfg') {
    return ['error' => 'Không hiểu yêu cầu.'];
  }
  /* okAt = lần cuối bot gửi được SỐ Shopee (state/ads). Lượt hỏng vẫn hỏi cờ (cfg) đầu lượt — nếu chỉ
     xem 'at' thì bot chết cả buổi Hub vẫn báo "đang chạy" (21/11: 11h30–17h15). */
  giuSo(function () use ($in, $do) {
    $luc = gmdate('Y-m-d\TH:i:s\Z');
    $cu = kvGet('bot_seen', null);
    $okAt = in_array($do, ['state', 'ads'], true) ? $luc : (is_array($cu) ? ($cu['okAt'] ?? null) : null);
    kvSet('bot_seen', ['at' => $luc, 'ver' => botTxt($in['ver'] ?? '', 30), 'do' => $do, 'okAt' => $okAt]);
    /* lượt chạy trọn vẹn (bot gửi state không kèm cờ loi) = hết hỏng. Ghi chung với okAt: tách
       ra thì ai đó mở app đúng khoảng giữa sẽ bật "bot im lặng" ngay khi bot vừa chạy lại. */
    if ($do === 'state' && empty($in['loi'])) { try { botAlertXong(); } catch (Throwable $e) {} }
  });
  return $r + ['cfg' => botCfgOut()];
}

/* ---------------- ⚡ Flash Sale của Shop (10/12/2026) ----------------
   Script fs/fs.js trên VPS bot lập đề xuất cho ngày mai (khung giờ, SP, giá −5%, suất ≤ 10% tồn)
   rồi gửi {do:"fsale", shop, ngay, text, data}. Hub giữ bản mới nhất mỗi shop (kv fs_dexuat) và gửi
   `text` vào luồng Telegram Shopee Ads (như báo động: không theo giờ nhắc / công tắc của luồng).
   Gửi lại cùng shop + ngày thì chỉ cập nhật bản lưu, không gửi Telegram lần nữa (trừ khi lần trước hỏng). */
function botFsale(array $in): array {
  $shop = botTxt($in['shop'] ?? '', 120);
  $ngay = (string)($in['ngay'] ?? '');
  $text = mb_substr((string)($in['text'] ?? ''), 0, 20000);
  if ($shop === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $ngay) || trim($text) === '') return ['error' => 'Thiếu gian hàng, ngày hoặc nội dung.'];
  /* Ghi "đã gửi" TRƯỚC khi gửi: bot gửi lại đúng lúc tin trước còn đang đi thì lượt sau thấy
     là đã có người gửi. Gửi hỏng mới ghi thêm tgErr, để lần sau gửi bù. */
  $daGui = giuSo(function () use ($shop, $ngay, $text, $in) {
    $all = kvGet('fs_dexuat', []) ?: [];
    $cu = $all[$shop] ?? null;
    $da = is_array($cu) && ($cu['ngay'] ?? '') === $ngay && !empty($cu['tg']) && empty($cu['tgErr']);
    $luc = gmdate('Y-m-d\TH:i:s\Z');
    $all[$shop] = ['ngay' => $ngay, 'at' => $luc, 'text' => $text,
                   'data' => is_array($in['data'] ?? null) ? $in['data'] : null,
                   'tg' => $da ? $cu['tg'] : $luc];
    kvSet('fs_dexuat', $all);
    return $da;
  });
  if ($daGui) return ['fsale' => true, 'tg' => 'đã gửi trước'];
  $e = '';
  foreach (botFsaleChia($text) as $phan) { $e = botAlertTg($phan); if ($e !== '') break; }
  if ($e !== '') giuSo(function () use ($shop, $ngay, $e) {
    $all = kvGet('fs_dexuat', []) ?: [];
    if (($all[$shop]['ngay'] ?? '') !== $ngay) return;
    $all[$shop]['tgErr'] = $e;
    kvSet('fs_dexuat', $all);
  });
  return ['fsale' => true, 'tg' => $e !== '' ? $e : 'ok'];
}
/* Trang ⚡ Flash Sale: đề xuất mới nhất + danh sách đang có trên Shopee, mỗi shop */
function fsView(): array {
  return ['dx' => kvGet('fs_dexuat', []) ?: new stdClass(), 'ds' => kvGet('fs_ds', []) ?: new stdClass(), 'ban' => kvGet('fs_ban', []) ?: new stdClass()];
}
/* Telegram giới hạn 4096 ký tự/tin → cắt theo dòng, dòng đầu in đậm */
function botFsaleChia(string $text): array {
  $out = []; $cur = '';
  foreach (preg_split('/\r?\n/', $text) as $i => $l) {
    $l = $i === 0 ? '<b>' . tgEsc($l) . '</b>' : tgEsc($l);
    if ($cur !== '' && mb_strlen($cur) + mb_strlen($l) + 1 > 3800) { $out[] = $cur; $cur = ''; }
    $cur .= ($cur === '' ? '' : "\n") . $l;
  }
  if (trim($cur) !== '') $out[] = $cur;
  return $out;
}

/* ---------------- 🚨 Báo động bot QC (10/12/2026) ----------------
   8/12 Shopee trên VPS bị đăng xuất, bot đứng im gần 2 ngày mà không ai biết
   (chỉ có dải đỏ trong trang Bot giờ). Giờ có kv `bot_alert`:
     {id, loai: dangxuat | hong | im, ly, tu, lan, at, tg, tgN, tgErr}
   - dangxuat / hong: bot gửi do:"canh" mỗi lượt hỏng (tu = lúc bắt đầu hỏng, lan = số lượt liền)
   - im: bot không gửi được số (okAt) quá BOT_IM_PHUT phút — pull của app và cron.php tự soi
   - may (12/12/2026): máy chủ của bot sắp hết bộ nhớ / ổ đĩa (bot đo 3 lượt liền). Bot VẪN chạy, nên lượt chạy tốt
     KHÔNG xoá báo động này; chỉ xoá khi bot gửi canh loai may + het. Bot hỏng thật thì báo động hỏng thay chỗ nó.
   - han (12/12/2026): VPS sắp hết hạn thuê (bot so ngày trong config.may.hanVps). Cũng là loại "nhẹ" như may,
     nhưng chỉ nhắc Telegram / hiện lại popup mỗi ngày một lần.
   "Chín" (đáng báo) = dangxuat ngay, hong từ lượt thứ 3 (một lượt lỗi lẻ do mạng thì thôi), im luôn.
   Chín thì: Telegram (luồng Shopee Ads) ngay + nhắc mỗi BOT_NHAC_GIO giờ; popup che mọi trang Hub
   (botAlertFor → pull → js botAlertPop). Bot chạy trọn một lượt (state không cờ loi) → tin ✅ + xoá.
   Báo động bị xoá nhưng bot hỏng lại cùng đợt (cùng tu) thì nhận lại id/mốc Telegram cũ, khỏi báo trùng. */
const BOT_IM_PHUT  = 20;
const BOT_NHAC_GIO = 2;

function botAlertNhe(string $loai): bool { return $loai === 'may' || $loai === 'han'; }
function botAlertNhacGiay($a): int { return (is_array($a) && ($a['loai'] ?? '') === 'han' ? 24 : BOT_NHAC_GIO) * 3600; }
function botAlertChin($a): bool {
  return is_array($a) && !empty($a['loai']) && ($a['loai'] !== 'hong' || (int)($a['lan'] ?? 0) >= 3);
}
function botAlertLau(string $tu): array {
  $t = strtotime($tu) ?: time();
  $p = max(0, (int)round((time() - $t) / 60));
  $lau = $p >= 1440 ? intdiv($p, 1440) . ' ngày ' . intdiv($p % 1440, 60) . ' giờ'
       : ($p >= 60 ? intdiv($p, 60) . ' giờ ' . ($p % 60) . ' phút' : $p . ' phút');
  return [$lau, (new DateTime('@' . $t))->setTimezone(new DateTimeZone(KH_TZ))->format('H:i d/m')];
}
function botAlertText(array $a, bool $nhac): string {
  $ten = ['dangxuat' => 'Shopee trên VPS bị ĐĂNG XUẤT — bot QC đã dừng',
          'hong'     => 'Bot QC chạy lỗi liên tục',
          'im'       => 'Bot QC im lặng — không gửi được số về Hub',
          'may'      => 'Máy chủ của bot QC sắp hết bộ nhớ',
          'han'      => 'VPS của bot QC sắp hết hạn'][$a['loai']] ?? 'Bot QC hỏng';
  $cach = ['dangxuat' => 'Mở màn hình VPS (noVNC) rồi đăng nhập lại tài khoản phụ Shopee.',
           'hong'     => 'Kiểm tra nhật ký bot (bot.log) trên VPS.',
           'im'       => 'VPS hoặc trình duyệt của bot có thể đã tắt hay bị treo. Kiểm tra VPS.',
           'may'      => 'Đóng bớt tab thừa hoặc khởi động lại trình duyệt của bot trên VPS.',
           'han'      => 'Thanh toán hoá đơn gia hạn VPS, xong thì cập nhật ngày hết hạn mới cho bot.'][$a['loai']] ?? '';
  [$lau, $gio] = botAlertLau((string)($a['tu'] ?? ''));
  $may = botAlertNhe((string)$a['loai']);
  return ($nhac ? '⏰ <b>Nhắc lại: ' : ($may ? '⚠️ <b>' : '🚨 <b>')) . tgEsc($ten) . '</b>'
    . ($a['loai'] === 'han' ? "\nBot VẪN đang chạy. Hết hạn mà chưa gia hạn thì VPS bị tắt: bot QC, bot chat và Flash Sale tự động đều dừng."
       : ($may ? "\nBot VẪN đang chạy. Nhưng máy cạn hẳn thì trình duyệt của bot sập và bot dừng."
            : "\nMục tiêu ROAS và ngân sách đang ĐỨNG YÊN, bot không chỉnh được gì."))
    . ($a['loai'] === 'han' ? '' : "\nTừ $gio (đã $lau)" . (!$may && (int)($a['lan'] ?? 0) > 0 ? ' · ' . (int)$a['lan'] . ' lượt hỏng' : ''))
    . (($a['ly'] ?? '') !== '' ? ($may ? "\n" : "\nLỗi: ") . tgEsc($a['ly']) : '')
    . "\n👉 " . $cach;
}
/* gửi vào luồng Shopee Ads (không có chat riêng thì chat chung). Báo động KHÔNG theo giờ nhắc của luồng,
   cũng không theo công tắc "bật nhắc" — chỉ cần đã có mã bot + chat. Trả '' khi gửi được. */
function botAlertTg(string $text): string {
  $c = tgConfig();
  if ($c['token'] === '') return 'chưa có mã bot Telegram';
  [$chat, $topic] = tgTarget($c, 'ads');
  if ($chat === '') return 'chưa có chat id';
  [$ok, $m] = tgSend($c['token'], $chat, $text, $topic);
  return $ok ? '' : $m;
}
function botAlertNhac(): void {
  giuSo(function () {
    $a = kvGet('bot_alert', null);
    if (!botAlertChin($a)) return;
    $tg = (string)($a['tg'] ?? '');
    if ($tg !== '' && time() - (strtotime($tg) ?: 0) < botAlertNhacGiay($a)) return;
    /* ghi mốc TRƯỚC khi gửi: hai máy cùng pull một lúc thì máy sau thấy mốc mới, không gửi đôi */
    $a['tg'] = gmdate('Y-m-d\TH:i:s\Z'); $a['tgN'] = (int)($a['tgN'] ?? 0) + 1; unset($a['tgErr']);
    kvSet('bot_alert', $a);
    nhaSoRoi(function () use ($a) {
      $e = botAlertTg(botAlertText($a, $a['tgN'] > 1));
      if ($e === '') return;
      /* gửi hỏng (mạng, Telegram chặn…) thì 10 phút sau thử lại, đừng chờ hết 2 giờ. Trong lúc
         gửi, báo động có thể đã đổi hay đã xoá: chỉ ghi vào đúng cái vừa gửi. */
      giuSo(function () use ($a, $e) {
        $b = kvGet('bot_alert', null);
        if (!is_array($b) || ($b['id'] ?? '') !== $a['id'] || (int)($b['tgN'] ?? 0) !== $a['tgN']) return;
        $b['tgErr'] = $e; $b['tg'] = gmdate('Y-m-d\TH:i:s\Z', time() - botAlertNhacGiay($b) + 600);
        kvSet('bot_alert', $b);
      });
    });
  });
}
function botAlertSet(string $loai, string $ly, ?string $tu, int $lan): void {
  $now = gmdate('Y-m-d\TH:i:s\Z');
  giuSo(function () use ($loai, $ly, $tu, $lan, $now) {
    $a = kvGet('bot_alert', null);
    /* đổi giữa báo động hỏng ↔ báo động máy/hạn (hoặc may ↔ han): coi như báo động MỚI — mã mới để popup hiện lại, Telegram gửi ngay */
    if (is_array($a) && !empty($a['loai']) && $a['loai'] !== $loai && (botAlertNhe((string)$a['loai']) || botAlertNhe($loai))) $a = null;
    if (!is_array($a) || empty($a['loai'])) {
      $cu = kvGet('bot_alert_cu', null);           // vừa xoá mà hỏng lại cùng đợt → dùng lại
      $a = (is_array($cu) && $tu !== null && ($cu['tu'] ?? '') === $tu) ? $cu
         : ['id' => bin2hex(random_bytes(4)), 'tu' => $tu ?? $now, 'tg' => null, 'tgN' => 0];
    }
    /* "im" là đoán từ phía Hub — bot báo được lý do thật thì lấy lý do thật */
    $a = array_merge($a, ['loai' => $loai, 'ly' => $ly, 'lan' => $lan, 'at' => $now]);
    if ($tu !== null && $loai !== 'im') $a['tu'] = $tu;
    kvSet('bot_alert', $a);
    botAlertNhac();
  });
}
function botAlertXong(bool $may = false): void {
  giuSo(function () use ($may) {
    $a = kvGet('bot_alert', null);
    if (!is_array($a) || empty($a['loai'])) return;
    if (botAlertNhe((string)$a['loai']) !== $may) return;    // báo động máy/hạn chỉ xoá khi bot báo đã ổn, và ngược lại
    kvSet('bot_alert', null);
    kvSet('bot_alert_cu', $a);
    if (!empty($a['tg']) && empty($a['tgErr'])) {   // 🚨 chưa tới được thì ✅ cũng thôi
      [$lau, $gio] = botAlertLau((string)($a['tu'] ?? ''));
      $tin = !$may ? "✅ <b>Bot QC chạy lại bình thường</b>\nGián đoạn $lau (từ $gio). Mục tiêu đã chỉnh về đúng khung giờ hiện tại."
           : ($a['loai'] === 'han' ? "✅ <b>VPS của bot QC đã được gia hạn</b>"
              : "✅ <b>Máy chủ của bot QC đã ổn lại</b>\nBộ nhớ / ổ đĩa về mức an toàn sau $lau (từ $gio).");
      nhaSoRoi(fn() => botAlertTg($tin));
    }
  });
}
/* bot không gửi được số quá BOT_IM_PHUT phút (VPS tắt, cron chết, mất mạng…) — bot không tự báo được */
function botAlertKiemIm(): void {
  if (botImTu() === '') return;                // ngày thường tới đây là xong, chỉ đọc
  giuSo(function () {
    $tu = botImTu();                           // đọc lại khi đã giữ sổ: bot có thể vừa gửi được số
    if ($tu === '') return;
    $a = kvGet('bot_alert', null);
    if (botAlertChin($a) && !botAlertNhe((string)$a['loai'])) { botAlertNhac(); return; }
    if (is_array($a) && botAlertNhe((string)($a['loai'] ?? ''))) $a = null;      // đang báo máy/hạn mà bot im hẳn → đổi sang báo im
    botAlertSet('im', is_array($a) ? (string)($a['ly'] ?? '') : '', is_array($a) && !empty($a['tu']) ? (string)$a['tu'] : $tu, 0);
  });
}
/* Bot im từ lúc nào ('' = đang bình thường) */
function botImTu(): string {
  $s = kvGet('bot_seen', null);
  if (!is_array($s) || empty($s['okAt'])) return '';
  if (!empty(botCfg()['paused'])) return '';   // chủ bấm dừng thì im là đúng
  return time() - (strtotime((string)$s['okAt']) ?: time()) < BOT_IM_PHUT * 60 ? '' : (string)$s['okAt'];
}
/* phần pull mang về cho app: chỉ người xem được Bot giờ */
function botAlertFor(array $u): ?array {
  if (!khMay($u, 'botgio')) return null;
  try { botAlertKiemIm(); } catch (Throwable $e) {}
  $a = kvGet('bot_alert', null);
  return botAlertChin($a) ? ['id' => (string)$a['id'], 'loai' => (string)$a['loai'], 'ly' => (string)($a['ly'] ?? ''),
                              'tu' => (string)($a['tu'] ?? ''), 'lan' => (int)($a['lan'] ?? 0),
                              /* '' = tin Telegram đã đi; có chữ = vì sao chưa đi */
                              'tgErr' => !empty($a['tgErr']) ? (string)$a['tgErr'] : (empty($a['tg']) ? 'chưa gửi được' : '')] : null;
}

/* Mọi thứ trang Bot giờ cần, một lần hỏi */
/* Số từng ngày của một chiến dịch cho 🔬 Khám chuyên sâu — [ngày, chi, GMV, đơn,
   chuyển đổi, hiển thị, click, thêm giỏ]. `cuoi` = ngày cuối shop có số (kể cả khi
   chiến dịch này hôm đó không chạy), để 1 tuần gần nhất tính đúng tới hôm đó. */
function botKham(string $shop, string $cid): array {
  $pdo = db(); adTables($pdo);
  $tu = (new DateTime('now', new DateTimeZone(KH_TZ)))->modify('-200 days')->format('Y-m-d');
  $st = $pdo->prepare('SELECT date, cost, gmv, orders, conv, impr, clicks, atc FROM ad_raw
      WHERE shop = ? AND cid = ? AND date >= ? ORDER BY date');
  $st->execute([$shop, $cid, $tu]);
  $rows = array_map(fn($r) => [(string)$r['date'], (int)$r['cost'], (int)$r['gmv'], (int)$r['orders'], (int)$r['conv'],
                               (int)$r['impr'], (int)$r['clicks'], (int)$r['atc']], $st->fetchAll());
  $q = $pdo->prepare('SELECT MAX(date) FROM ad_raw WHERE shop = ?');
  $q->execute([$shop]);
  $m = $pdo->prepare('SELECT title FROM ad_meta WHERE shop = ? AND cid = ?');
  $m->execute([$shop, $cid]);
  return ['rows' => $rows, 'cuoi' => (string)($q->fetchColumn() ?: ''), 'title' => (string)($m->fetchColumn() ?: '')];
}
function botView(): array {
  $pdo = db(); botTables($pdo);
  $camps = [];
  foreach ($pdo->query('SELECT shop, cid, data, at FROM bot_camp ORDER BY shop, cid')->fetchAll() as $x) {
    $d = json_decode((string)$x['data'], true);
    if (is_array($d)) $camps[] = ['shop' => $x['shop'], 'cid' => $x['cid'], 'at' => $x['at']] + $d;
  }
  $logs = [];
  foreach ($pdo->query('SELECT id, at, shop, cid, data FROM bot_log ORDER BY at DESC, id DESC LIMIT 1500')->fetchAll() as $x) {
    $d = json_decode((string)$x['data'], true);
    if (is_array($d)) $logs[] = ['id' => (int)$x['id'], 'at' => $x['at'], 'shop' => $x['shop'], 'cid' => $x['cid']] + $d;
  }
  $tu = (new DateTime('now', new DateTimeZone(KH_TZ)))->modify('-90 days')->format('Y-m-d');
  $st = $pdo->prepare('SELECT shop, date, hour, cost, gmv, orders, clicks FROM bot_hour WHERE date >= ? ORDER BY shop, date, hour');
  $st->execute([$tu]);
  $hours = [];
  foreach ($st->fetchAll() as $x)
    $hours[] = [$x['shop'], $x['date'], (int)$x['hour'], (int)$x['cost'], (int)$x['gmv'], (int)$x['orders'], (int)$x['clicks']];
  $ads = [];
  foreach ($pdo->query('SELECT shop, cid, data, at FROM bot_ad ORDER BY shop, cid')->fetchAll() as $x) {
    $d = json_decode((string)$x['data'], true);
    if (is_array($d)) $ads[] = ['shop' => $x['shop'], 'cid' => $x['cid'], 'at' => $x['at']] + $d;
  }
  return ['cfg' => botCfgOut(), 'seen' => kvGet('bot_seen', null), 'camps' => $camps, 'logs' => $logs, 'hours' => $hours, 'ads' => $ads,
          'now' => gmdate('Y-m-d\TH:i:s\Z')];
}
/* Thẻ thiết bị ở Cài đặt đọc lastAt/last — trước đây chỉ ingest.php ghi, nên bot
   gửi đều mà thẻ vẫn đứng ở giờ gửi đầu tiên, trông như Hub không nhận.
   Lượt chỉ hỏi cờ (cfg) chỉ dời giờ, không đè con số của lượt gửi số. */
function botTouch(string $id, array $in): void {
  giuSo(function () use ($id, $in) {
    $devs = ingestDevs();
    if (!isset($devs[$id])) return;
    $devs[$id]['lastAt'] = gmdate('c');
    $do = (string)($in['do'] ?? '');
    $ds = $do === 'state' ? ($in['camps'] ?? []) : ($do === 'log' ? ($in['entries'] ?? []) : ($do === 'hours' ? ($in['rows'] ?? []) : null));
    if (is_array($ds) && count($ds)) {
      $shops = $do === 'hours' ? [(string)($in['shop'] ?? '')] : array_values(array_unique(array_map(fn($x) => (string)($x['shop'] ?? ''), $ds)));
      $dates = $do === 'hours' ? array_map(fn($x) => (string)($x['date'] ?? ''), $ds) : [];
      sort($dates);
      $devs[$id]['last'] = ['rows' => count($ds), 'shops' => array_values(array_filter($shops)),
                            'dates' => $dates ? [$dates[0], end($dates)] : null, 'bot' => $do];
    }
    kvSet('ingest_devs', $devs);
  });
}
/* Mọi cài đặt của bot nằm chung một ô (kv bot_cfg), nên mỗi lần sửa phải đọc bản đang có, sửa
   đúng phần của mình rồi ghi, cả ba trong một lần giữ sổ. $sua sửa thẳng vào mảng nhận được. */
function botCfgSua(callable $sua): array {
  return giuSo(function () use ($sua) {
    $c = botCfg();
    $sua($c);
    kvSet('bot_cfg', $c);
    return botCfgOut($c);
  });
}
/* ROAS sàn chủ tự đặt cho một chiến dịch ("shop|cid"); null = bỏ, bot tự tính lại */
function botSan(string $key, ?float $v): array {
  return botCfgSua(function (array &$c) use ($key, $v) {
    if ($v === null) unset($c['san'][$key]); else $c['san'][$key] = round($v, 1);
  });
}
/* Bảng cài đặt từng sản phẩm: [{key:"shop|cid", san:"" | số (ROAS biên), live:bool}] */
function botSetup(array $items): array {
  return giuSo(function () use ($items) {
    $c = botCfg();
    foreach (array_slice($items, 0, 100) as $it) {
      if (!is_array($it)) continue;
      $key = mb_substr(trim((string)($it['key'] ?? '')), 0, 170, 'UTF-8');
      if ($key === '' || strpos($key, '|') === false) continue;
      $raw = trim(str_replace(',', '.', (string)($it['san'] ?? '')));
      if ($raw === '') unset($c['san'][$key]);
      elseif (is_numeric($raw) && (float)$raw >= 1 && (float)$raw <= 50) $c['san'][$key] = round((float)$raw, 1);
      else return ['error' => 'ROAS biên phải là số từ 1 đến 50 (để trống = dùng mặc định).'];
      if (array_key_exists('hs', $it)) {
        $raw = trim(str_replace(',', '.', (string)$it['hs']));
        if ($raw === '') unset($c['hs'][$key]);
        elseif (is_numeric($raw) && (float)$raw >= 0.5 && (float)$raw <= 5) $c['hs'][$key] = round((float)$raw, 2);
        else return ['error' => 'Hệ số Giữ phải là số từ 0,5 đến 5 (để trống = mặc định 1,2).'];
      }
      if (array_key_exists('ct', $it)) {
        $raw = trim(str_replace(',', '.', (string)$it['ct']));
        if ($raw === '') unset($c['ct'][$key]);
        elseif (is_numeric($raw) && (float)$raw >= 1 && (float)$raw <= 100) $c['ct'][$key] = round((float)$raw, 1);
        else return ['error' => 'ROAS chuẩn tự đặt phải là số từ 1 đến 100 (để trống = tự động theo tháng trước).'];
      }
      if (array_key_exists('dy', $it)) {
        $raw = trim(str_replace([',', '%'], ['.', ''], (string)$it['dy']));
        if ($raw === '') unset($c['dy'][$key]);
        elseif (is_numeric($raw) && (float)$raw >= 0 && (float)$raw <= 30) $c['dy'][$key] = round((float)$raw, 1);
        else return ['error' => 'Mức Đẩy phải là số % từ 0 đến 30 (để trống = mặc định 10%).'];
      }
      if (array_key_exists('live', $it)) $c['live'][$key] = !empty($it['live']);
    }
    kvSet('bot_cfg', $c);
    return botCfgOut($c);
  });
}
/* Chủ chọn trên Hub: bot quản (on) / thôi quản (!on) một chiến dịch "shop|cid" */
function botPick(string $key, bool $on, string $title, string $by): array {
  return botCfgSua(function (array &$c) use ($key, $on, $title, $by) {
    $c['pick'][$key] = ['on' => $on, 'by' => $by, 'at' => gmdate('Y-m-d\TH:i:s\Z'), 'title' => mb_substr(trim($title), 0, 255, 'UTF-8')];
  });
}
/* Chủ bấm bật/tắt Đẩy Nhanh một chiến dịch — bot làm ở lượt tới */
function botDn(string $key, bool $on, string $by): array {
  return botCfgSua(function (array &$c) use ($key, $on, $by) {
    $c['dn'][$key] = ['on' => $on, 'by' => $by, 'at' => gmdate('Y-m-d\TH:i:s\Z')];
  });
}
/* Chủ bấm dừng/chạy lại — cả bot, hoặc một chiến dịch */
function botPause(bool $on, string $key, string $by): array {
  return botCfgSua(function (array &$c) use ($on, $key, $by) {
    if ($key === '') $c['paused'] = $on;
    elseif ($on) $c['off'][$key] = true;
    else unset($c['off'][$key]);
    $c['by'] = $by; $c['at'] = gmdate('Y-m-d\TH:i:s\Z');
  });
}

/* ============================================================
   💬 Tin khách cần xử lý — bot chat CSKH (sapo-chatbot trên VPS) đẩy vào
   ============================================================
   Mỗi hội thoại Sapo một dòng `chat_viec` (conv = mã hội thoại):
     trang 'cho'  = khách đang chờ, chưa ai trả lời (bản nháp AI để sẵn)
           'theo' = đã trả lời khách nhưng còn việc trong bao_ban (vd "kiểm hạn dùng rồi báo khách")
           'xong' = xong
   Trang web bấm 📤 Gửi → một dòng `chat_lenh`; bot hỏi chat.php mỗi ~20 s, gửi
   trong khung Sapo đã đăng nhập rồi báo kết quả. Hub KHÔNG gửi gì cho khách.
   Dữ liệu này không đồng bộ qua items (có tin khách) — đọc bằng action chat_list. */
function chatTables(PDO $pdo): void {
  $pdo->exec('CREATE TABLE IF NOT EXISTS chat_viec (conv TEXT PRIMARY KEY, data TEXT NOT NULL,
      trang TEXT NOT NULL, at TEXT NOT NULL, xong_at TEXT, xong_by TEXT);
    CREATE TABLE IF NOT EXISTS chat_lenh (id INTEGER PRIMARY KEY AUTOINCREMENT, conv TEXT NOT NULL,
      text TEXT NOT NULL, by_name TEXT NOT NULL, at TEXT NOT NULL, trang TEXT NOT NULL, kq TEXT);
    CREATE TABLE IF NOT EXISTS chat_day (id INTEGER PRIMARY KEY AUTOINCREMENT, hoi TEXT NOT NULL, dap TEXT NOT NULL,
      by_name TEXT NOT NULL, at TEXT NOT NULL, conv TEXT, xoa_at TEXT, xoa_by TEXT);');
}
/* 🎓 Dạy bot: điều người trong shop dạy thêm (khách hỏi gì → trả lời sao). Hub giữ bản gốc;
   bot gửi `dayVer` nó đang có, lệch với kv chat_day_ver thì Hub trả lại CẢ danh sách còn hiệu lực.
   Xoá = đánh dấu xoa_at (giữ lại ai dạy, ai xoá). */
function chatDayList(PDO $pdo): array {
  $ds = [];
  foreach ($pdo->query('SELECT id, hoi, dap, by_name, at FROM chat_day WHERE xoa_at IS NULL ORDER BY id')->fetchAll() as $r)
    $ds[] = ['id' => (int)$r['id'], 'hoi' => $r['hoi'], 'dap' => $r['dap'], 'by' => $r['by_name'], 'at' => $r['at']];
  return $ds;
}
function chatDayVer(): int { return (int)kvGet('chat_day_ver', 0); }
/* do: 'them' {hoi, dap, conv?} | 'xoa' {id} */
function chatDay(array $in, string $by): array {
  $pdo = db(); chatTables($pdo);
  return giuSo(function () use ($pdo, $in, $by) {
    $do = (string)($in['do'] ?? '');
    if ($do === 'them') {
      $hoi = botTxt($in['hoi'] ?? '', 300); $dap = botTxt($in['dap'] ?? '', 1000);
      if ($hoi === '' || $dap === '') return ['error' => 'Cần điền cả "khách hỏi gì" và "trả lời sao".'];
      if ((int)$pdo->query('SELECT COUNT(*) FROM chat_day WHERE xoa_at IS NULL')->fetchColumn() >= 300)
        return ['error' => 'Đã có 300 điều dạy bot — xoá bớt điều cũ rồi thêm.'];
      $pdo->prepare('INSERT INTO chat_day (hoi, dap, by_name, at, conv) VALUES (?,?,?,?,?)')
          ->execute([$hoi, $dap, mb_substr($by ?: 'Waxshop', 0, 60, 'UTF-8'), chatNow(), botTxt($in['conv'] ?? '', 80)]);
    } elseif ($do === 'xoa') {
      $st = $pdo->prepare('UPDATE chat_day SET xoa_at = ?, xoa_by = ? WHERE id = ? AND xoa_at IS NULL');
      $st->execute([chatNow(), mb_substr($by, 0, 60, 'UTF-8'), (int)($in['id'] ?? 0)]);
      if (!$st->rowCount()) return ['error' => 'Không thấy điều này (có thể đã xoá rồi).'];
    } else return ['error' => 'Thao tác lạ.'];
    kvSet('chat_day_ver', chatDayVer() + 1);
    return ['ok' => true];
  });
}
function chatNow(): string { return gmdate('Y-m-d\TH:i:s\Z'); }
function chatGet(PDO $pdo, string $conv): ?array {
  $st = $pdo->prepare('SELECT * FROM chat_viec WHERE conv = ?'); $st->execute([$conv]);
  $r = $st->fetch(); if (!$r) return null;
  $r['data'] = json_decode((string)$r['data'], true) ?: [];
  return $r;
}
function chatPut(PDO $pdo, string $conv, array $data, string $trang, ?string $by = null): void {
  $xa = $trang === 'xong' ? chatNow() : null;
  $pdo->prepare('INSERT INTO chat_viec (conv, data, trang, at, xong_at, xong_by) VALUES (?,?,?,?,?,?)
      ON CONFLICT(conv) DO UPDATE SET data = excluded.data, trang = excluded.trang, at = excluded.at,
      xong_at = excluded.xong_at, xong_by = excluded.xong_by')
      ->execute([$conv, json_encode($data, JSON_UNESCAPED_UNICODE), $trang, chatNow(), $xa, $by]);
}
/* Sau khi khách đã được trả lời: còn việc trong bao_ban thì sang 'theo', không thì xong */
function chatSauTraLoi(array $d): string { return trim((string)($d['bao_ban'] ?? '')) !== '' ? 'theo' : 'xong'; }

/* Bot gọi: {do:"sync", items:[…], tl:[{conv,t}], kq:[{id,ok,err}]} — mọi phần đều tuỳ chọn.
   Trả về lệnh gửi đang chờ. */
function chatBot(array $in): array {
  $pdo = db(); chatTables($pdo);
  return giuSo(function () use ($pdo, $in) {
    $n = ['moi' => 0, 'tl' => 0, 'kq' => 0];
    foreach (array_slice(is_array($in['items'] ?? null) ? $in['items'] : [], 0, 200) as $x) {
      $conv = botTxt($x['conv'] ?? '', 80);
      if ($conv === '' || !is_array($x)) continue;
      $tin = array_map(fn($s) => botTxt($s, 600), array_slice(is_array($x['tin'] ?? null) ? $x['tin'] : [], -8));
      $d = ['kenh' => botTxt($x['kenh'] ?? '', 60), 'khach' => botTxt($x['khach'] ?? '', 80), 'tin' => $tin,
            'tra_loi' => botTxt($x['tra_loi'] ?? '', 2000), 'hanh_dong' => botTxt($x['hanh_dong'] ?? '', 20),
            'bao_ban' => botTxt($x['bao_ban'] ?? '', 600), 'ghi_chu' => botTxt($x['ghi_chu'] ?? '', 200),
            'tKhach' => (int)($x['tKhach'] ?? 0)];
      $cu = chatGet($pdo, $conv);
      /* Bot đẩy lại cùng tin khách (vd soạn lại) thì giữ trạng thái chủ đã chọn */
      if ($cu && (int)($cu['data']['tKhach'] ?? 0) >= $d['tKhach']) continue;
      chatPut($pdo, $conv, $d, 'cho');
      $n['moi']++;
    }
    foreach (array_slice(is_array($in['tl'] ?? null) ? $in['tl'] : [], 0, 200) as $x) {
      $conv = botTxt($x['conv'] ?? '', 80);
      $cu = $conv !== '' ? chatGet($pdo, $conv) : null;
      if (!$cu || $cu['trang'] !== 'cho' || (int)($x['t'] ?? 0) < (int)($cu['data']['tKhach'] ?? 0)) continue;
      $cu['data']['traLoiLuc'] = (int)$x['t'];
      chatPut($pdo, $conv, $cu['data'], chatSauTraLoi($cu['data']), 'Sapo');
      $n['tl']++;
    }
    foreach (array_slice(is_array($in['kq'] ?? null) ? $in['kq'] : [], 0, 100) as $x) {
      $id = (int)($x['id'] ?? 0);
      $st = $pdo->prepare('SELECT * FROM chat_lenh WHERE id = ?'); $st->execute([$id]);
      $l = $st->fetch();
      if (!$l || $l['trang'] !== 'cho') continue;
      $ok = !empty($x['ok']);
      $pdo->prepare('UPDATE chat_lenh SET trang = ?, kq = ? WHERE id = ?')
          ->execute([$ok ? 'ok' : 'loi', botTxt($x['err'] ?? '', 300), $id]);
      $cu = chatGet($pdo, (string)$l['conv']);
      /* Khách nhắn thêm trong lúc câu trả lời còn đang đi thì việc vẫn mở: người bấm gửi chưa
         thấy tin mới đó. Lúc còn chờ, cột kq giữ giờ tin khách mà câu này trả lời (chatAct). */
      $them = $cu && $l['kq'] !== null && (int)($cu['data']['tKhach'] ?? 0) > (int)$l['kq'];
      if ($ok && $cu && !$them && $cu['trang'] === 'cho') {
        $cu['data']['traLoiLuc'] = (int)round(microtime(true) * 1000);
        chatPut($pdo, (string)$l['conv'], $cu['data'], chatSauTraLoi($cu['data']), (string)$l['by_name']);
      }
      $n['kq']++;
    }
    /* Lệnh chờ quá 30 phút coi như hỏng (bot tắt) — không gửi muộn cho khách */
    $pdo->prepare("UPDATE chat_lenh SET trang = 'loi', kq = 'Quá 30 phút bot chưa gửi — bạn gửi tay giúp.'
        WHERE trang = 'cho' AND at < ?")->execute([gmdate('Y-m-d\TH:i:s\Z', time() - 1800)]);
    $lenh = $pdo->query("SELECT id, conv, text, by_name FROM chat_lenh WHERE trang = 'cho' ORDER BY id")->fetchAll();
    $r = ['ok' => true, 'n' => $n, 'lenh' => $lenh, 'dayVer' => chatDayVer()];
    /* Bot báo bản "điều đã dạy" nó đang giữ — lệch thì gửi lại cả danh sách */
    if (array_key_exists('dayVer', $in)) {
      $botVer = (int)$in['dayVer'];
      if ($botVer !== $r['dayVer']) $r['day'] = array_map(fn($x) => ['id' => $x['id'], 'hoi' => $x['hoi'], 'dap' => $x['dap']], chatDayList($pdo));
      if ((int)kvGet('chat_day_bot', -1) !== $botVer) kvSet('chat_day_bot', $botVer);
    }
    return $r;
  });
}

/* Trang web: việc chưa xong + việc xong trong 3 ngày, kèm lệnh gửi gần nhất của mỗi hội thoại */
function chatList(): array {
  $pdo = db(); chatTables($pdo);
  /* Việc chưa xong lấy trước, rồi mới tới việc vừa xong — gộp chung một giới hạn thì
     dọn một lượt vài trăm việc là việc đang chờ bị đẩy ra ngoài danh sách. */
  $st = $pdo->prepare("SELECT * FROM chat_viec WHERE trang != 'xong' OR xong_at >= ?
      ORDER BY CASE trang WHEN 'cho' THEN 0 WHEN 'theo' THEN 1 ELSE 2 END, at DESC LIMIT 700");
  $st->execute([gmdate('Y-m-d\TH:i:s\Z', time() - 3 * 86400)]);
  $lenh = [];
  foreach ($pdo->query('SELECT * FROM chat_lenh WHERE id IN (SELECT MAX(id) FROM chat_lenh GROUP BY conv)')->fetchAll() as $l)
    $lenh[$l['conv']] = ['id' => (int)$l['id'], 'trang' => $l['trang'], 'kq' => $l['trang'] === 'cho' ? '' : (string)$l['kq'], 'at' => $l['at'], 'by' => $l['by_name'], 'text' => $l['text']];
  $ds = [];
  foreach ($st->fetchAll() as $r)
    $ds[] = ['conv' => $r['conv'], 'trang' => $r['trang'], 'at' => $r['at'], 'xong_at' => $r['xong_at'], 'xong_by' => $r['xong_by'],
             'lenh' => $lenh[$r['conv']] ?? null] + (json_decode((string)$r['data'], true) ?: []);
  $bot = kvGet('chat_bot_at', '');
  return ['items' => $ds, 'botAt' => is_string($bot) ? $bot : '',
          'day' => chatDayList($pdo), 'dayVer' => chatDayVer(), 'dayBot' => (int)kvGet('chat_day_bot', -1)];
}
/* Dọn mục Cần theo dõi: đóng một lượt mọi việc đã trả lời khách trước mốc `truoc`,
   hoặc mở lại đúng danh sách `mo` vừa đóng (nút Hoàn tác). Trả về [[conv, người trả
   lời], …] đã đổi — gửi nguyên danh sách đó lại vào `mo` là về như cũ. */
function chatDon(array $in, string $by): array {
  $pdo = db(); chatTables($pdo);
  return giuSo(function () use ($pdo, $in, $by) {
    $mo = $in['mo'] ?? null;
    $don = [];
    if (is_array($mo)) {
      $st = $pdo->prepare("UPDATE chat_viec SET trang = 'theo', xong_at = NULL, xong_by = ? WHERE conv = ? AND trang = 'xong'");
      foreach (array_slice($mo, 0, 1000) as $x) {
        if (!is_array($x)) continue;
        $st->execute([botTxt($x[1] ?? '', 60) ?: 'Sapo', (string)($x[0] ?? '')]);
        if ($st->rowCount()) $don[] = $x;
      }
      return ['don' => $don];
    }
    $truoc = (string)($in['truoc'] ?? '');
    if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/', $truoc)) return ['error' => 'Thiếu mốc giờ.'];
    $q = $pdo->prepare("SELECT conv, xong_by FROM chat_viec WHERE trang = 'theo' AND at < ? ORDER BY at");
    $q->execute([substr($truoc, 0, 19) . 'Z']);
    $ds = $q->fetchAll();
    $st = $pdo->prepare("UPDATE chat_viec SET trang = 'xong', xong_at = ?, xong_by = ? WHERE conv = ? AND trang = 'theo'");
    foreach ($ds as $r) {
      $st->execute([chatNow(), mb_substr($by, 0, 60, 'UTF-8'), $r['conv']]);
      if ($st->rowCount()) $don[] = [(string)$r['conv'], (string)$r['xong_by']];
    }
    return ['don' => $don];
  });
}
/* act: 'xong' | 'mo' (mở lại) | 'gui' (nhờ bot gửi `text`). $thay = giờ tin khách mới nhất đang
   hiện trên màn hình người bấm (null = bản app cũ không gửi). Trang 30 giây mới hỏi lại một lần:
   khách nhắn thêm trong lúc đó thì người bấm đang làm theo tin CŨ, để đóng việc là câu hỏi mới
   biến mất mà chưa ai đọc. */
function chatAct(string $conv, string $act, string $text, string $by, ?int $thay = null): array {
  $pdo = db(); chatTables($pdo);
  return giuSo(function () use ($pdo, $conv, $act, $text, $by, $thay) {
    $cu = chatGet($pdo, $conv);
    if (!$cu) return ['error' => 'Không thấy hội thoại này.'];
    if ($thay !== null && $act !== 'mo' && (int)($cu['data']['tKhach'] ?? 0) > $thay)
      return ['error' => 'Khách vừa nhắn thêm. Đọc tin mới rồi bấm lại nhé.'];
    if ($act === 'xong') chatPut($pdo, $conv, $cu['data'], 'xong', $by);
    elseif ($act === 'mo') chatPut($pdo, $conv, $cu['data'], 'cho');
    elseif ($act === 'gui') {
      $text = trim(mb_substr($text, 0, 2000, 'UTF-8'));
      if ($text === '') return ['error' => 'Câu trả lời đang trống.'];
      if ($cu['trang'] !== 'cho') return ['error' => 'Khách này đã được trả lời rồi.'];
      $st = $pdo->prepare("SELECT COUNT(*) FROM chat_lenh WHERE conv = ? AND trang = 'cho'"); $st->execute([$conv]);
      if ((int)$st->fetchColumn() > 0) return ['error' => 'Đang chờ bot gửi câu trước.'];
      $pdo->prepare("INSERT INTO chat_lenh (conv, text, by_name, at, trang, kq) VALUES (?,?,?,?, 'cho', ?)")
          ->execute([$conv, $text, mb_substr($by ?: 'Waxshop', 0, 60, 'UTF-8'), chatNow(), (string)(int)($cu['data']['tKhach'] ?? 0)]);
    } else return ['error' => 'Thao tác lạ.'];
    return ['ok' => true];
  });
}

/* ============================================================
   SỐ QUẢNG CÁO THEO NGÀY, CỘNG CẢ GIAN HÀNG — trang Tổng quan

   Hai nguồn: ad_raw (từng chiến dịch, tác vụ báo cáo mỗi sáng gửi) và bot_hour (cả
   gian hàng theo giờ, bot QC gửi suốt ngày). Ngày nào có ad_raw thì dùng ad_raw,
   không thì lấy của bot — nên có cả hôm nay, và tác vụ sáng có nghỉ thì trang vẫn
   chạy tiếp. Đã so 108 ngày có đủ hai nguồn (22/12/2026): chi, GMV và lượt bấm khớp
   từng đồng; cột đơn của bot là LƯỢT CHUYỂN ĐỔI, nên ở đây chỉ nói chuyển đổi.

   Trả {shops: [tên], ngay: [[shop, 'YYYY-MM-DD', chi, GMV, chuyển đổi, lượt bấm, 'r'|'b']],
        gio: {tên shop: giờ cuối bot có số hôm nay}, nay}.
   ============================================================ */
function adNgay(int $soNgay = 400): array {
  $pdo = db(); adTables($pdo); botTables($pdo);
  $nay = new DateTime('now', new DateTimeZone(KH_TZ));
  $hom = $nay->format('Y-m-d');
  $tu = (clone $nay)->modify('-' . $soNgay . ' days')->format('Y-m-d');
  $o = [];
  $st = $pdo->prepare('SELECT shop, date, SUM(cost) c, SUM(gmv) g, SUM(conv) v, SUM(clicks) k FROM ad_raw WHERE date >= ? GROUP BY shop, date');
  $st->execute([$tu]);
  foreach ($st->fetchAll() as $r) $o[$r['shop']][$r['date']] = [(int)$r['c'], (int)$r['g'], (int)$r['v'], (int)$r['k'], 'r'];
  $st = $pdo->prepare('SELECT shop, date, SUM(cost) c, SUM(gmv) g, SUM(orders) v, SUM(clicks) k, MAX(CASE WHEN cost > 0 THEN hour ELSE -1 END) h FROM bot_hour WHERE date >= ? GROUP BY shop, date');
  $st->execute([$tu]);
  $gio = [];
  foreach ($st->fetchAll() as $r) {
    if ($r['date'] === $hom && (int)$r['h'] >= 0) $gio[$r['shop']] = (int)$r['h'];
    if (!isset($o[$r['shop']][$r['date']])) $o[$r['shop']][$r['date']] = [(int)$r['c'], (int)$r['g'], (int)$r['v'], (int)$r['k'], 'b'];
  }
  ksort($o);
  $shops = array_map('strval', array_keys($o)); $ngay = [];
  foreach ($shops as $i => $t) { ksort($o[$t]); foreach ($o[$t] as $d => $x) $ngay[] = array_merge([$i, (string)$d], $x); }
  return ['shops' => $shops, 'ngay' => $ngay, 'gio' => (object)$gio, 'nay' => $hom];
}

/* ============================================================
   🩺 TÌNH TRẠNG — những thứ tự chạy, cái nào đang đứng (22/12/2026)

   Hub có bảy tám thứ chạy ngoài tầm mắt: bot QC, số quảng cáo mỗi sáng, quét đối
   thủ, bot chat, Flash Sale, sao lưu, Telegram. Hỏng thì hỏng trong im lặng: số
   quảng cáo từng đứng 38 ngày, lịch quét đối thủ trượt ba tuần mà không nơi nào kêu.
   Trang Hôm nay của chủ bày tất cả ra một chỗ.

   Mỗi mục {id, muc: 'ok' | 'cham' | 'hong', ten, noi, go}: `go` là trang mở ra khi
   bấm. Chỉ nói điều đọc được từ chính dữ liệu ở đây, không đoán nguyên nhân. Mục
   chưa từng chạy lần nào thì không liệt kê.
   ============================================================ */
function ttTuoi($iso): ?int { $t = is_string($iso) && $iso !== '' ? strtotime($iso) : false; return $t ? max(0, time() - $t) : null; }
function ttLau(int $g): string {
  if ($g < 90) return 'vừa xong';
  if ($g < 5400) return round($g / 60) . ' phút trước';
  if ($g < 129600) return round($g / 3600) . ' giờ trước';
  return round($g / 86400) . ' ngày trước';
}
function ttNgayVn(string $d): string { return substr($d, 8, 2) . '/' . substr($d, 5, 2); }
function ttDanhSach(): array {
  $ds = [];
  $them = function (string $id, string $muc, string $ten, string $noi, string $go = '') use (&$ds) {
    $ds[] = ['id' => $id, 'muc' => $muc, 'ten' => $ten, 'noi' => $noi, 'go' => $go];
  };
  /* một mục hỏng (bảng lạ, dữ liệu cũ) không được làm mất cả danh sách */
  $thu = function (callable $f) { try { $f(); } catch (Throwable $e) {} };
  $tz = new DateTimeZone(KH_TZ);
  $nay = new DateTime('now', $tz);

  $thu(function () use ($them) {                       // bot QC
    $s = kvGet('bot_seen', null);
    $g = ttTuoi(is_array($s) ? ($s['okAt'] ?? '') : '');
    if ($g === null) return;
    if (!empty(botCfg()['paused'])) { $them('bot', 'cham', 'Bot QC', 'Bạn đang cho bot dừng, ROAS và ngân sách đứng yên.', 'botgio'); return; }
    if ($g >= BOT_IM_PHUT * 60) $them('bot', 'hong', 'Bot QC', 'Lần cuối gửi số: ' . ttLau($g) . '. ROAS và ngân sách đang đứng yên.', 'botgio');
    else $them('bot', 'ok', 'Bot QC', 'gửi số ' . ttLau($g), 'botgio');
  });

  $thu(function () use ($them, $nay) {                 // số quảng cáo từng chiến dịch
    $pdo = db(); adTables($pdo);
    $max = (string)($pdo->query('SELECT MAX(date) FROM ad_raw WHERE cost > 0')->fetchColumn() ?: '');
    if ($max === '') return;
    /* tác vụ chạy 8h45 — trước 10 giờ thì số hôm qua chưa về là bình thường */
    $can = (clone $nay)->modify((int)$nay->format('G') >= 10 ? '-1 day' : '-2 days')->format('Y-m-d');
    $tre = (int)round((strtotime($can) - strtotime($max)) / 86400);
    if ($tre <= 0) { $them('soqc', 'ok', 'Số quảng cáo từng chiến dịch', 'có tới hết ' . ttNgayVn($max), 'adtong'); return; }
    $them('soqc', $tre >= 3 ? 'hong' : 'cham', 'Số quảng cáo từng chiến dịch',
      'Mới có tới hết ' . ttNgayVn($max) . ', thiếu ' . $tre . ' ngày. Radar, Tổng quan QC và 🔬 Khám chuyên sâu đang xem số cũ.', 'adtong');
  });

  $thu(function () use ($them, $nay) {                 // quét đối thủ
    $nh = rvNhac();
    $kws = rvKwList(false);
    if (!$kws) return;
    $cuoi = array_reduce($kws, fn($m, $k) => max($m, (string)$k['last']), '');
    $han = $nh['tasks'] ? (string)$nh['tasks'][0]['due'] : '';
    $n = count(array_filter($kws, fn($k) => $k['due']));
    if ($han === '') { $them('rival', 'ok', 'Quét đối thủ', 'lần gần nhất ' . ttNgayVn($cuoi), 'rival'); return; }
    $tre = (int)round((strtotime($nay->format('Y-m-d')) - strtotime($han)) / 86400);
    if ($tre < 2) { $them('rival', 'ok', 'Quét đối thủ', 'tới hạn, đang chờ lượt quét', 'rival'); return; }
    $them('rival', $tre >= 8 ? 'hong' : 'cham', 'Quét đối thủ',
      ($n ? $n . ' từ khoá quá hạn' : 'Gian hàng quá hạn quét') . ($cuoi !== '' ? ', lần quét gần nhất ' . ttNgayVn($cuoi) : '') . '.', 'rival');
  });

  $thu(function () use ($them) {                       // bot chat
    $g = ttTuoi(kvGet('chat_bot_at', ''));
    if ($g === null) return;
    if ($g > 600) $them('chat', 'hong', 'Bot chat', 'Lần cuối báo về: ' . ttLau($g) . '. Nút 📤 Gửi cho khách chưa chạy được.', 'chat');
    else $them('chat', 'ok', 'Bot chat', 'báo về ' . ttLau($g), 'chat');
  });

  $thu(function () use ($them) {                       // Flash Sale
    $all = kvGet('fs_ds', []) ?: [];
    $moi = null;
    foreach ($all as $x) { $g = ttTuoi($x['at'] ?? ''); if ($g !== null && ($moi === null || $g < $moi)) $moi = $g; }
    if ($moi === null) return;
    if ($moi > 6 * 3600) $them('fsale', $moi > 86400 ? 'hong' : 'cham', 'Flash Sale tự động', 'Lần cuối đọc danh sách trên Shopee: ' . ttLau($moi) . '.', 'fsale');
    else $them('fsale', 'ok', 'Flash Sale tự động', 'cập nhật ' . ttLau($moi), 'fsale');
  });

  $thu(function () use ($them) {                       // sao lưu ra ngoài máy chủ (api/xuat.php ghi mốc)
    $g = ttTuoi(kvGet('xuat_at', ''));
    if ($g === null) return;
    if ($g > 40 * 3600) $them('saoluu', $g > 4 * 86400 ? 'hong' : 'cham', 'Sao lưu dữ liệu Hub', 'Bản gần nhất: ' . ttLau($g) . '. Mở máy Mac lên cho nó chạy.', '');
    else $them('saoluu', 'ok', 'Sao lưu dữ liệu Hub', ttLau($g), '');
  });

  $thu(function () use ($them) {                       // Telegram
    $c = tgConfig();
    if ($c['token'] === '') { $them('tg', 'cham', 'Nhắc qua Telegram', 'Chưa cài bot, nên mọi lời nhắc và báo động chỉ hiện trong Hub.', 'settings'); return; }
    $co = false;
    foreach (TG_FEEDS as $f) if ($c['feeds'][$f]['on'] && tgTarget($c, $f)[0] !== '') $co = true;
    if (!$c['enabled'] || !$co) { $them('tg', 'cham', 'Nhắc qua Telegram', $c['enabled'] ? 'Chưa luồng nào có chat id.' : 'Đang tắt.', 'settings'); return; }
    $g = ttTuoi(kvGet('cron_at', ''));
    if ($g === null || $g > 2 * 3600) { $them('tg', 'hong', 'Nhắc qua Telegram', 'Lịch chạy trên máy chủ ' . ($g === null ? 'chưa chạy lần nào' : 'đứng từ ' . ttLau($g)) . ' — kiểm tra Cron Jobs của hosting.', 'settings'); return; }
    foreach (kvGet('tg_last', []) ?: [] as $f => $x)
      if (!empty($x['error'])) { $them('tg', 'hong', 'Nhắc qua Telegram', (TG_FEED_LABEL[$f] ?? $f) . ': ' . mb_substr((string)$x['error'], 0, 160, 'UTF-8'), 'settings'); return; }
    $them('tg', 'ok', 'Nhắc qua Telegram', 'đang chạy', 'settings');
  });

  $thu(function () use ($them) {                       // nhân viên sửa hàng loạt
    $x = kvGet('rev_canh', null);
    $g = ttTuoi(is_array($x) ? ($x['at'] ?? '') : '');
    if ($g === null || $g > 3 * 86400) return;
    $them('rev:' . substr((string)$x['at'], 0, 16), 'cham', (string)$x['by'] . ' sửa ' . (int)$x['n'] . ' mục trong 30 phút',
      ttLau($g) . '. Không phải bạn giao thì mở 🛡 Thay đổi của nhân viên để hoàn tác.', 'settings');
  });
  return $ds;
}
