<?php
/* ============================================================
   Marketing Hub — API đăng nhập + đồng bộ, chạy trên hosting PHP.

   Một điểm vào duy nhất: nhận JSON, trả JSON.
   Dữ liệu nằm ở máy chủ nên đây mới là thứ thật sự bảo vệ nó —
   màn hình đăng nhập ở trình duyệt chỉ là phần nhìn thấy được.

   Cùng một khuôn với api/index.php của Life Hub: đã chạy thật trên
   Hostinger nên không phải dò lại từ đầu.
   ============================================================ */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const COOKIE      = 'kh_session';
const SESSION_DAY = 60;      // phiên sống bao lâu
const FAIL_MAX    = 8;       // sai bao nhiêu lần thì khoá
const FAIL_TEN    = 25;      // cùng một TÊN sai chừng này lần (gộp mọi địa chỉ) thì khoá tên đó
const FAIL_WIN    = 900;     // trong bao nhiêu giây (15 phút)
const PULL_LIMIT  = 500;     // số bản ghi tối đa mỗi lượt kéo về

function out(array $d, int $code = 200): never {
  http_response_code($code);
  echo json_encode($d, JSON_UNESCAPED_UNICODE);
  exit;
}
function fail(string $msg, int $code = 400): never { out(['ok' => false, 'error' => $msg], $code); }

require __DIR__ . '/lib.php';

/* ---------------- mật khẩu: PBKDF2-SHA256 ----------------
   Cùng thuật toán với tools/hash-password.js, nên mã tạo ở máy bạn
   dùng được thẳng ở đây mà không cần cài gì thêm.                */
function matchHash(string $stored, string $given): bool {
  $parts = explode('$', $stored);
  if (count($parts) !== 4 || $parts[0] !== 'pbkdf2_sha256') return false;
  [, $iter, $saltB64, $hashB64] = $parts;
  $salt = base64_decode($saltB64, true);
  $want = base64_decode($hashB64, true);
  if ($salt === false || $want === false) return false;
  $got = hash_pbkdf2('sha256', $given, $salt, max(1, (int)$iter), strlen($want), true);
  return hash_equals($want, $got);   // so sánh thời gian không đổi
}
/* Tìm tài khoản ứng với tên + mật khẩu vừa gõ, hoặc null.

   Tên sai và mật khẩu sai phải mất chừng ấy thời gian và trả về chừng ấy
   lời: nếu "tên không tồn tại" trả lời nhanh hơn "sai mật khẩu" thì chỉ cần
   bấm giờ là dò ra danh sách nhân viên của bạn. Nên tên không có thì vẫn
   chạy một phép băm giả rồi mới trả lời, và câu báo lỗi giống hệt nhau. */
function userForLogin(string $name, string $given): ?array {
  $u = khUserByName($name);
  if (!$u || (int)$u['disabled'] === 1) {
    matchHash(KH_PASSWORD, $given);          // tốn đúng chừng ấy thời gian
    return null;
  }
  return matchHash((string)$u['pass_hash'], $given) ? $u : null;
}

/* ---------------- phiên đăng nhập ---------------- */
function cookiePath(): string {
  $p = str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php')));
  return ($p === '' || $p === '.') ? '/' : rtrim($p, '/') . '/';
}
function setSessionCookie(string $token, int $expires): void {
  setcookie(COOKIE, $token, [
    'expires'  => $expires,
    'path'     => cookiePath(),
    'secure'   => isHttps(),
    'httponly' => true,          // JavaScript không đọc được → kịch bản chèn mã cũng không lấy được
    'samesite' => 'Lax',
  ]);
}
function currentSession(): ?array {
  $tok = $_COOKIE[COOKIE] ?? '';
  if ($tok === '') return null;
  $st = db()->prepare('SELECT * FROM sessions WHERE token_hash = ?');
  $st->execute([hash('sha256', $tok)]);
  $row = $st->fetch();
  if (!$row) return null;
  if ($row['expires_at'] < gmdate('c')) {
    db()->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([$row['token_hash']]);
    return null;
  }
  return $row;
}
function requireAuth(): void {
  if (!currentUser()) fail('Chưa đăng nhập', 401);
}
/* Người đang mở phiên này. Đọc lại từ bảng users mỗi lượt gọi, KHÔNG lấy
   bản sao đóng băng lúc đăng nhập: gỡ một quyền hay khoá một người phải có
   tác dụng ngay, chứ không đợi tới khi họ chịu đăng xuất. */
function currentUser(): ?array {
  static $cache = false;
  if ($cache !== false) return $cache;
  $cache = null;
  $s = currentSession();
  if ($s) {
    $u = khUserById((string)($s['user_id'] ?? ''));
    /* Phiên từ bản cũ chưa gắn người dùng — hồi đó chỉ có một mật khẩu và
       nó là của bạn, nên coi như chủ, đủ quyền. */
    if (!$u && ($s['user_id'] ?? '') === '')
      $u = ['id' => '', 'name' => 'Chủ', 'role' => ($s['role'] ?? '') === 'staff' ? 'staff' : 'owner',
            'perms' => json_encode(KH_PERMS), 'disabled' => 0];
    if ($u && (int)$u['disabled'] !== 1) $cache = $u;
  }
  return $cache;
}
function roleOf(): string {
  $u = currentUser();
  return $u ? (($u['role'] ?? '') === 'staff' ? 'staff' : 'owner') : '';
}
/* Những việc chỉ chủ được làm: cấu hình Telegram, xem/đổi thiết lập máy chủ,
   đá thiết bị khác ra. Ẩn nút ở giao diện KHÔNG phải là chặn — ai cũng mở
   được bảng điều khiển trình duyệt và gọi thẳng vào đây. Chặn thật ở chỗ này. */
function requireOwner(): void {
  requireAuth();
  if (roleOf() !== 'owner') fail('Tài khoản nhân viên không mở được phần cài đặt.', 403);
}
/* Phần không đồng bộ qua items (nên khMayRow không chặn hộ) mà nhân viên được
   cấp quyền thì xem được — hiện là Theo dõi đối thủ. */
function requirePerm(string $p): void {
  requireAuth();
  if (!khMay(currentUser(), $p)) fail('Tài khoản này chưa được cấp quyền xem mục này.', 403);
}

/* ---------------- chống dò mật khẩu ---------------- */
function clientIp(): string {
  return (string)($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '?');
}
function failCount(string $k = ''): int {
  db()->prepare('DELETE FROM login_fails WHERE at < ?')->execute([time() - FAIL_WIN]);
  $st = db()->prepare('SELECT COUNT(*) c FROM login_fails WHERE ip = ?');
  $st->execute([$k !== '' ? $k : clientIp()]);
  return (int)$st->fetch()['c'];
}
/* Địa chỉ IP lấy từ một dòng tiêu đề mà người gọi tự viết được, nên đếm theo IP
   thôi thì ai đổi dòng đó mỗi lần thử là dò mật khẩu mãi không bị khoá. Đếm thêm
   theo tên đang bị thử — tên thì không đổi được. */
function failTen(string $name): string { return 'ten:' . mb_substr(khNorm($name), 0, 60, 'UTF-8'); }

/* ---------------- đọc yêu cầu ---------------- */
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fail('Chỉ nhận POST', 405);
/* Bắt buộc JSON: biểu mẫu từ trang web khác không gửi được kiểu này,
   nên đây cũng là lớp chặn giả mạo yêu cầu (CSRF) cùng với SameSite. */
if (!str_contains(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json'))
  fail('Content-Type phải là application/json', 415);

$raw = file_get_contents('php://input') ?: '';
if (strlen($raw) > 12 * 1024 * 1024) fail('Gói dữ liệu quá lớn', 413);
$in = json_decode($raw, true);
if (!is_array($in)) fail('JSON không hợp lệ');
$action = (string)($in['action'] ?? '');

/* ---------------- các hành động ---------------- */
switch ($action) {

  /* ai đang mở? dùng để biết có cần hiện màn đăng nhập không */
  case 'me': {
    $s = currentSession();
    $u = currentUser();
    out(['ok' => true, 'auth' => (bool)$u, 'server' => true,
         'role'  => $u ? roleOf() : '',
         'name'  => $u['name'] ?? '',
         'perms' => $u ? khPerms($u) : [],
         'expires' => $u ? ($s['expires_at'] ?? null) : null]);
  }

  case 'login': {
    $name = (string)($in['name'] ?? '');
    /* Ghi sẵn một lần sai rồi mới dò mật khẩu, đúng thì xoá đi ở dưới. Đếm trước, ghi sau thì
       trăm yêu cầu bắn cùng lúc đều thấy "chưa sai lần nào" và đều được thử: cái trần thành
       ra không có. */
    $cho = giuSo(function () use ($name) {
      if (failCount() >= FAIL_MAX || failCount(failTen($name)) >= FAIL_TEN) return false;
      $ghi = db()->prepare('INSERT INTO login_fails (ip, at) VALUES (?, ?)');
      $ghi->execute([clientIp(), time()]);
      $ghi->execute([failTen($name), time()]);
      return true;
    });
    if (!$cho) fail('Sai quá nhiều lần. Thử lại sau 15 phút.', 429);

    $pw   = (string)($in['password'] ?? '');

    /* Cửa cứu hộ: bỏ trống ô tên và gõ mật khẩu trong config.php thì vào
       được với quyền chủ. Cần nó cho đúng một tình huống — bạn lỡ xoá hoặc
       khoá mất tài khoản chủ của chính mình, lúc đó không còn đường nào
       khác ngoài sửa file trên máy chủ. */
    $u = null; $cuuHo = false;
    if ($pw !== '') {
      if (trim($name) === '') { $cuuHo = matchHash(KH_PASSWORD, $pw); }
      else                    { $u = userForLogin($name, $pw); }
    }
    if (!$u && !$cuuHo) {
      usleep(400000);                        // làm chậm mỗi lần thử
      $left = max(0, FAIL_MAX - failCount());
      /* Cố ý không nói sai tên hay sai mật khẩu: nói ra là ai cũng dò được
         danh sách nhân viên của bạn bằng cách gõ tên bừa. */
      fail($left > 0 ? "Tên hoặc mật khẩu không đúng. Còn $left lần thử."
                     : 'Sai quá nhiều lần. Thử lại sau 15 phút.', 401);
    }

    /* Trong lúc dò (dò cố ý chậm) chủ có thể vừa đổi mật khẩu hay khoá tài khoản này, và đã
       đá mọi máy đang mở: xem lại lần cuối, không thì máy này lọt vào sau. */
    db()->beginTransaction();
    if ($u) {
      $nay = khUserById((string)$u['id']);
      if (!$nay || (int)$nay['disabled'] === 1 || $nay['pass_hash'] !== $u['pass_hash'])
        fail('Tài khoản này vừa được đổi. Đăng nhập lại nhé.', 401);
    }
    db()->prepare('DELETE FROM login_fails WHERE ip IN (?, ?)')->execute([clientIp(), failTen($name)]);
    db()->exec("DELETE FROM sessions WHERE expires_at < '" . gmdate('c') . "'");

    $role = $u ? (($u['role'] ?? '') === 'staff' ? 'staff' : 'owner') : 'owner';
    $uid  = $u['id'] ?? '';
    $token = bin2hex(random_bytes(32));
    $exp   = time() + SESSION_DAY * 86400;
    db()->prepare('INSERT INTO sessions (token_hash, created_at, expires_at, label, role, user_id)
                   VALUES (?,?,?,?,?,?)')
        ->execute([hash('sha256', $token), gmdate('c'), gmdate('c', $exp),
                   substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 120), $role, $uid]);
    if ($uid !== '') db()->prepare('UPDATE users SET last_seen = ? WHERE id = ?')
                         ->execute([gmdate('c'), $uid]);
    db()->commit();
    setSessionCookie($token, $exp);
    out(['ok' => true, 'auth' => true, 'role' => $role,
         'name' => $u['name'] ?? 'Chủ',
         'perms' => $u ? khPerms($u) : KH_PERMS,
         'expires' => gmdate('c', $exp)]);
  }

  case 'logout': {
    $tok = $_COOKIE[COOKIE] ?? '';
    if ($tok !== '') db()->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([hash('sha256', $tok)]);
    setSessionCookie('', time() - 3600);
    out(['ok' => true, 'auth' => false]);
  }

  /* thoát mọi phiên trên mọi máy — dùng khi nghi mật khẩu bị lộ */
  case 'logout_all': {
    requireOwner();
    db()->exec('DELETE FROM sessions');
    setSessionCookie('', time() - 3600);
    out(['ok' => true, 'auth' => false]);
  }

  /* ---------------- tài khoản ---------------- */

  /* Chỉ TÊN của các tài khoản đang bật, cho bất kỳ ai đã đăng nhập. Cần để
     giao việc: chọn người phụ trách thì phải biết có những ai. Khác
     users_list ở chỗ không kèm quyền, vai trò hay số máy đang đăng nhập —
     những thứ đó vẫn chỉ chủ mới xem được. */
  case 'user_names': {
    requireAuth();
    out(['ok' => true, 'users' => db()->query(
      'SELECT id, name FROM users WHERE disabled = 0 ORDER BY name ASC')->fetchAll()]);
  }

  case 'users_list': {
    requireOwner();
    $rows = db()->query('SELECT id, name, role, perms, disabled, created_at, last_seen
                         FROM users ORDER BY role DESC, name ASC')->fetchAll();
    foreach ($rows as &$r) {
      $r['perms']    = khPerms($r);
      $r['disabled'] = (int)$r['disabled'] === 1;
      /* Số máy đang đăng nhập bằng tài khoản này — để bạn biết khoá một
         người thì thật sự có bao nhiêu máy bị đá ra. */
      $c = db()->prepare('SELECT COUNT(*) c FROM sessions WHERE user_id = ? AND expires_at >= ?');
      $c->execute([$r['id'], gmdate('c')]);
      $r['sessions'] = (int)$c->fetch()['c'];
    }
    unset($r);
    out(['ok' => true, 'users' => $rows, 'perms' => KH_PERMS]);
  }

  case 'user_save': {
    requireOwner();
    $id    = trim((string)($in['id'] ?? ''));
    $name  = trim((string)($in['name'] ?? ''));
    $pw    = (string)($in['password'] ?? '');
    $role  = ($in['role'] ?? 'staff') === 'owner' ? 'owner' : 'staff';
    $perms = array_values(array_intersect((array)($in['perms'] ?? []), KH_PERMS));
    $off   = !empty($in['disabled']);

    if ($name === '')            fail('Chưa đặt tên tài khoản');
    if (mb_strlen($name) > 40)   fail('Tên dài quá 40 ký tự');
    if ($pw !== '' && mb_strlen($pw) < 8) fail('Mật khẩu nên từ 8 ký tự trở lên');
    if ($id === '' && $pw === '')         fail('Tài khoản mới phải có mật khẩu');
    $bam = $pw === '' ? '' : khMakeHash($pw);     // băm lâu, làm xong rồi mới giữ sổ
    $me  = currentUser();

    /* Kiểm và ghi trong một lần giữ sổ: hai chủ cùng hạ quyền nhau một lúc mà mỗi bên đều
       đếm "vẫn còn hai chủ" thì cuối cùng không còn ai vào được Cài đặt. */
    db()->beginTransaction();
    $clash = khUserByName($name);
    if ($clash && $clash['id'] !== $id) fail('Đã có tài khoản tên "' . $name . '" rồi');

    $cur = $id === '' ? null : khUserById($id);
    if ($id !== '' && !$cur) fail('Không tìm thấy tài khoản này', 404);

    /* Ba lối tự khoá mình ra ngoài, chặn cả ba. Không chặn thì bạn mất quyền
       vào Cài đặt và cách duy nhất lấy lại là sửa file trên máy chủ. */
    if ($cur && $cur['id'] === ($me['id'] ?? '') && ($role !== 'owner' || $off))
      fail('Không tự hạ quyền hay tự khoá tài khoản đang dùng được. Nhờ một tài khoản chủ khác làm.');
    if ($cur && ($cur['role'] ?? '') === 'owner' && $role !== 'owner' && khOwnerCount() <= 1)
      fail('Đây là tài khoản chủ cuối cùng — hạ quyền nó thì không còn ai vào được Cài đặt.');

    $now = gmdate('c');
    if ($id === '') {
      $id = bin2hex(random_bytes(8));
      db()->prepare('INSERT INTO users (id, name, norm, pass_hash, role, perms, disabled, created_at, updated_at)
                     VALUES (?,?,?,?,?,?,?,?,?)')
          ->execute([$id, $name, khNorm($name), $bam, $role,
                     json_encode($perms, JSON_UNESCAPED_UNICODE), $off ? 1 : 0, $now, $now]);
    } else {
      db()->prepare('UPDATE users SET name=?, norm=?, role=?, perms=?, disabled=?, updated_at=? WHERE id=?')
          ->execute([$name, khNorm($name), $role,
                     json_encode($perms, JSON_UNESCAPED_UNICODE), $off ? 1 : 0, $now, $id]);
      if ($pw !== '')
        db()->prepare('UPDATE users SET pass_hash = ? WHERE id = ?')->execute([$bam, $id]);
      /* Khoá tài khoản hoặc đổi mật khẩu thì đá luôn mọi máy đang mở bằng
         tài khoản đó. Không làm thì "khoá" chỉ có nghĩa là "lần sau không
         đăng nhập lại được" — người đang mở app vẫn dùng tiếp hàng tháng. */
      if ($off || $pw !== '')
        db()->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$id]);
    }
    db()->commit();
    out(['ok' => true, 'id' => $id]);
  }

  case 'user_del': {
    requireOwner();
    $id = (string)($in['id'] ?? '');
    $me = currentUser();
    db()->beginTransaction();                     // xem user_save
    $u  = khUserById($id);
    if (!$u) fail('Không tìm thấy tài khoản này', 404);
    if ($u['id'] === ($me['id'] ?? '')) fail('Không xoá được tài khoản bạn đang dùng.');
    if (($u['role'] ?? '') === 'owner' && khOwnerCount() <= 1)
      fail('Đây là tài khoản chủ cuối cùng, xoá thì không còn ai vào được Cài đặt.');
    db()->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$id]);
    db()->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
    db()->commit();
    out(['ok' => true]);
  }

  /* kéo về những bản ghi mới hơn mốc đang giữ */
  case 'pull': {
    requireAuth();
    $u = currentUser();
    khSeen($u);
    /* Kéo theo số thứ tự máy chủ cấp — xem itemsSeq() trong lib.php */
    if (isset($in['after'])) {
      $after = max(0, (int)$in['after']);
      /* Máy đang giữ số lớn hơn mọi thứ máy chủ có: cơ sở dữ liệu vừa được
         dựng lại hay khôi phục từ bản sao lưu. Giữ nguyên số đó thì máy ấy im
         lặng không nhận gì nữa — kéo lại từ đầu, và báo để nó đẩy lại những gì
         nó có mà máy chủ vừa mất. (Máy chủ không bao giờ xoá hẳn dòng nào
         trong items, chỉ đánh dấu deleted — nên số lớn nhất không lùi.) */
      $top = (int)db()->query('SELECT IFNULL(MAX(seq), 0) m FROM items')->fetch()['m'];
      $reset = $after > $top;
      if ($reset) $after = 0;
      /* Máy kéo từ đầu báo những bộ nó đang trống (bo_xoa): dòng đã xoá của các bộ đó
         gửi xuống cũng vô ích, bỏ ngay từ câu lệnh cho lần đăng nhập đầu nhanh hơn. */
      $bo = $reset ? [] : array_values(array_filter(array_slice((array)($in['bo_xoa'] ?? []), 0, 60),
                                fn($k) => is_string($k) && preg_match('/^[a-z]{1,20}$/', $k)));
      $st = db()->prepare('SELECT kind, item_id, data, updated_at, deleted, seq FROM items
                           WHERE seq > ?' . ($bo ? ' AND NOT (deleted = 1 AND kind IN (' . implode(',', array_fill(0, count($bo), '?')) . '))' : '') . '
                           ORDER BY seq ASC LIMIT ' . PULL_LIMIT);
      $st->execute(array_merge([$after], $bo));
      $raw = $st->fetchAll();
      /* Con trỏ đi theo dòng ĐÃ ĐỌC, kể cả dòng bị lọc vì quyền — trang lọc
         sạch vẫn tiến được. */
      $cursor = $after; $rows = [];
      foreach ($raw as $r) {
        $cursor = max($cursor, (int)$r['seq']);
        $data = json_decode($r['data'], true);
        if (!khMayRow($u, (string)$r['kind'], $data)) continue;
        $rows[] = ['kind' => $r['kind'], 'item_id' => $r['item_id'], 'data' => $data,
                   'updated_at' => $r['updated_at'], 'deleted' => (bool)$r['deleted']];
      }
      /* Hết trang: nhảy con trỏ qua luôn những dòng vừa bỏ ở cuối bảng. $top đọc trước
         câu lệnh nên không bao giờ nhảy qua một dòng chưa kịp thấy. */
      if ($bo && count($raw) < PULL_LIMIT) $cursor = max($cursor, $top);
      out(['ok' => true, 'rows' => $rows, 'cursor' => $cursor, 'reset' => $reset,
           'more' => count($raw) >= PULL_LIMIT, 'now' => gmdate('c'), 'checked' => count($raw),
           'role' => roleOf(), 'name' => $u['name'] ?? '', 'perms' => khPerms($u),
           'ban' => khBan(),
           /* 🚨 bot QC hỏng → popup che mọi trang (js botAlertPop) */
           'botAlert' => (function () use ($u) { try { return botAlertFor($u); } catch (Throwable $e) { return null; } })()]);
    }
    /* Đường cũ theo mốc giờ — chỉ còn cho bản app cũ đang nằm trong bộ nhớ
       đệm của máy nào đó; lần mở sau nó tự lên bản mới. */
    $since = (string)($in['since'] ?? '');
    $st = db()->prepare('SELECT kind, item_id, data, updated_at, deleted FROM items
                         WHERE updated_at >= ? ORDER BY updated_at ASC LIMIT ' . PULL_LIMIT);
    $st->execute([$since]);
    $raw = $st->fetchAll();

    /* Đây là chỗ "không nhìn thấy phần của nhau" trở thành sự thật: dòng nào
       người này không có quyền đọc thì không rời khỏi máy chủ. Ẩn ở trình
       duyệt không tính — mở bảng điều khiển là thấy hết.

       `more` vẫn tính theo SỐ DÒNG ĐÃ ĐỌC chứ không phải số dòng trả về. Nếu
       tính theo số trả về thì một lượt lọc sạch 500 dòng sẽ ra `more=false`,
       máy gọi tưởng đã hết và dừng lại — mất toàn bộ phần đứng sau. */
    $rows = [];
    foreach ($raw as $r) {
      $data = json_decode($r['data'], true);
      if (!khMayRow($u, (string)$r['kind'], $data)) continue;
      $r['data']    = $data;
      $r['deleted'] = (bool)$r['deleted'];
      $rows[] = $r;
    }
    /* Kèm quyền hiện tại vào mỗi lượt kéo. Nhờ đó app đang mở biết ngay khi
       bạn gỡ bớt quyền của một người — không phải đợi tới lúc họ chịu tải
       lại trang, mà tới lúc đó thì phần dữ liệu cũ vẫn còn nằm trong máy họ. */
    out(['ok' => true, 'rows' => $rows, 'more' => count($raw) >= PULL_LIMIT,
         'now' => gmdate('c'), 'checked' => count($raw),
         'role' => roleOf(), 'name' => $u['name'] ?? '', 'perms' => khPerms($u)]);
  }

  /* đẩy lên — bản ghi cũ hơn thứ máy chủ đang giữ thì bỏ qua */
  case 'push': {
    requireAuth();
    $rows = $in['rows'] ?? null;
    if (!is_array($rows)) fail('Thiếu danh sách rows');
    if (count($rows) > 2000) fail('Quá nhiều bản ghi trong một lượt', 413);

    $pdo = db();
    $sel = $pdo->prepare('SELECT updated_at FROM items WHERE kind = ? AND item_id = ?');
    $ins = $pdo->prepare('INSERT INTO items (kind, item_id, data, updated_at, deleted) VALUES (?,?,?,?,?)');
    $upd = $pdo->prepare('UPDATE items SET data = ?, updated_at = ?, deleted = ? WHERE kind = ? AND item_id = ?');

    /* Nhân viên được thêm và sửa, không được xoá. Chặn ở đây chứ không chỉ
       ẩn nút, vì nút ẩn thì vẫn gọi thẳng vào địa chỉ này được. */
    $mayDelete = roleOf() === 'owner';
    $u = currentUser();
    /* 🛡 nhân viên ghi đè thì chép bản cũ trước (xem revSave ở lib.php) */
    if (!$mayDelete) revTables($pdo);
    $revMoi = 0;

    $saved = 0; $skipped = 0; $blockedRows = [];
    $pdo->beginTransaction();
    try {
      foreach ($rows as $r) {
        $kind = (string)($r['kind'] ?? '');
        $id   = (string)($r['item_id'] ?? '');
        $upAt = (string)($r['updated_at'] ?? '');
        if ($kind === '' || $id === '' || $upAt === '') { $skipped++; continue; }
        $json = json_encode($r['data'] ?? null, JSON_UNESCAPED_UNICODE);
        $del  = !empty($r['deleted']) ? 1 : 0;

        /* Không đọc được thì cũng không ghi đè được. Thiếu chỗ này thì bạn
           nhân viên luồng Facebook vẫn xoá trắng được bài TikTok của người
           kia bằng cách gọi thẳng vào đây — họ không nhìn thấy dòng đó,
           nhưng đoán được id thì vẫn ghi lên nó. */
        if (!khMayRow($u, $kind, $r['data'] ?? null, true)) {
          if (count($blockedRows) < 200) $blockedRows[] = ['kind' => $kind, 'item_id' => $id];
          continue;
        }
        /* Và không được đổi một dòng đang thuộc quyền người khác thành của
           mình — đọc bản đang có trên máy chủ để xét, chứ không tin vào bản
           vừa gửi lên. */
        $old = $pdo->prepare('SELECT data, updated_at, deleted FROM items WHERE kind = ? AND item_id = ?');
        $old->execute([$kind, $id]);
        if ($oRow = $old->fetch()) {
          if (!khMayRow($u, $kind, json_decode((string)$oRow['data'], true), true)) {
            if (count($blockedRows) < 200) $blockedRows[] = ['kind' => $kind, 'item_id' => $id];
            continue;
          }
        }

        /* Ngoại lệ duy nhất: nhân viên xoá được ẢNH chính mình tải lên (lỡ tải
           nhầm). Ảnh người khác, bảng, việc… vẫn chỉ chủ xoá. Cái ảnh vẫn còn
           trên máy chủ (bimg_del không xoá thật cho nhân viên) nên hoàn tác được. */
        $xoaAnhMinh = $del && !$mayDelete && $kind === 'bimgs' && isset($oRow) && $oRow && !$oRow['deleted']
          && (string)((json_decode((string)$oRow['data'], true) ?: [])['byName'] ?? '') === (string)($u['name'] ?? '-');
        if ($del && !$mayDelete && !$xoaAnhMinh) {
          /* Trả về ĐÚNG dòng nào bị chặn, không phải chỉ số lượng — máy gọi
             cần biết để kéo lại bản thật, nếu không nó sẽ tưởng đã xoá xong
             và hai bên lệch nhau vĩnh viễn. */
          if (count($blockedRows) < 200) $blockedRows[] = ['kind' => $kind, 'item_id' => $id];
          continue;
        }

        $sel->execute([$kind, $id]);
        $cur = $sel->fetch();
        if (!$cur)                          { $ins->execute([$kind, $id, $json, $upAt, $del]); $saved++; }
        elseif ($cur['updated_at'] < $upAt) {
          if (!$mayDelete && $oRow && revSave($pdo, $u, $kind, $id, $oRow, $del ? 'xoa' : 'sua')) $revMoi++;
          $upd->execute([$json, $upAt, $del, $kind, $id]); $saved++;
        }
        else                                { $skipped++; }
      }
      $pdo->commit();
      if (!$mayDelete) { try { revSau($pdo, $u, $revMoi); } catch (Throwable $e) {} }
    } catch (Throwable $e) {
      $pdo->rollBack();
      fail('Ghi dữ liệu lỗi', 500);
    }
    out(['ok' => true, 'saved' => $saved, 'skipped' => $skipped,
         'blocked' => $blockedRows, 'now' => gmdate('c')]);
  }

  /* ---------------- Telegram ---------------- */

  /* ---- nhận số liệu quảng cáo tự động (api/ingest.php) ----
     Danh sách thiết bị đã gửi số tới cổng. Không trả mã băm token. */
  case 'ingest_list': {
    requireOwner();
    $ds = [];
    foreach (ingestDevs() as $id => $d) {
      unset($d['hash']);
      $ds[] = ['id' => (string)$id] + $d;
    }
    out(['ok' => true, 'devices' => $ds, 'url' => apiBase() . '/ingest.php',
         'full' => (string)kvGet('ingest_full', '')]);
  }
  /* Cho phép / thu hồi / xoá một thiết bị */
  case 'ingest_set': {
    requireOwner();
    $id = (string)($in['id'] ?? '');
    db()->beginTransaction();                     // bot vẫn đang báo về và ghi vào chính danh sách này
    $devs = ingestDevs();
    if (!isset($devs[$id])) fail('Không thấy thiết bị này.', 404);
    $lam = (string)($in['do'] ?? '');
    if ($lam === 'ok')       { $devs[$id]['ok'] = true;  $devs[$id]['off'] = false; }
    elseif ($lam === 'off')  { $devs[$id]['ok'] = false; $devs[$id]['off'] = true; }
    elseif ($lam === 'del')  { unset($devs[$id]); }
    else fail('Không hiểu thao tác.');
    kvSet('ingest_devs', $devs);
    db()->commit();
    out(['ok' => true]);
  }

  /* ---- Theo dõi đối thủ — xem: quyền rival; thêm/sửa/xoá: chỉ chủ. Luật nằm ở lib.php (rv…) ---- */
  case 'rival_state': {
    requirePerm('rival');
    $pdo = db(); rvTables($pdo);
    $nh = rvNhac();
    out(['ok' => true, 'kws' => rvKwList(true),
         'mine' => $pdo->query('SELECT shop_id id, name FROM rv_mine')->fetchAll(),
         /* ⏰ Lịch quét: gian hàng (không kèm link) + việc nhắc */
         'shops' => ['n' => $nh['shops']['n'], 'last' => $nh['shops']['last'], 'every' => $nh['shops']['every'],
                     'due' => $nh['shops']['due'], 'next' => $nh['shops']['next'],
                     'list' => array_map(fn($x) => array_diff_key($x, ['links' => 1]), $nh['shops']['list'])],
         'nhac' => $nh['tasks'], 'luot' => $nh['luot']]);
  }
  /* Việc "Quét đối thủ" cho trang Hôm nay (xem rvNhac) */
  case 'rv_nhac': {
    requirePerm('rival');
    out(['ok' => true, 'tasks' => rvNhacTasks()]);
  }
  case 'rival_scans': {
    requirePerm('rival');
    $scans = rvScans((string)($in['kw_id'] ?? ''));
    /* sp: bản chụp trang Shopee của các sản phẩm có mặt trong những lần quét đó.
       (object) để PHP không biến một bảng rỗng thành [] */
    out(['ok' => true, 'scans' => $scans, 'vols' => rvVols((string)($in['kw_id'] ?? '')),
         'sp' => (object)rvSps(rvScanIds($scans))]);
  }
  /* Lần quét gần nhất của MỌI từ khoá (chính + sản phẩm) — cho hộp "Ghim thêm"
     của bảng xây dựng, khỏi phải tải lịch sử từng từ khoá một */
  case 'rival_latest': {
    requirePerm('rival');
    $kws = []; $ids = [];
    foreach (rvKwList(true) as $k) {
      $s = rvScans($k['id'], 1);
      if (!$s) continue;
      $kws[] = ['id' => $k['id'], 'kw' => $k['kw'], 'kind' => $k['kind'], 'date' => $s[0]['date'], 'items' => $s[0]['items']];
      foreach ($s[0]['items'] as $x) if (isset($x['id'])) $ids[] = (string)$x['id'];
    }
    out(['ok' => true, 'kws' => $kws, 'sp' => (object)rvSps(array_values(array_unique($ids)), 1)]);
  }
  /* Mô tả (chữ + ảnh chèn trong mô tả) của các sản phẩm đối thủ — cho hộp chi
     tiết ở Theo dõi đối thủ và cho đối thủ đã ghim ở bảng xây dựng, nên quyền
     rival HOẶC build đều xem được */
  case 'rival_desc': {
    requireAuth();
    if (!khMay(currentUser(), 'rival') && !khMay(currentUser(), 'build')) fail('Tài khoản này chưa được cấp quyền xem mục này.', 403);
    out(['ok' => true, 'desc' => (object)rvDescs(is_array($in['ids'] ?? null) ? $in['ids'] : [])]);
  }
  /* Gian hàng đối thủ: mọi gian hàng kèm các lần quét, và bản chụp trang Shopee của sản phẩm trong đó */
  case 'rival_shops': {
    requirePerm('rival');
    $shops = rvShopScans();
    out(['ok' => true, 'shops' => $shops, 'han' => rvShopHan(), 'sp' => (object)rvSps(rvShopIds($shops))]);
  }
  /* Bỏ một gian hàng khỏi Hub (cùng các lần quét). Còn khai trên Metric thì lần quét sau nó lại về. */
  case 'rival_shop_del': {
    requireOwner();
    $pdo = db(); rvTables($pdo);
    $id = (string)($in['id'] ?? '');
    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM rv_shscan WHERE shop_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM rv_shdeep WHERE shop_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM rv_shop WHERE id = ?')->execute([$id]);
    $pdo->commit();
    out(['ok' => true]);
  }
  /* ---- Ảnh của bảng xây dựng sản phẩm (xem imgSave ở lib.php) ---- */
  case 'bimg_up': {
    requirePerm('build');
    $r = imgSave((string)($in['build'] ?? ''), (string)($in['data'] ?? ''), (string)(currentUser()['name'] ?? ''));
    if (isset($r['error'])) fail($r['error'], 400);
    out(['ok' => true] + $r);
  }
  case 'bimg_del': {
    requirePerm('build');
    $iid = (string)($in['id'] ?? '');
    /* Chủ xoá thật. Nhân viên chỉ "xoá" được ảnh chính mình tải lên, và cái
       ảnh vẫn giữ trên máy chủ — để chủ hoàn tác được (🛡 Thay đổi của nhân viên). */
    if (roleOf() === 'owner') { imgDel($iid); out(['ok' => true]); }
    $st = imgDb()->prepare('SELECT by_name FROM img WHERE id = ?');
    $st->execute([$iid]);
    $r = $st->fetch();
    if ($r && (string)$r['by_name'] !== (string)(currentUser()['name'] ?? '-'))
      fail('Ảnh này do người khác tải lên — chỉ chủ xoá được.', 403);
    out(['ok' => true]);
  }
  /* ---- 🛡 Thay đổi của nhân viên — chỉ chủ (xem revSave ở lib.php) ---- */
  case 'rev_list': {
    requireOwner();
    out(['ok' => true, 'rows' => revList((int)($in['days'] ?? 14)), 'keep' => REV_KEEP_DAYS]);
  }
  case 'rev_get': {
    requireOwner();
    $r = revGet((int)($in['id'] ?? 0));
    if (!$r) fail('Không còn bản này.', 404);
    out(['ok' => true] + $r);
  }
  case 'rev_undo': {
    requireOwner();
    $ids = $in['ids'] ?? [];
    if (!is_array($ids) || !$ids) fail('Chưa chọn thay đổi nào.');
    if (count($ids) > 800) fail('Quá nhiều trong một lần.', 413);
    out(['ok' => true, 'n' => revUndo($ids, currentUser() ?? [])]);
  }
  /* Tần suất quét sâu của một gian hàng (0 = không quét sâu) */
  case 'rival_shop_save': {
    requireOwner();
    $pdo = db(); rvTables($pdo);
    $st = $pdo->prepare('UPDATE rv_shop SET every = ? WHERE id = ?');
    $st->execute([rvShSauTan($in['every'] ?? RV_SH_SAU_MD), (string)($in['id'] ?? '')]);
    if (!$st->rowCount()) fail('Không thấy gian hàng này.', 404);
    out(['ok' => true]);
  }
  case 'rival_kw_save': {
    requireOwner();
    $pdo = db(); rvTables($pdo);
    $kw = trim((string)preg_replace('/\s+/u', ' ', (string)($in['kw'] ?? '')));
    if ($kw === '' || mb_strlen($kw, 'UTF-8') > 120) fail('Từ khoá trống hoặc quá dài.');
    $id = (string)($in['id'] ?? '');
    $pdo->beginTransaction();
    foreach (rvKwList(true) as $k)
      if ($k['id'] !== $id && rvNorm($k['kw']) === rvNorm($kw)) fail('Từ khoá này đã có trong danh sách.');
    $kind = rvKind($in['kind'] ?? '');
    $up = rvKwUp(mb_substr((string)($in['up'] ?? ''), 0, 40, 'UTF-8'), $kind, $id);
    $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 300, 'UTF-8');
    $off = !empty($in['off']) ? 1 : 0;
    $every = rvTan($in['every'] ?? 7);
    if ($id !== '') {
      $st = $pdo->prepare('UPDATE rv_kw SET kw = ?, kind = ?, note = ?, off = ?, every = ?, up = ? WHERE id = ?');
      $st->execute([$kw, $kind, $note, $off, $every, $up, $id]);
      if (!$st->rowCount()) fail('Không thấy từ khoá này.', 404);
      /* Hạ cấp một từ khoá thì con của nó không còn đứng dưới được nữa — gỡ ra cho đứng riêng */
      foreach (rvKwList(true) as $k)
        if ($k['up'] === $id && RV_CAP[$k['kind']] <= RV_CAP[$kind])
          $pdo->prepare("UPDATE rv_kw SET up = '' WHERE id = ?")->execute([$k['id']]);
    } else {
      $id = 'rk' . bin2hex(random_bytes(6));
      $pdo->prepare('INSERT INTO rv_kw (id, kw, kind, note, off, every, up, created) VALUES (?,?,?,?,?,?,?,?)')
          ->execute([$id, $kw, $kind, $note, $off, $every, $up, gmdate('c')]);
    }
    $pdo->commit();
    out(['ok' => true, 'id' => $id]);
  }
  case 'rival_kw_del': {
    requireOwner();
    $pdo = db(); rvTables($pdo);
    $id = (string)($in['id'] ?? '');
    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM rv_scan WHERE kw_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM rv_vol WHERE kw_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM rv_kw WHERE id = ?')->execute([$id]);
    $pdo->prepare("UPDATE rv_kw SET up = '' WHERE up = ?")->execute([$id]);   // con đứng riêng
    $pdo->commit();
    out(['ok' => true]);
  }
  case 'rival_scan_del': {
    requireOwner();
    $pdo = db(); rvTables($pdo);
    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM rv_scan WHERE kw_id = ? AND date = ? AND src = ?')
        ->execute([(string)($in['kw_id'] ?? ''), (string)($in['date'] ?? ''), (string)($in['src'] ?? 'metric')]);
    $pdo->prepare('DELETE FROM rv_vol WHERE kw_id = ? AND date = ?')
        ->execute([(string)($in['kw_id'] ?? ''), (string)($in['date'] ?? '')]);
    $pdo->commit();
    out(['ok' => true]);
  }
  case 'rival_mine': {
    requireOwner();
    $pdo = db(); rvTables($pdo);
    $sid = preg_replace('/\D/', '', (string)($in['shop_id'] ?? ''));
    if ($sid === '') fail('Thiếu mã gian hàng.');
    if (!empty($in['on']))
      $pdo->prepare('INSERT INTO rv_mine (shop_id, name) VALUES (?, ?) ON CONFLICT(shop_id) DO UPDATE SET name = excluded.name')
          ->execute([$sid, mb_substr(trim((string)($in['name'] ?? '')), 0, 120, 'UTF-8')]);
    else $pdo->prepare('DELETE FROM rv_mine WHERE shop_id = ?')->execute([$sid]);
    out(['ok' => true]);
  }

  /* Số liệu cho mục Báo cáo Ads → Radar. Ai có quyền Shopee Ads là xem được:
     chỉ có chi phí quảng cáo, không có giá vốn. */
  /* Radar nằm trong Báo cáo Ads — quyền adreport, hoặc ads như trước khi tách */
  case 'ad_radar': {
    requireAuth();
    /* Radar (Báo cáo Ads) và 📈 Tổng quan QC dùng chung số này */
    if (!khMay(currentUser(), 'adreport') && !khMay(currentUser(), 'ads') && !khMay(currentUser(), 'adtong')) fail('Tài khoản này chưa được xem Báo cáo Ads.', 403);
    out(['ok' => true, 'moc' => (object)adMocs()] + adRadarData());
  }
  /* Mốc cải tiến sản phẩm (📈 Tổng quan QC) — thêm {key, date, note} hoặc xoá {key, del:id} */
  case 'ad_moc': {
    requireAuth();
    /* Radar (Báo cáo Ads) và 📈 Tổng quan QC dùng chung số này */
    if (!khMay(currentUser(), 'adreport') && !khMay(currentUser(), 'ads') && !khMay(currentUser(), 'adtong')) fail('Tài khoản này chưa được xem Báo cáo Ads.', 403);
    $r = adMocSet($in, (string)(currentUser()['name'] ?? ''));
    if (isset($r['error'])) fail($r['error']);
    out(['ok' => true] + $r);
  }
  /* 💬 Tin khách cần xử lý (bot chat CSKH) — xem chatList()/chatAct() */
  case 'chat_list': {
    requirePerm('chat');
    out(['ok' => true] + chatList());
  }
  case 'chat_act': {
    requirePerm('chat');
    $u = currentUser();
    $r = chatAct((string)($in['conv'] ?? ''), (string)($in['act'] ?? ''), (string)($in['text'] ?? ''), (string)($u['name'] ?? ''),
                 isset($in['tk']) ? (int)$in['tk'] : null);
    if (isset($r['error'])) fail($r['error']);
    out(['ok' => true] + chatList());
  }
  /* Dọn hàng loạt mục Cần theo dõi: {truoc: mốc giờ} = xong hết việc cũ hơn mốc,
     {mo: [conv…]} = mở lại đúng những việc vừa dọn — xem chatDon() */
  case 'chat_don': {
    requirePerm('chat');
    $r = chatDon($in, (string)(currentUser()['name'] ?? ''));
    if (isset($r['error'])) fail($r['error']);
    out(['ok' => true, 'don' => $r['don']] + chatList());
  }
  /* 🩺 Tình trạng những thứ tự chạy (trang Hôm nay của chủ) — xem ttDanhSach() */
  case 'tinh_trang': {
    requireOwner();
    out(['ok' => true, 'ds' => ttDanhSach()]);
  }
  /* Số quảng cáo cộng theo gian hàng + ngày cho trang Tổng quan — xem adNgay() */
  case 'ad_ngay': {
    requireAuth();
    $co = false;                             // quyền xem Tổng quan không thôi thì chưa đủ
    foreach (['adtong', 'adreport', 'ads'] as $q) if (khMay(currentUser(), $q)) $co = true;
    if (!$co) fail('Tài khoản này chưa được xem số quảng cáo.', 403);
    out(['ok' => true] + adNgay());
  }
  /* 🎓 Dạy bot: thêm / xoá một điều bot cần biết — xem chatDay() */
  case 'chat_day': {
    requirePerm('chat');
    $r = chatDay($in, (string)(currentUser()['name'] ?? ''));
    if (isset($r['error'])) fail($r['error']);
    out(['ok' => true] + chatList());
  }
  /* Bot ROAS theo giờ: quyền botgio riêng (từ 21/11/2026 — trước đó đi theo
     Báo cáo Ads, nên nhân viên chưa được mở bot vẫn tự vào xem được) */
  /* ⚡ Flash Sale của Shop (đề xuất + danh sách trên Shopee) — đi theo quyền botgio */
  case 'fs_view': {
    requirePerm('botgio');
    out(['ok' => true] + fsView());
  }
  case 'bot_view': {
    requirePerm('botgio');
    out(['ok' => true] + botView());
  }
  /* 🔬 Khám chuyên sâu một quảng cáo (Bot giờ → bấm vào quảng cáo): số từng ngày
     ~200 ngày của MỘT chiến dịch từ kho thô ad_raw — đủ để so 1 tuần / 1 tháng /
     3 tháng và cả 3 tháng trước đó. Đi theo quyền botgio, không cần Báo cáo Ads. */
  case 'bot_kham': {
    requirePerm('botgio');
    $key = (string)($in['key'] ?? '');
    $p = strrpos($key, '|');
    if ($p === false) fail('Thiếu chiến dịch.');
    out(['ok' => true] + botKham(substr($key, 0, $p), substr($key, $p + 1)));
  }
  /* Dừng / chạy lại bot — chỉ chủ. key rỗng = cả bot, "shop|cid" = một chiến dịch */
  case 'bot_pause': {
    requireOwner();
    $key = mb_substr(trim((string)($in['key'] ?? '')), 0, 170, 'UTF-8');
    out(['ok' => true, 'cfg' => botPause(!empty($in['on']), $key, (string)(currentUser()['name'] ?? 'chủ'))]);
  }
  /* Chọn chiến dịch cho bot quản / thôi quản (Bot giờ → Tất cả quảng cáo) — chỉ chủ */
  case 'bot_pick': {
    requireOwner();
    $key = mb_substr(trim((string)($in['key'] ?? '')), 0, 170, 'UTF-8');
    $p = strrpos($key, '|');
    if ($p === false || !preg_match('/^\d{3,20}$/', substr($key, $p + 1))) fail('Thiếu chiến dịch.');
    out(['ok' => true, 'cfg' => botPick($key, !empty($in['on']), (string)($in['title'] ?? ''), (string)(currentUser()['name'] ?? 'chủ'))]);
  }
  case 'bot_dn': {
    requireOwner();
    $key = mb_substr(trim((string)($in['key'] ?? '')), 0, 170, 'UTF-8');
    $p = strrpos($key, '|');
    if ($p === false || !preg_match('/^\d{3,20}$/', substr($key, $p + 1))) fail('Thiếu chiến dịch.');
    out(['ok' => true, 'cfg' => botDn($key, !empty($in['on']), (string)(currentUser()['name'] ?? 'chủ'))]);
  }
  case 'bot_setup': {
    requireOwner();
    $r = botSetup(is_array($in['items'] ?? null) ? $in['items'] : []);
    if (isset($r['error'])) fail($r['error']);
    out(['ok' => true, 'cfg' => $r]);
  }
  case 'bot_san': {
    requireOwner();
    $key = mb_substr(trim((string)($in['key'] ?? '')), 0, 170, 'UTF-8');
    if ($key === '' || strpos($key, '|') === false) fail('Thiếu chiến dịch.');
    $raw = trim(str_replace(',', '.', (string)($in['san'] ?? '')));
    if ($raw !== '' && (!is_numeric($raw) || (float)$raw < 1 || (float)$raw > 50)) fail('ROAS sàn phải là số từ 1 đến 50 (để trống = bot tự tính).');
    out(['ok' => true, 'cfg' => botSan($key, $raw === '' ? null : (float)$raw)]);
  }
  /* Gợi ý nâng ROAS mục tiêu, dạng việc cho trang Hôm nay (xem adTgTasks) */
  case 'ad_tg_up': {
    requireAuth();
    if (!khMay(currentUser(), 'adreport') && !khMay(currentUser(), 'ads')) fail('Tài khoản này chưa được xem Báo cáo Ads.', 403);
    out(['ok' => true, 'tasks' => adTgTasks()]);
  }
  /* "Đã xử lý" một gợi ý — xem adTgMute() */
  case 'ad_tg_mute': {
    requireAuth();
    if (!khMay(currentUser(), 'adreport') && !khMay(currentUser(), 'ads')) fail('Tài khoản này chưa được xem Báo cáo Ads.', 403);
    if (!adTgMute((string)($in['id'] ?? ''))) fail('Gợi ý này không còn nữa.', 404);
    out(['ok' => true]);
  }

  /* Trả về cấu hình để hiện lên màn Cài đặt. KHÔNG trả mã bot —
     chỉ nói là "đã có" hay chưa. */
  case 'tg_get': {
    requireOwner();
    $c = tgConfig();
    $key = kvBiMat('cron_key', 16);
    $tasks = kvGet('reminders', []) ?: [];
    $byFeed = array_fill_keys(TG_FEEDS, 0);
    foreach ($tasks as $t) {
      $f = (string)($t['feed'] ?? 'booking');
      if (isset($byFeed[$f])) $byFeed[$f]++;
    }
    out(['ok' => true,
         'enabled'  => (bool)$c['enabled'],
         'chat'     => (string)$c['chat'],
         'feeds'    => $c['feeds'],
         'hasToken' => $c['token'] !== '',
         'cronKey'  => $key,
         'cronUrl'  => apiBase() . '/cron.php?key=' . $key,
         'hookUrl'  => apiBase() . '/tg.php',
         'hook'     => kvGet('tg_hook', null),
         'tasks'    => count($tasks),
         'byFeed'   => $byFeed,
         'snoozed'  => count(kvGet('tg_snooze', []) ?: []),
         'last'     => kvGet('tg_last', null),
         'tz'       => KH_TZ]);
  }

  case 'tg_save': {
    requireOwner();
    db()->beginTransaction();
    $c = tgConfig();
    $tok = trim((string)($in['token'] ?? ''));
    /* để trống nghĩa là giữ mã cũ — vì màn hình không bao giờ nhìn thấy mã cũ */
    if ($tok !== '') $c['token'] = $tok;
    if (!empty($in['clearToken'])) $c['token'] = '';
    $c['chat']    = trim((string)($in['chat'] ?? $c['chat']));
    $c['enabled'] = !empty($in['enabled']);

    $changedHours = [];
    if (is_array($in['feeds'] ?? null)) {
      foreach (TG_FEEDS as $f) {
        if (!is_array($in['feeds'][$f] ?? null)) continue;
        $g = $in['feeds'][$f];
        $oldHour = (int)$c['feeds'][$f]['hour'];
        $c['feeds'][$f] = [
          'on'    => !empty($g['on']),
          'chat'  => trim((string)($g['chat'] ?? '')),
          'topic' => trim((string)($g['topic'] ?? '')),
          'hour'  => max(0, min(23, (int)($g['hour'] ?? $oldHour))),
          'lead'  => max(0, min(30, (int)($g['lead'] ?? $c['feeds'][$f]['lead']))),
        ];
        if ($c['feeds'][$f]['hour'] !== $oldHour) $changedHours[] = $f;
      }
    }
    if ($c['enabled'] && $c['token'] === '') fail('Bật nhắc thì phải có mã bot.');
    if ($c['enabled']) {
      $anyChat = false;
      foreach (TG_FEEDS as $f) {
        if (!$c['feeds'][$f]['on']) continue;
        [$chat, ] = tgTarget($c, $f);
        if ($chat !== '') { $anyChat = true; break; }
      }
      if (!$anyChat) fail('Luồng nào đang bật cũng chưa có chat id — điền chat id chung, hoặc riêng cho từng luồng.');
    }
    kvSet('tg', $c);

    /* Đổi giờ nhắc giữa ngày: quên "hôm nay đã nhắc rồi" của luồng đó đi,
       để giờ mới thật sự có hiệu lực ngay hôm nay chứ không phải sang mai. */
    if ($changedHours) {
      $last = kvGet('tg_last', []) ?: [];
      foreach ($changedHours as $f) unset($last[$f]);
      kvSet('tg_last', (object)$last);
    }
    db()->commit();
    out(['ok' => true, 'rescheduled' => $changedHours]);
  }

  case 'tg_test': {
    requireOwner();
    $c = tgConfig();
    if ($c['token'] === '') fail('Chưa có mã bot.');
    $feed = (string)($in['feed'] ?? '');
    $list = in_array($feed, TG_FEEDS, true) ? [$feed] : TG_FEEDS;
    $sent = [];
    foreach ($list as $f) {
      if (!$c['feeds'][$f]['on'] && count($list) > 1) continue;
      [$chat, $topic] = tgTarget($c, $f);
      if ($chat === '') { if (count($list) === 1) fail('Luồng này chưa có chat id.'); continue; }
      [$ok, $msg] = tgSend($c['token'], $chat,
        '✅ <b>Marketing Hub · ' . TG_FEED_LABEL[$f] . "</b>\nLuồng này nối được rồi. Mỗi ngày lúc "
        . (int)$c['feeds'][$f]['hour'] . ' giờ bạn sẽ nhận việc ở đây.', $topic);
      if (!$ok) fail(TG_FEED_LABEL[$f] . ': ' . $msg);
      $sent[] = TG_FEED_LABEL[$f];
    }
    if (!$sent) fail('Không luồng nào đang bật và có chat id.');
    out(['ok' => true, 'sent' => $sent]);
  }

  /* Gửi báo cáo ngày vào Telegram. Khác tg_test ở chỗ KHÔNG đòi quyền chủ:
     người bấm nút là nhân viên nạp file. Đổi lại, chữ bị bọc lại ở đây — có
     tiêu đề cố định và tên người gửi — nên đây không thành một đường để nhắn
     gì tuỳ ý vào Telegram của chủ. */
  case 'tg_report': {
    requireAuth();
    $u = currentUser();
    if (!$u || !khMay($u, 'ads')) fail('Tài khoản này không có quyền Shopee Ads.', 403);
    $c = tgConfig();
    if ($c['token'] === '') fail('Chưa có mã bot.');
    [$chat, $topic] = tgTarget($c, 'ads');
    if ($chat === '') fail('Luồng Shopee Ads chưa có chat id. Chủ vào Cài đặt để nối trước.');
    $body = mb_substr((string)($in['text'] ?? ''), 0, 3500, 'UTF-8');
    if (trim($body) === '') fail('Không có gì để gửi.');
    $text = "📊 <b>Báo cáo quảng cáo</b>\n<i>" . tgEsc($u['name'] ?? 'nhân viên')
          . " gửi từ Marketing Hub</i>\n\n" . tgEsc($body);
    [$ok, $msg] = tgSend($c['token'], $chat, $text, $topic);
    if (!$ok) fail('Telegram: ' . $msg);
    out(['ok' => true]);
  }

  /* bật/tắt đường về: Telegram gọi ngược vào api/tg.php khi bạn bấm nút */
  case 'tg_hook': {
    requireOwner();
    $c = tgConfig();
    if ($c['token'] === '') fail('Chưa có mã bot.');
    if (!empty($in['off'])) {
      [$ok, $msg] = tgApi($c['token'], 'deleteWebhook', []);
      if (!$ok) fail((string)$msg);
      kvSet('tg_hook', null);
      out(['ok' => true, 'hook' => null]);
    }
    if (!isHttps())
      fail('Telegram chỉ gọi ngược được qua https. Bật SSL cho tên miền rồi thử lại.');
    $secret = kvBiMat('tg_secret', 24);
    $url = apiBase() . '/tg.php';
    [$ok, $msg] = tgApi($c['token'], 'setWebhook', [
      'url' => $url, 'secret_token' => $secret,
      'allowed_updates' => ['message', 'callback_query'],
      'drop_pending_updates' => 'true',
    ]);
    if (!$ok) fail((string)$msg);
    $hook = ['url' => $url, 'at' => gmdate('c')];
    kvSet('tg_hook', $hook);
    out(['ok' => true, 'hook' => $hook]);
  }

  /* app đẩy lên danh sách việc kèm ngày hẹn — cron đọc lại mỗi sáng */
  case 'remind_set': {
    /* Chỉ tài khoản chủ. Danh sách trên máy chủ là MỘT bản, ai đẩy sau thì
       đè lên — mà từ khi mỗi người một bộ quyền, người chỉ thấy một luồng
       bài đăng sẽ soạn ra một danh sách chỉ có việc của họ. Để họ đẩy thì
       sáng hôm sau Telegram thôi nhắc mọi thứ còn lại. js/sync.js cũng chặn,
       nhưng cái chặn thật là chỗ này. */
    requireOwner();
    $tasks = $in['tasks'] ?? null;
    if (!is_array($tasks)) fail('Thiếu danh sách tasks');
    if (count($tasks) > 500) $tasks = array_slice($tasks, 0, 500);
    db()->beginTransaction();
    kvSet('reminders', array_values($tasks));
    kvSet('reminders_at', gmdate('c'));
    /* Danh bạ sản phẩm để bot khớp tên bạn nhắn. Cùng lý lẽ với danh sách
       nhắc: app soạn sẵn, PHP chỉ so chuỗi. */
    if (is_array($in['products'] ?? null))
      kvSet('products', array_slice(array_values($in['products']), 0, 300));
    db()->commit();
    out(['ok' => true, 'tasks' => count($tasks)]);
  }

  /* vài con số để hiện trong Cài đặt */
  case 'stats': {
    requireOwner();
    $n = (int)db()->query('SELECT COUNT(*) c FROM items WHERE deleted = 0')->fetch()['c'];
    $d = (int)db()->query('SELECT COUNT(*) c FROM items WHERE deleted = 1')->fetch()['c'];
    $s = (int)db()->query('SELECT COUNT(*) c FROM sessions')->fetch()['c'];
    $last = db()->query('SELECT MAX(updated_at) m FROM items')->fetch()['m'];
    global $DB_FILE, $KH_DB_IN_WEB, $KH_CONFIG, $KH_DATA_DIR;
    /* Trả về cả CHỖ ĐỂ file, không chỉ kích thước. Đây là câu hỏi duy nhất
       trả lời được "lần cập nhật code tới có xoá mất dữ liệu không", mà nhìn
       từ trình duyệt thì không có cách nào khác để biết. */
    out(['ok' => true, 'records' => $n, 'trashed' => $d, 'devices' => $s, 'last' => $last,
         'size' => is_file($DB_FILE) ? filesize($DB_FILE) : 0,
         'db' => $DB_FILE, 'cfg' => $KH_CONFIG, 'inWeb' => (bool)$KH_DB_IN_WEB,
         'safeDir' => $KH_DATA_DIR]);
  }

  default: fail('Không hiểu yêu cầu: ' . $action, 404);
}
