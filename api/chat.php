<?php
/* ============================================================
   chat.php — cổng của bot chat CSKH (sapo-chatbot, chạy trên VPS)

     POST {token, label, do:"sync", items:[…], tl:[…], kq:[…]}  → {ok, lenh:[…]}

   items: việc mới (khách chờ trả lời, kèm bản nháp AI), tl: hội thoại shop đã
   trả lời trong Sapo, kq: kết quả các lệnh gửi trang web đã nhờ.
   Token ghép nối giống api/bot.php: lần đầu Hub để CHỜ, chủ vào Cài đặt →
   Nhận số liệu quảng cáo tự động → Cho phép. Luật ở chatBot() trong api/lib.php;
   bản Node trong serve.js.
   ============================================================ */
declare(strict_types=1);

require __DIR__ . '/lib.php';

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function chatOut(array $d, int $code = 200): never {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($d, JSON_UNESCAPED_UNICODE);
  exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') chatOut(['ok' => false, 'error' => 'Cổng này chỉ nhận POST từ bot.'], 405);
$raw = (string)file_get_contents('php://input');
if (strlen($raw) > 2 * 1024 * 1024) chatOut(['ok' => false, 'error' => 'Gói quá lớn.'], 413);
$in = json_decode($raw, true);
if (!is_array($in)) chatOut(['ok' => false, 'error' => 'Không đọc được JSON.'], 400);

$tok = (string)($in['token'] ?? '');
if (strlen($tok) < 32) chatOut(['ok' => false, 'error' => 'Thiếu token.'], 400);
[$tt, $devId] = ingestDevice($tok, (string)($in['label'] ?? 'Bot chat CSKH'));
if ($tt !== 'ok')
  chatOut(['ok' => false, 'pending' => $tt === 'pending',
           'error' => $tt === 'pending'
             ? 'Chờ chủ cho phép: Marketing Hub → Cài đặt → Nhận số liệu quảng cáo tự động → Cho phép.'
             : 'Thiết bị này đã bị thu hồi quyền gửi.'], 403);

kvSet('chat_bot_at', gmdate('Y-m-d\TH:i:s\Z'));
chatOut(chatBot($in));
