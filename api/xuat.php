<?php
/* ============================================================
   xuat.php — cổng tải bản sao dữ liệu, để sao lưu RA NGOÀI máy chủ.

   Máy của chủ gọi mỗi ngày, kéo về:
     · một bản chụp nhất quán của cơ sở dữ liệu,
     · các tệp nằm cạnh nó (ảnh chấm công, tệp tải lên) và config.php,
     · ảnh của Xây dựng SP: chúng nằm trong một cơ sở dữ liệu riêng
       (kolhub-img.sqlite) nên bản chụp trên không có — đưa ra từng ảnh như từng
       tệp, máy của chủ chỉ phải tải ảnh mới.

   Bảo vệ: chỉ nhận POST kèm khoá ở header X-Backup-Key. Khoá là 64 ký tự
   ngẫu nhiên, CHỈ nằm trên máy của chủ; ở đây chỉ có SHA-256 của nó, nên
   đọc được mã nguồn cũng không suy ra khoá. Thiếu hoặc sai khoá → 404, y
   như không có trang này. Đổi khoá = đổi XUAT_HASH rồi đưa lên lại.

   Cổng này CHỈ ĐỌC dữ liệu. Nó chỉ ghi hai thứ: một file tạm (bản chụp CSDL)
   cạnh file dữ liệu, gửi xong thì xoá; và mốc giờ lần tải gần nhất (kv xuat_at)
   để trang Hôm nay biết sao lưu còn chạy.

   Lệnh (ô POST `what`):
     info              → JSON: cỡ CSDL + danh sách tệp kèm theo
     db                → bản chụp CSDL nén gzip (X-Size, X-Sha256 = của bản chưa nén)
     file, name=<tên>  → một tệp có trong danh sách của `info`
   ============================================================ */
declare(strict_types=1);

const XUAT_HASH = '47a7de5a52c25875e59b5541fc9acddde90ed8bf555ed79a0b04672611848b18';
/* Thư mục con (cạnh file dữ liệu) được phép tải. Không quét cả thư mục dữ
   liệu: nếu ai đó trỏ DB_FILE ra thư mục nhà thì sẽ thành tải cả máy chủ. */
const XUAT_DIRS = ['photos', 'uploads'];

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

$khoa = (string)($_SERVER['HTTP_X_BACKUP_KEY'] ?? '');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || strlen($khoa) !== 64
    || !hash_equals(XUAT_HASH, hash('sha256', $khoa))) {
  usleep(250000);
  http_response_code(404);
  exit;
}

require __DIR__ . '/lib.php';

@ini_set('zlib.output_compression', '0');
@set_time_limit(900);

function xuatLoi(string $msg, int $code = 500) {
  http_response_code($code);
  header('Content-Type: text/plain; charset=utf-8');
  echo $msg;
  exit;
}

/* Danh sách tệp kèm theo: tên → đường dẫn thật. Tên do máy chủ tự liệt kê,
   lệnh `file` chỉ nhận đúng một tên trong danh sách này. */
function xuatTep(): array {
  global $DB_FILE;
  $ra = [];
  foreach (get_included_files() as $f)
    if (basename($f) === 'config.php') { $ra['config.php'] = $f; break; }
  $goc = dirname((string)$DB_FILE);
  foreach (XUAT_DIRS as $sub) {
    $d = $goc . '/' . $sub;
    if (!is_dir($d)) continue;
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($d, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $f) {
      if (!$f->isFile() || $f->isLink()) continue;
      $ten = $f->getFilename();
      if ($ten === '' || $ten[0] === '.' || preg_match('/\.(sqlite|db|tmp)\b/i', $ten)) continue;
      $ra[$sub . '/' . ltrim(str_replace('\\', '/', substr($f->getPathname(), strlen($d))), '/')] = $f->getPathname();
      if (count($ra) >= 50000) break 2;
    }
  }
  return $ra;
}

/* Ảnh Xây dựng SP: tên → id. Ảnh không bao giờ bị sửa (sửa = ảnh mới) nên giờ tải
   lên là đủ để máy của chủ biết đã có rồi hay chưa. */
const XUAT_ANH = 'anh-xay-dung/';
function xuatAnh(): array {
  global $DB_FILE;
  if (!function_exists('imgDb') || !is_file(dirname((string)$DB_FILE) . '/kolhub-img.sqlite')) return [];
  $duoi = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
  $ra = [];
  foreach (imgDb()->query('SELECT id, mime, LENGTH(data) co, at FROM img ORDER BY at') as $r) {
    $id = (string)$r['id'];
    if (!preg_match('/^[A-Za-z0-9]{4,40}$/', $id)) continue;
    $ra[XUAT_ANH . $id . '.' . ($duoi[$r['mime']] ?? 'bin')] = ['id' => $id, 'size' => (int)$r['co'], 'mtime' => (int)(strtotime((string)$r['at']) ?: 0)];
  }
  return $ra;
}

function xuatGui(string $duong, string $kieu) {
  while (ob_get_level()) ob_end_clean();
  header('Content-Type: ' . $kieu);
  header('Content-Length: ' . filesize($duong));
  header('X-Sha256: ' . hash_file('sha256', $duong));
  readfile($duong);
  exit;
}

$what = (string)($_POST['what'] ?? 'info');

if ($what === 'info') {
  $tep = [];
  foreach (xuatTep() as $ten => $duong)
    $tep[] = ['name' => $ten, 'size' => (int)@filesize($duong), 'mtime' => (int)@filemtime($duong)];
  try {
    foreach (xuatAnh() as $ten => $x) $tep[] = ['name' => $ten, 'size' => $x['size'], 'mtime' => $x['mtime']];
  } catch (Throwable $e) { xuatLoi('Không đọc được kho ảnh: ' . $e->getMessage()); }
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode(['ok' => true, 'db_size' => (int)@filesize((string)$DB_FILE), 'db_name' => basename((string)$DB_FILE),
                    'sqlite' => (string)db()->query('select sqlite_version()')->fetchColumn(),
                    'time' => time(), 'files' => $tep], JSON_UNESCAPED_UNICODE);
  exit;
}

if ($what === 'file') {
  $ten = (string)($_POST['name'] ?? '');
  if (strncmp($ten, XUAT_ANH, strlen(XUAT_ANH)) === 0) {
    $x = xuatAnh()[$ten] ?? null;
    $r = $x ? imgGet($x['id']) : null;
    if (!$r) xuatLoi('Không có ảnh này.', 404);
    while (ob_get_level()) ob_end_clean();
    header('Content-Type: application/octet-stream');
    header('Content-Length: ' . strlen((string)$r['data']));
    header('X-Sha256: ' . hash('sha256', (string)$r['data']));
    echo $r['data'];
    exit;
  }
  $ds = xuatTep();
  if (!isset($ds[$ten]) || !is_file($ds[$ten])) xuatLoi('Không có tệp này.', 404);
  xuatGui($ds[$ten], 'application/octet-stream');
}

if ($what === 'db') {
  $dir = dirname((string)$DB_FILE);
  foreach (glob($dir . '/.xuat-*.sqlite.tmp') ?: [] as $cu)        // bản tạm sót lại từ lần bị ngắt giữa chừng
    if ((int)@filemtime($cu) < time() - 3600) @unlink($cu);
  $tam = $dir . '/.xuat-' . bin2hex(random_bytes(8)) . '.sqlite.tmp';
  register_shutdown_function(function () use ($tam) { @unlink($tam); });
  try {
    db()->exec('VACUUM INTO ' . db()->quote($tam));                // bản chụp nhất quán, không chặn người đang dùng
  } catch (Throwable $e) {
    xuatLoi('Không chụp được cơ sở dữ liệu: ' . $e->getMessage());
  }
  if (!is_file($tam) || filesize($tam) < 512) xuatLoi('Bản chụp cơ sở dữ liệu rỗng.');
  while (ob_get_level()) ob_end_clean();
  header('Content-Type: application/gzip');
  header('X-Size: ' . filesize($tam));
  header('X-Sha256: ' . hash_file('sha256', $tam));
  $nen = deflate_init(ZLIB_ENCODING_GZIP, ['level' => 6]);
  $vao = fopen($tam, 'rb');
  while (!feof($vao)) { echo deflate_add($nen, (string)fread($vao, 1 << 20), ZLIB_NO_FLUSH); flush(); }
  fclose($vao);
  echo deflate_add($nen, '', ZLIB_FINISH);
  try { kvSet('xuat_at', gmdate('Y-m-d\TH:i:s\Z')); } catch (Throwable $e) {}
  exit;
}

xuatLoi('Lệnh không hợp lệ.', 400);
