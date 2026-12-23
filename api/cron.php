<?php
/* ============================================================
   cron.php — đẩy việc cần làm về Telegram, mỗi luồng một giờ riêng.

   Vì sao phải có file này: app là trang web tĩnh, đóng tab là nó
   không còn chạy nữa. Muốn 8 giờ sáng có tin nhắn thì phải có thứ
   khác chạy thay — đó là lịch cron của hosting gọi vào đây.

   Đặt trong Hostinger → Cron Jobs, chạy mỗi 15 phút:
     curl -s "https://TEN-MIEN/api/cron.php?key=KHOA" > /dev/null

   Gọi dày cũng không sao. File này nhớ HÔM NAY ĐÃ GỬI NHỮNG VIỆC NÀO
   (chứ không phải "hôm nay gửi rồi") — nên việc mới hẹn lúc 10 giờ, hay
   việc bạn bấm hoãn 4 tiếng, lần chạy sau vẫn nhắc được, còn việc đã
   nhắc rồi thì không nhắc lại.

   Thêm &force=1 để gửi ngay bất kể giờ giấc — dùng lúc kiểm tra.
   ============================================================ */
declare(strict_types=1);

header('Content-Type: text/plain; charset=utf-8');
header('Cache-Control: no-store');

require __DIR__ . '/lib.php';

function done(string $msg): never { echo $msg . "\n"; exit; }

/* ---- khoá riêng: địa chỉ này không có cookie đăng nhập nào bảo vệ ---- */
$key  = (string)($_GET['key'] ?? '');
$want = (string)(kvGet('cron_key', '') ?: '');
if ($want === '') {
  http_response_code(503);
  done('Chưa có khoá cron. Mở app → Cài đặt → Nhắc qua Telegram để tạo.');
}
if (!hash_equals($want, $key)) {
  http_response_code(403);
  sleep(1);
  done('Sai khoá.');
}

/* mốc "lịch có chạy không" cho 🩺 Tình trạng ở trang Hôm nay */
try { kvSet('cron_at', gmdate('Y-m-d\TH:i:s\Z')); } catch (Throwable $e) {}

/* 🚨 bot QC im lặng quá 20 phút → Telegram (botAlertKiemIm trong lib.php). Chạy TRƯỚC công tắc
   "bật nhắc": báo động bot không phụ thuộc lịch nhắc việc. */
try { botAlertKiemIm(); } catch (Throwable $e) {}

$c = tgConfig();
if (!$c['enabled'])       done('Đang tắt nhắc.');
if ($c['token'] === '')   done('Chưa đặt mã bot.');

$tz    = new DateTimeZone(KH_TZ);
$nowVn = new DateTime('now', $tz);
$today = $nowVn->format('Y-m-d');
$hour  = (int)$nowVn->format('G');
$force = !empty($_GET['force']);
$nowIso = $nowVn->format('c');

/* Mỗi lúc chỉ một lượt được gửi. Telegram chậm thì một lượt kéo dài cả phút, lượt sau vào
   chồng lên là tin ra lộn xộn. Khoá bằng tệp: lượt trước có chết giữa chừng thì máy chủ tự
   nhả, không bao giờ kẹt. Hosting không cho khoá tệp thì cứ chạy như thường. */
$khoa = @fopen($DB_FILE . '.lich', 'c');
$ban  = 0;
if ($khoa && !@flock($khoa, LOCK_EX | LOCK_NB, $ban) && $ban) done('Lượt trước chưa gửi xong.');

/* ---- việc nào tới hạn ----
   Danh sách do app đẩy lên, mỗi việc mang một ngày hẹn tuyệt đối. Nhờ
   vậy cron vẫn nhắc đúng cả khi bạn cả tuần không mở app.

   Trả [việc của luồng này tới hạn mà không đang bị hoãn, phần chưa nhắc hôm nay]. Đọc thẳng
   từ sổ mỗi lần gọi: gửi mười hai tin mất cả chục giây, trong lúc đó bạn có thể đã bấm xong,
   dời hay hoãn một việc đứng sau. */
$canNhac = function (string $feed, string $limit) use ($today): array {
  $tasks = kvGet('reminders', []) ?: [];
  /* cộng việc máy chủ tự dựng: gợi ý nâng ROAS mục tiêu (adTgTasks) — hỏng thì
     bỏ qua, đừng để nó làm tắt cả đợt nhắc */
  try { $tasks = array_merge($tasks, adTgTasks()); } catch (Throwable $e) {}
  /* và việc "Quét đối thủ" khi có từ khoá / gian hàng tới hạn (rvNhac) */
  try { $tasks = array_merge($tasks, rvNhacTasks()); } catch (Throwable $e) {}
  /* Mốc hoãn lưu theo UTC nên so sánh chuỗi thẳng được, không phải lo lệch múi giờ. */
  $utcNow = gmdate('Y-m-d\TH:i:s\Z');
  $snooze = kvGet('tg_snooze', []) ?: [];
  $due = array_values(array_filter($tasks, function ($t) use ($feed, $limit, $snooze, $utcNow) {
    $f = (string)($t['feed'] ?? 'booking');
    if ($f !== $feed) return false;
    if ((string)($t['due'] ?? '') === '' || $t['due'] > $limit) return false;
    return (string)($snooze[(string)($t['id'] ?? '')] ?? '') <= $utcNow;
  }));
  /* Đã nhắc việc nào hôm nay rồi thì thôi. Nhớ theo TỪNG VIỆC chứ không
     phải theo ngày — nếu không thì đổi giờ nhắc giữa ngày, hoặc bấm hoãn
     rồi hết hạn hoãn, đều sẽ bị chặn im lặng. */
  $L    = (kvGet('tg_last', []) ?: [])[$feed] ?? [];
  $sent = ((string)($L['date'] ?? '') === $today) ? (array)($L['ids'] ?? []) : [];
  return [$due, array_values(array_filter($due, fn($t) => !in_array((string)($t['id'] ?? ''), $sent, true)))];
};
/* Sửa phần của một luồng trong sổ "hôm nay đã nhắc gì": $sua nhận danh sách đã nhắc, trả danh
   sách mới và những ô cần ghi kèm. */
$ghiLast = function (string $feed, callable $sua) use ($today, $nowIso): void {
  giuSo(function () use ($feed, $sua, $today, $nowIso) {
    $last = kvGet('tg_last', []) ?: [];
    $L = $last[$feed] ?? [];
    [$ids, $them] = $sua((string)($L['date'] ?? '') === $today ? array_values((array)($L['ids'] ?? [])) : []);
    $last[$feed] = ['date' => $today, 'ids' => array_values(array_unique($ids)), 'at' => $nowIso] + $them;
    kvSet('tg_last', $last);
  });
};

/* Dọn các lệnh hoãn đã hết hạn cho bảng khỏi phình */
giuSo(function () {
  $sn  = kvGet('tg_snooze', []) ?: [];
  $con = array_filter($sn, fn($den) => (string)$den > gmdate('Y-m-d\TH:i:s\Z'));
  if (count($con) !== count($sn)) kvSet('tg_snooze', (object)$con);
});

$report = [];

foreach (TG_FEEDS as $feed) {
  $g = $c['feeds'][$feed];
  $label = TG_FEED_LABEL[$feed];

  if (!$g['on']) { $report[] = "$label: tắt"; continue; }

  [$chat, $topic] = tgTarget($c, $feed);
  if ($chat === '') { $report[] = "$label: chưa có chat id"; continue; }

  if (!$force && $hour < $g['hour']) {
    $report[] = "$label: chưa tới {$g['hour']} giờ (bây giờ " . $nowVn->format('H:i') . ')';
    continue;
  }

  /* Việc của luồng này, đã tới hạn (hoặc còn trong tầm báo trước), và không
     đang bị hoãn. Danh sách "đã nhắc" reset theo ngày, nên đặt lead = 2 thì
     việc được nhắc mỗi ngày từ 2 hôm trước cho tới khi xong — đúng ý "báo
     trước để còn kịp trở tay". */
  $limit = $g['lead'] > 0
    ? (clone $nowVn)->modify('+' . (int)$g['lead'] . ' days')->format('Y-m-d')
    : $today;
  [$due, $fresh] = $canNhac($feed, $limit);

  if (!$fresh) { $report[] = "$label: không có việc mới (" . count($due) . ' tới hạn, đã nhắc hết)'; continue; }

  usort($fresh, fn($a, $b) => strcmp((string)$a['due'], (string)$b['due']));

  /* Trần 12 tin mỗi luồng mỗi ngày. Bị Telegram chặn vì gửi ồ ạt thì mất
     cả đợt nhắc, mà 12 việc chưa xử lý hết cũng đã quá nhiều rồi. */
  $CAP  = 12;
  $show = array_slice($fresh, 0, $CAP);
  $err  = '';

  if (count($show) > 1) {
    [$ok, $m] = tgSend($c['token'], $chat, tgFeedHead($feed, count($fresh), $today), $topic);
    if (!$ok) $err = $m;
  }
  $gui = 0; $hong = '';
  if ($err === '') {
    foreach ($show as $t) {
      $id = (string)($t['id'] ?? '');
      /* Xem lại việc này còn phải nhắc không, rồi ghi "đã nhắc" TRƯỚC khi gửi. Ghi sau thì
         bấm hoãn ngay khi tin vừa tới sẽ bị câu ghi này đè mất, và tới giờ hẹn không ai nhắc. */
      $nhan = giuSo(function () use ($canNhac, $ghiLast, $feed, $limit, $id, $gui) {
        foreach ($canNhac($feed, $limit)[1] as $x) if ((string)($x['id'] ?? '') === $id) {
          $ghiLast($feed, fn($ids) => [array_merge($ids, [$id]), ['n' => $gui + 1]]);
          return $x;
        }
        return null;
      });
      if (!$nhan) continue;
      [$ok, $m] = tgSend($c['token'], $chat, tgTaskText($nhan, $today), $topic, tgTaskKeys($nhan));
      if (!$ok) { $err = $m; $hong = $id; break; }
      $gui++;
    }
  }
  if ($err === '' && count($fresh) > $CAP) {
    tgSend($c['token'], $chat, '…và ' . (count($fresh) - $CAP) . ' việc nữa — mở app để xem hết.', $topic);
    /* phần tràn chưa gửi thì đừng đánh dấu đã gửi, mai còn nhắc lại */
  }

  /* tin hỏng thì gạch lại khỏi sổ "đã nhắc": chưa tới tay bạn, lượt sau phải nhắc tiếp */
  if ($err !== '') $ghiLast($feed, fn($ids) => [array_diff($ids, [$hong]), ['n' => $gui, 'error' => $err]]);

  $report[] = "$label: " . ($err !== '' ? 'hỏng sau ' . $gui . ' tin — ' . $err
                                        : 'đã gửi ' . $gui . ' việc');
}

done(implode("\n", $report));
