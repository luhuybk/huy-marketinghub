/* ============================================================
   state.js — dữ liệu, tiện ích dùng chung, và toàn bộ phép tính

   Nguyên tắc xuyên suốt: CHỈ LƯU SỐ GỐC.
   CTR, CVR, ROAS, CPM, ER… đều được tính ra từ số gốc mỗi lần cần.
   Nhập số dẫn xuất bằng tay là con đường ngắn nhất tới hai con số
   đá nhau mà không biết tin con nào.
   ============================================================ */
"use strict";

/* ---------------- hằng số ---------------- */

/* Các chặng của một lần booking. Ba chặng cuối là nhánh chết —
   không có chúng thì mọi thống kê đều đẹp một cách giả tạo. */
const STAGES = [
  {id:'contact', label:'Đã liên hệ',   icon:'✉︎', color:'var(--tx3)',  live:true},
  {id:'deal',    label:'Chốt deal',    icon:'✓',  color:'var(--acc)',  live:true},
  {id:'shipped', label:'Đã gửi SP',    icon:'📦', color:'var(--warn)', live:true},
  {id:'posted',  label:'Đã lên clip',  icon:'▶',  color:'var(--ok)',   live:true},
  {id:'done',    label:'Đã nghiệm thu',icon:'🏁', color:'var(--ok2)',  live:true},
  {id:'lost',    label:'Không chốt',   icon:'✕',  color:'var(--tx3)',  live:false},
  {id:'ghost',   label:'Ôm SP bỏ chạy',icon:'💀', color:'var(--bad)',  live:false}
];
const STAGE = Object.fromEntries(STAGES.map(s => [s.id, s]));
const STAGE_IDS = STAGES.map(s => s.id);
const LIVE_STAGES = STAGES.filter(s => s.live).map(s => s.id);

/* mốc thời gian tương ứng với từng chặng — dùng để tự điền ngày khi kéo thẻ */
const STAGE_DATE = {contact:'contact', deal:'deal', shipped:'shipped', posted:'posted', done:'done'};

const PLATFORMS = {
  tiktok:   {label:'TikTok',    icon:'♪',  color:'#ff3b5c'},
  facebook: {label:'Facebook',  icon:'f',  color:'#4a8cff'},
  instagram:{label:'Instagram', icon:'◎',  color:'#e1428a'},
  youtube:  {label:'YouTube',   icon:'▶',  color:'#ff4444'},
  shopee:   {label:'Shopee',    icon:'🛒', color:'#ee4d2d'},
  threads:  {label:'Threads',   icon:'@',  color:'#9aa3b4'},
  other:    {label:'Khác',      icon:'•',  color:'#8d95a5'}
};
const PLATFORM_IDS = Object.keys(PLATFORMS);

const FORMS = {video:'Video', live:'Livestream', photo:'Ảnh/Bài viết', combo:'Combo'};

/* Bậc theo lượt theo dõi — chỉ để lọc nhanh, không dùng vào chấm điểm */
const TIERS = [
  {id:'mega',  label:'Mega',  min:1000000, color:'#f4b942'},
  {id:'macro', label:'Macro', min:200000,  color:'#ff7a7a'},
  {id:'mid',   label:'Mid',   min:50000,   color:'#8b5cff'},
  {id:'micro', label:'Micro', min:10000,   color:'#4dabf7'},
  {id:'nano',  label:'Nano',  min:0,       color:'#8d95a5'}
];

const RANKS = [
  {id:'S', min:82, color:'#f4b942', label:'Xuất sắc — ưu tiên book lại'},
  {id:'A', min:68, color:'#3ddc97', label:'Tốt — nên duy trì'},
  {id:'B', min:52, color:'#4dabf7', label:'Ổn — dùng được'},
  {id:'C', min:36, color:'#ffb84d', label:'Yếu — cân nhắc'},
  {id:'D', min:0,  color:'#ff6b6b', label:'Kém — nên dừng'}
];

const FLAGS = {
  '':          {label:'Bình thường', chip:''},
  'priority':  {label:'⭐ Ưu tiên book lại', chip:'ok'},
  'blacklist': {label:'⛔ Không làm việc nữa', chip:'bad'}
};

/* Loại quảng cáo Shopee — chỉ để chia nhóm khi xem, không ảnh hưởng phép tính */
const AD_TYPES = {
  search:    'Tìm kiếm sản phẩm',
  discovery: 'Khám phá',
  shop:      'Quảng cáo Shop',
  live:      'Livestream',
  other:     'Khác'
};

/* ---- Vòng lặp tối ưu quảng cáo ----
   Làm một thay đổi → chờ → đo → đánh giá → làm thay đổi tiếp.
   Không ghi lại đã đổi cái gì vào ngày nào thì số liệu chỉ là số liệu:
   biết ROAS tụt nhưng không biết tại đâu.                             */
const ACTION_TYPES = {
  roas:    {label:'Chỉnh ROAS mục tiêu', icon:'◎'},
  budget:  {label:'Chỉnh ngân sách',     icon:'₫'},
  bid:     {label:'Chỉnh giá thầu',      icon:'⇅'},
  keyword: {label:'Chỉnh từ khoá',       icon:'⌕'},
  content: {label:'Đổi nội dung / ảnh',  icon:'✎'},
  promo:   {label:'Chạy khuyến mãi',     icon:'%'},
  price:   {label:'Đổi giá bán',         icon:'₫'},
  pause:   {label:'Tạm dừng quảng cáo',  icon:'⏸'},
  start:   {label:'Bật quảng cáo',       icon:'▶'},
  other:   {label:'Khác',                icon:'•'}
};
const REVIEW_WINDOWS = [
  {d:7,  label:'Sau 7 ngày'},
  {d:14, label:'Sau 14 ngày'},
  {d:30, label:'Sau 1 tháng'}
];
const VERDICTS = {
  better: {label:'Tốt lên',      color:'var(--ok)',   icon:'▲'},
  same:   {label:'Không đổi',    color:'var(--tx3)',  icon:'='},
  worse:  {label:'Xấu đi',       color:'var(--bad)',  icon:'▼'}
};

/* Tình trạng theo dõi một sản phẩm — suy ra từ hành động đang chờ,
   không phải một ô người dùng phải tự bấm rồi quên cập nhật. */
const TRACK = {
  none:    {label:'Chưa theo dõi',      color:'var(--tx3)',  chip:''},
  waiting: {label:'Đang chờ kết quả',   color:'var(--acc)',  chip:'acc'},
  due:     {label:'Đến hạn đánh giá',   color:'var(--warn)', chip:'warn'},
  overdue: {label:'Quá hạn đánh giá',   color:'var(--bad)',  chip:'bad'},
  idle:    {label:'Chưa có hành động',  color:'var(--tx3)',  chip:''}
};

/* ============================================================
   CẢI THIỆN SẢN PHẨM — sức khoẻ của cái listing trên Shopee

   Khác hẳn Shopee Ads. Ads trả lời "một đồng quảng cáo đổi được mấy đồng
   doanh thu". Chỗ này trả lời "cái trang sản phẩm của tôi đang rò ở khúc
   nào" — và câu trả lời gần như không liên quan gì tới tiền quảng cáo.

   PHỄU. Năm khúc:

     hiển thị → nhấp → thêm giỏ → đặt hàng → xác nhận

   Mọi con số ở đây lấy ĐÚNG cột mà Shopee in ra trong bảng của họ, và tỉ lệ
   tính đúng theo mẫu số họ dùng. Đã đối chiếu với file xuất thật, khớp tới hai
   chữ số thập phân: CTR 6,55% · thêm giỏ 24,74% · chuyển đổi đơn 9,21% · đặt
   thành xác nhận 91,43% · doanh thu mỗi đơn 391.944đ.

   Vì sao khớp với sàn quan trọng hơn là "đẹp về mặt toán": bạn phải mở bảng
   Shopee ra đối chiếu được, không thì không có lý gì để tin app. Hệ quả phải
   biết — nhân năm khúc lại KHÔNG ra đúng doanh thu, vì lượt hiển thị và lượt
   nhấp là số thô (đếm cả những lần một người bấm lại nhiều lượt) còn các khúc
   sau đếm theo người. Muốn phép nhân khép kín thì phải dùng số duy nhất, và
   lúc đó CTR hiện ra là 8,25% trong khi Shopee ghi 6,55%. App vẫn lưu cả số
   duy nhất (`uimp`, `uclicks`) để dùng khi cần, chỉ không mang ra làm mặt tiền.
   ============================================================ */

/* Mỗi khúc phễu: đọc số nào, tỉ lệ của nó, và hỏng thì sửa bằng cách gì.
   `key` trỏ thẳng vào ô mà spMetrics() trả ra — có nó thì mọi chỗ dùng chung
   một tên, không nơi nào phải tự đoán "khúc này lấy ô nào".
   `good` chỉ để tô màu; xếp hạng thật vẫn so với chính các sản phẩm khác
   của bạn (spBenchmark), không so với con số tôi đặt ra. */
const SP_STAGES = [
  {id:'imp', key:'imp', label:'Hiển thị', unit:'n',
   what:'Lượt hiển thị sản phẩm — sàn đưa nó ra trước mắt khách bao nhiêu lần',
   fix:'từ khoá trong tiêu đề · ngành hàng · giá cạnh tranh · Flash Sale · quảng cáo · Live/KOC'},
  {id:'ctr', key:'ctr', label:'Nhìn thấy → bấm vào', unit:'%', good:5,
   what:'Ảnh bìa và giá có đủ hấp dẫn để bấm không',
   fix:'ảnh bìa (nền) · tiêu đề · giá hiện ra · mã giảm gắn trên thẻ · số đánh giá'},
  {id:'cartCr', key:'cartCr', label:'Vào trang → thêm giỏ', unit:'%', good:12,
   what:'Xem xong có muốn mua không',
   fix:'ảnh chi tiết · video · mô tả · đánh giá · giá · phí ship'},
  {id:'cartToOrder', key:'cartToOrder', label:'Thêm giỏ → đặt hàng', unit:'%', good:30,
   what:'Đã thích rồi, còn gì cản lúc bấm mua',
   fix:'CTKM · voucher · freeship · combo mua kèm · giá'},
  {id:'confirmR', key:'confirmR', label:'Đặt → xác nhận', unit:'%', good:90,
   what:'Đơn đặt rồi có thành đơn thật không',
   fix:'tồn kho · tốc độ chuẩn bị hàng · tự huỷ đơn'}
];
const SP_STAGE = Object.fromEntries(SP_STAGES.map(s => [s.id, s]));

/* Hành động cải thiện. `metric` là khúc phễu mà việc này ĐÁNG LẼ phải làm
   tốt lên — app chỉ gợi ý sẵn, bạn đổi được. Có nó thì 7 ngày sau app biết
   phải soi đúng con số nào, thay vì chỉ nói chung chung "doanh thu tăng". */
const IMP_TYPES = {
  cover:   {label:'Đổi ảnh bìa / nền',          icon:'🖼', metric:'ctr'},
  title:   {label:'Đổi tiêu đề / từ khoá',      icon:'🔤', metric:'imp'},
  price:   {label:'Đổi giá bán',                icon:'₫',  metric:'ctr'},
  promo:   {label:'Đổi CTKM / voucher',         icon:'%',  metric:'cartToOrder'},
  images:  {label:'Đổi ảnh chi tiết / video',   icon:'📷', metric:'cartCr'},
  desc:    {label:'Sửa mô tả sản phẩm',         icon:'✎',  metric:'cartCr'},
  reviews: {label:'Đẩy đánh giá / xử lý sao xấu',icon:'★',  metric:'cartCr'},
  ship:    {label:'Đổi phí ship / freeship',    icon:'🚚', metric:'cartToOrder'},
  combo:   {label:'Combo · mua kèm deal sốc',   icon:'🎁', metric:'cartToOrder'},
  stock:   {label:'Xử lý tồn kho / giao hàng',  icon:'📦', metric:'confirmR'},
  flash:   {label:'Đăng ký Flash Sale / sự kiện',icon:'⚡', metric:'imp'},
  push:    {label:'Đẩy Live · Video · KOC',     icon:'▶',  metric:'imp'},
  ads:     {label:'Bật / tăng quảng cáo',       icon:'◎',  metric:'imp'},
  other:   {label:'Khác',                       icon:'•',  metric:''}
};

/* Bốn kênh Shopee chia doanh thu. Thứ tự cố định để bảng không nhảy. */
const SP_CHANNELS = [
  {id:'card',      label:'Thẻ sản phẩm', color:'var(--acc)',  hint:'khách tự tìm thấy trên sàn'},
  {id:'affiliate', label:'Tiếp thị liên kết', color:'var(--ok2)', hint:'KOC · affiliate video/live'},
  {id:'live',      label:'Livestream',   color:'var(--warn)', hint:'live của shop'},
  {id:'video',     label:'Video',        color:'var(--acc2)', hint:'video của shop'}
];
/* Bên trong kênh "Thẻ sản phẩm" — đây mới là chỗ nói được nên sửa cái gì */
const SP_SOURCES = [
  {id:'search', label:'Tìm kiếm',      hint:'gõ từ khoá — sửa tiêu đề & từ khoá là ăn vào đây'},
  {id:'rec',    label:'Đề xuất',       hint:'sàn tự gợi ý — ăn theo tỉ lệ chuyển đổi'},
  {id:'shop',   label:'Cửa hàng',      hint:'khách vào shop rồi mới thấy'},
  {id:'cart',   label:'Giỏ hàng',      hint:'đã thêm giỏ từ trước, giờ mới mua'},
  {id:'promo',  label:'Khuyến mãi',    hint:'trang khuyến mãi của sàn'},
  {id:'other',  label:'Khác',          hint:''}
];

/* ---- Tuần bất thường ----
   Tuần sàn có sale lớn, tuần hết hàng giữa chừng, tuần bạn đẩy KOC ồ ạt —
   số liệu của nó có thật, nhưng nó KHÔNG đại diện cho cái listing của bạn.
   Để nguyên thì nó làm hai việc tai hại cùng lúc: kéo lệch mốc trung vị mà
   mọi sản phẩm khác đang bị đem ra so, và biến tuần sau thành "tụt 40%" dù
   chẳng có gì hỏng.

   Không tự đoán bằng số liệu — sale sàn và một cái ảnh bìa mới đều làm doanh
   thu vọt lên, nhìn từ số liệu giống hệt nhau. Chỉ bạn mới biết. */
const SP_ODD = {
  '':      {label:'Tuần bình thường',        icon:''},
  sale:    {label:'Sàn có sale lớn',          icon:'🔥'},
  oos:     {label:'Hết hàng giữa tuần',       icon:'📦'},
  paused:  {label:'Tắt quảng cáo / dừng bán', icon:'⏸'},
  push:    {label:'Đẩy KOC · Live mạnh',      icon:'📣'},
  partial: {label:'Tuần thiếu ngày',          icon:'✂'},
  other:   {label:'Bất thường khác',          icon:'⚠'}
};
const spOdd = w => !!(w && w.odd && SP_ODD[w.odd]);
const spOddLabel = w => spOdd(w) ? SP_ODD[w.odd].icon + ' ' + SP_ODD[w.odd].label : '';

/* ---- Trạng thái theo dõi, do BẠN đặt ----
   Khác `trackState()` bên Shopee Ads (thứ đó suy ra từ hành động đang chờ).
   Ở đây là ý định của bạn với sản phẩm: đang soi kỹ, đang tối ưu, hay đã yên
   tâm để đó. Máy không suy ra được điều đó — "ổn định" và "đang bỏ mặc" nhìn
   từ số liệu giống hệt nhau. */
const SP_STATUS = {
  '':       {label:'Chưa đặt trạng thái', icon:'○', chip:''},
  watch:    {label:'Đang theo dõi',       icon:'👀', chip:'acc'},
  fixing:   {label:'Đang tối ưu',         icon:'🔧', chip:'warn'},
  stable:   {label:'Ổn định',             icon:'✓',  chip:'ok'},
  scale:    {label:'Đang đẩy mạnh',       icon:'🚀', chip:'ok'},
  paused:   {label:'Tạm dừng',            icon:'⏸',  chip:''},
  drop:     {label:'Cân nhắc bỏ',         icon:'✕',  chip:'bad'}
};
const SP_STATUS_IDS = Object.keys(SP_STATUS).filter(Boolean);

/* Mọi ô đếm được của một tuần Shopee. Chỉ số gốc — CTR, tỉ lệ thêm giỏ,
   tỉ lệ xác nhận đều tính lại ở spMetrics() mỗi lần cần.
     imp/clicks    số thô (đếm cả lượt bấm lại) — để đối chiếu với bảng Shopee
     uimp/uclicks  số duy nhất (mỗi người một lần) — dùng cho phép nhân phễu
     visits/views  vào trang · số trang đã xem
     buyers/items/orders           đơn đã ĐẶT
     cBuyers/cItems/cOrders/cGmv   đơn đã XÁC NHẬN  */
const SP_COUNTS = ['imp','clicks','uimp','uclicks','visits','views','bounce','searchClicks',
                   'likes','carts','cartItems','buyers','items','orders',
                   'cBuyers','cItems','cOrders'];

/* ============================================================
   XÂY DỰNG SẢN PHẨM MỚI
   Một ý tưởng đi từ "nghe nói bán được" tới "đã lên sàn có đơn".
   Chặng cuối nối sang bản ghi sản phẩm thật, để nó chảy tiếp vào
   Cải thiện sản phẩm và Shopee Ads mà không phải gõ lại.
   ============================================================ */
const IDEA_STAGES = [
  {id:'idea',     label:'Ý tưởng',        icon:'💡', color:'var(--tx3)',  live:true},
  {id:'research', label:'Đang nghiên cứu',icon:'🔍', color:'var(--acc)',  live:true},
  {id:'sample',   label:'Chờ mẫu / báo giá',icon:'📦',color:'var(--acc2)',live:true},
  {id:'listing',  label:'Làm hình & listing',icon:'🎨',color:'var(--warn)',live:true},
  {id:'live',     label:'Đã lên sàn',     icon:'🚀', color:'var(--ok)',   live:true},
  {id:'won',      label:'Đã chạy ổn',     icon:'🏁', color:'var(--ok2)',  live:false},
  {id:'killed',   label:'Đã dừng',        icon:'✕',  color:'var(--bad)',  live:false}
];
const IDEA_STAGE = Object.fromEntries(IDEA_STAGES.map(s => [s.id, s]));
const IDEA_LIVE = IDEA_STAGES.filter(s => s.live).map(s => s.id);

/* Chấm điểm ý tưởng: bốn trục, mỗi trục 1-5 sao.
   Cố ý KHÔNG cho máy tự chấm — chưa lên sàn thì không có số nào để tính,
   mọi con số máy đưa ra lúc này đều là đoán. Bạn chấm, app chỉ cộng lại
   và nhắc bạn rằng trục nào chưa chấm thì chưa tính. */
const IDEA_AXES = [
  {id:'demand', label:'Có người mua không', hint:'thấy đối thủ bán chạy, có người hỏi, mùa vụ đang tới'},
  {id:'comp',   label:'Dễ chen vào không',  hint:'ít shop bán · chưa ai làm tốt · mình có gì khác'},
  {id:'margin', label:'Lời có đủ dày không',hint:'sau phí sàn, ship, voucher, tiền KOC còn lại bao nhiêu'},
  {id:'ease',   label:'Mình làm nổi không', hint:'nguồn hàng ổn định · vốn · kho · đổi trả'}
];

/* Việc phải xong trước khi bấm đăng bán. Không phải quy trình bắt buộc —
   chỉ là danh sách những thứ hay bị bỏ sót rồi phải sửa sau khi đã có đơn. */
const IDEA_CHECKS = [
  {id:'price',  label:'Chốt giá bán & giá vốn, tính ra lời thật'},
  {id:'supply', label:'Xác nhận nguồn hàng đủ cho 1 tháng đầu'},
  {id:'sample', label:'Nhận mẫu, tự dùng thử'},
  {id:'photo',  label:'Ảnh bìa + ảnh chi tiết + video'},
  {id:'title',  label:'Tiêu đề có từ khoá người ta thật sự gõ'},
  {id:'desc',   label:'Mô tả, thông số, hướng dẫn dùng'},
  {id:'ship',   label:'Cân nặng & kích thước để tính phí ship'},
  {id:'promo',  label:'CTKM mở bán + voucher'},
  {id:'seed',   label:'Kế hoạch 10 đánh giá đầu tiên'},
  {id:'koc',    label:'Danh sách KOC sẽ book đợt đầu'}
];

/* Tình trạng KOL/KOC mặc định.
   Id cố định, KHÔNG sinh ngẫu nhiên: hai máy cùng khởi tạo lần đầu sẽ tạo ra
   đúng cùng bộ id, nên khi đồng bộ chúng gộp vào nhau thay vì nhân đôi. */
const DEFAULT_STATUSES = [
  {id:'st_new',    name:'Chưa liên hệ',             color:'#8d95a5', follow:0},
  {id:'st_sent',   name:'Đã liên hệ, chưa phản hồi', color:'#ffb84d', follow:3},
  {id:'st_talk',   name:'Đang thương lượng',        color:'#5b8cff', follow:2},
  {id:'st_deal',   name:'Đã chốt, chờ gửi SP',      color:'#8b5cff', follow:0},
  {id:'st_worked', name:'Đã làm việc',              color:'#3ddc97', follow:0},
  {id:'st_again',  name:'Cần liên hệ lại',          color:'#ff7a7a', follow:14},
  {id:'st_stop',   name:'Ngưng hợp tác',            color:'#ff6b6b', follow:0}
];

/* Trọng số chấm điểm mặc định. Đổi được trong Cài đặt. */
const DEFAULT_WEIGHTS = {cpm:25, views:15, er:10, roas:20, ontime:15, attitude:15};
const WEIGHT_LABEL = {
  cpm:      'Chi phí / 1000 view',
  views:    'View trung bình mỗi clip',
  er:       'Tỉ lệ tương tác',
  roas:     'Doanh thu trên chi phí',
  ontime:   'Lên clip đúng hạn',
  attitude: 'Thái độ (bạn tự chấm)'
};

/* Sau khi gửi sản phẩm mà không hẹn ngày cụ thể thì bao nhiêu ngày
   coi là quá lâu. Đổi được trong Cài đặt. */
const DEFAULT_ALERTS = {shipDays:10, staleDeal:7, staleClip:7, roasDrop:20, spStale:10, reupDays:2};

/* ============================================================
   CHIẾN DỊCH QUẢNG CÁO SHOPEE — bốn dấu hiệu cần soi

   Vì sao phải có bộ này: file tháng có hơn 150 chiến dịch, trong đó 46 con
   nuốt 80% chi phí và phần còn lại là đuôi dài mỗi con vài chục nghìn. Đọc
   bằng mắt từ trên xuống thì con đang hỏng nằm lẫn giữa hàng trăm dòng bình
   thường, và thứ dễ bỏ sót nhất lại là con KHÔNG lỗ: camp đứng im không đốt
   được tiền trông y hệt camp ngoan.
   ============================================================ */
const AD_ISSUES = {
  waste: {icon:'🔥', label:'Đốt tiền không ra doanh số', cls:'bad',
          hint:'có chi phí nhưng doanh số bằng 0 — kể cả khi Shopee vẫn đếm có sản phẩm bán ra, ' +
               'thường là đơn bị huỷ hoặc chưa được tính về chiến dịch'},
  /* Cần Sổ giá vốn: chỉ máy có quyền Tính chi phí mới thấy cờ này */
  loss:  {icon:'🩸', label:'Dưới ROAS hoà vốn',     cls:'bad',
          hint:'ROAS thấp hơn mức hoà vốn tính từ Sổ giá vốn — mỗi đơn từ quảng cáo đang lỗ'},
  under: {icon:'📉', label:'Dưới ngưỡng ROAS',      cls:'warn',
          hint:'thấp hơn mức ROAS bạn đã chốt cho sản phẩm này'},
  quiet: {icon:'😴', label:'Gần như đứng im',       cls:'warn',
          hint:'chi phí tụt sâu so với tháng trước — thường là giá thầu đặt quá thấp'},
  drop:  {icon:'⚠︎', label:'ROAS tụt mạnh',         cls:'warn',
          hint:'so với chính nó tháng trước'}
};
const AD_ISSUE_IDS = Object.keys(AD_ISSUES);

/* Ngưỡng của bốn dấu hiệu trên. Để trong Cài đặt vì mỗi shop một mức chi
   khác nhau — ngưỡng cứng của mình sẽ hoặc kêu suốt ngày, hoặc câm.
   wasteCost: chi từ mức này trở lên mà doanh số vẫn bằng 0 thì mới kêu. Dưới mức
   đó là tiền lẻ của camp mới mở, kêu lên chỉ tổ nhiễu.
   underTol : cho phép thấp hơn ngưỡng ROAS bao nhiêu % mới coi là lệch.
   quietDrop: chi phí tụt bao nhiêu % so tháng trước thì coi là đứng im.
   roasDrop : ROAS tụt bao nhiêu % so tháng trước thì báo.
   minCost  : camp chi dưới mức này thì bỏ qua mọi dấu hiệu — quá nhỏ để
              kết luận được điều gì. */
const DEFAULT_AD_RULES = {wasteCost:50000, underTol:10, quietDrop:70, roasDrop:30, minCost:20000,
                          dayMinCost:20000, dayCostUp:50, dayRoasDrop:30, dayQuiet:60, dayKeep:45};

/* ============================================================
   BÁO CÁO NGÀY

   Ngưỡng của báo cáo ngày phải là bộ riêng, không dùng lại ngưỡng tháng chia
   cho 30. Một ngày là một mẫu nhỏ: ROAS nhảy 40% giữa hai ngày là chuyện
   thường, còn nhảy 40% giữa hai tháng thì phải xem lại ngay. Lấy ngưỡng tháng
   áp vào ngày sẽ kêu suốt.

   Mốc để so là TRUNG BÌNH NGÀY CỦA THÁNG TRƯỚC, lấy từ chính file tháng đã
   nạp: chi phí cả tháng chia số ngày trong tháng. Nhờ vậy file ngày đầu tiên
   đã có cái để so, không phải chờ tích đủ 30 ngày mới dùng được. */
const AD_DAY_FLAGS = {
  nosale: {icon:'🔥', label:'Tiêu mà không ra doanh số', cls:'bad',
           hint:'hôm qua có chi nhưng doanh số bằng 0'},
  loss:   {icon:'🩸', label:'Dưới ROAS hoà vốn',         cls:'bad',
           hint:'ROAS thấp hơn mức hoà vốn tính từ Sổ giá vốn — mỗi đơn từ quảng cáo đang lỗ'},
  burn:   {icon:'💸', label:'Tiêu vọt mà kém hiệu quả',  cls:'bad',
           hint:'tiêu nhiều hơn hẳn mọi ngày, trong khi ROAS lại thấp hơn mức tháng trước'},
  down:   {icon:'📉', label:'ROAS tụt so tháng trước',   cls:'warn',
           hint:'vẫn tiêu bình thường nhưng đồng tiền ra ít hơn'},
  quiet:  {icon:'😴', label:'Đứng im, không tiêu được',  cls:'warn',
           hint:'tháng trước ngày nào cũng chạy, hôm qua gần như không tiêu — thường là giá thầu quá thấp'},
  up:     {icon:'🚀', label:'Bỗng chạy tốt hẳn',         cls:'ok',
           hint:'ROAS cao hơn hẳn mức tháng trước — đáng xem đã thay đổi gì để làm tiếp'}
};
const AD_DAY_FLAG_IDS = Object.keys(AD_DAY_FLAGS);

/* ============================================================
   VIỆC ĐÃ LÀM TRÊN MỘT CHIẾN DỊCH (adfixes)

   Vì sao phải có: báo cáo ngày gắn cờ bốn năm chục chiến dịch, và sáng mai
   vẫn đúng bốn năm chục con đó. Không có chỗ nào nói "con này tôi cố ý tắt"
   hay "hôm qua tôi hạ giá thầu rồi, hẹn bảy ngày nữa đo lại", nên danh sách
   chỉ dài thêm chứ không bao giờ ngắn đi — tới lúc nào đó không ai đọc nữa,
   và lúc ấy cảnh báo mất sạch tác dụng.

   Ghi một việc là chiến dịch đó rời khỏi danh sách "cần xem lại" cho tới
   ngày hẹn. Đúng ngày hẹn nó quay lại, kèm số trước và số sau để chấm xem
   việc vừa làm có ăn thua gì không.
   ============================================================ */
const AD_FIX_TYPES = {
  bid:    {label:'Chỉnh giá thầu / ROAS mục tiêu', icon:'🎚'},
  budget: {label:'Chỉnh ngân sách',                icon:'💰'},
  keyword:{label:'Sửa từ khoá',                    icon:'🔤'},
  pause:  {label:'Tắt hoặc bật lại chiến dịch',    icon:'⏸'},
  page:   {label:'Sửa trang sản phẩm — ảnh, giá, mô tả', icon:'🖼'},
  stock:  {label:'Xử lý tồn kho, hết hàng',        icon:'📦'},
  watch:  {label:'Chưa làm gì, theo dõi thêm',     icon:'👀'},
  other:  {label:'Khác',                           icon:'•'}
};
const AD_FIX_TYPE_IDS = Object.keys(AD_FIX_TYPES);

/* ============================================================
   DỰ ÁN ĐÁNH TỪ KHOÁ (keywords · kwranks)

   Một từ khoá ở đây là một DỰ ÁN, không phải một dòng ghi chú. Trong đó:
     · bảng top — ba con đang đứng đầu từ khoá đó, chép tay từ Metric
     · ba con của mình — quân đưa vào đánh, nối thẳng vào chiến dịch quảng
       cáo đã có số, để khỏi gõ lại con nào
     · khoảng cách — còn thiếu bao nhiêu đơn một tháng thì chen vào được

   Vì sao mốc là SỐ ĐƠN MỘT THÁNG chứ không phải tiền quảng cáo: mọi chiến
   dịch bên mình đều là GMV Max, loại KHÔNG cho chọn từ khoá — không có nút
   nào để đổ tiền vào riêng một từ khoá. Thứ quyết định mình đứng đâu trong
   từ khoá đó là bán được bao nhiêu, nên đó mới là con số phải đuổi theo.
   ============================================================ */
/* Ngưỡng bạn tự đặt cho việc chọn từ khoá. Dưới ngưỡng app VẪN cho lưu, chỉ
   gắn một cái nhãn — từ khoá nhỏ mà dễ vào top nhiều khi đáng đánh hơn từ
   khoá to mà top ba đã bán mấy nghìn đơn. */
const KW_MIN_VOL = 10000;
/* Ba ô cho đối thủ, ba ô cho mình. Cố định chứ không cho thêm bớt: đây là
   một quy trình để nhân viên làm theo, mà quy trình có số ô co giãn được
   thì mỗi người sẽ làm một kiểu. */
const KW_SLOTS = 3;
const KW_SIDS  = Array.from({length: KW_SLOTS}, (_, i) => 's' + (i + 1));
const KW_STAGES = [
  {id:'scan',  label:'Đang dò từ khoá', icon:'🔍', color:'var(--tx3)', live:true},
  {id:'ready', label:'Đã chọn quân',    icon:'🎯', color:'var(--acc)', live:true},
  {id:'run',   label:'Đang đánh',       icon:'🔥', color:'var(--warn)',live:true},
  {id:'won',   label:'Đã vào top',      icon:'🏆', color:'var(--ok)',  live:false},
  {id:'drop',  label:'Bỏ qua',          icon:'✕',  color:'var(--bad)', live:false}
];
const KW_STAGE = Object.fromEntries(KW_STAGES.map(s => [s.id, s]));

/* ============================================================
   TÍNH CHI PHÍ — từ giá niêm yết ra ngưỡng ROAS thấp nhất

   Mốc của MỌI phí phần trăm là GIÁ BÁN THỰC = giá niêm yết − voucher của
   shop. Ba con số dễ nhầm với nhau, nên nói rõ một lần:

     · giá niêm yết  189.000   giá treo trên trang
     · giá bán thực  174.000   sau khi trừ mã giảm giá CỦA SHOP  ← mốc tính phí
     · khách trả     139.000   sau khi trừ tiếp voucher của Shopee

   Voucher của Shopee là tiền Shopee bỏ ra, nó KHÔNG đụng tới phần mình, nên
   không được lấy số khách trả làm mốc. Đã đối chiếu với một đơn thật: sáu
   dòng phí dưới đây ra đúng 116.100 — lệch 0 đồng.
   ============================================================ */
const DEFAULT_FEES = {
  feePct:     17,      // phí cố định theo ngành hàng — shop thường khác shop mall
  piship:     2700,    // phí dịch vụ PiShip, cố định mỗi đơn
  infra:      3000,    // phí hạ tầng, cố định mỗi đơn
  xtraPct:    5.5,     // phí tham gia gói voucher extra
  xtraCap:    50000,   // trần của phí trên
  payPct:     6,       // phí xử lý giao dịch
  taxPct:     1.5,     // thuế: GTGT 1% + TNCN 0,5%
  packCost:   5000,    // hộp giấy và công đóng gói tại shop — phí của mình, không phải của Shopee
  voucherPct: 0        // voucher shop đặt sẵn, dùng làm mặc định cho sản phẩm mới
};
/* Khai một lần, dùng cho cả ô nhập lẫn dòng giải thích — thêm một khoản phí
   về sau chỉ phải sửa ở đây. */
const FEE_FIELDS = [
  {k:'feePct',     l:'Phí cố định theo ngành hàng', unit:'%', step:'0.1', max:60,
   hint:'Shop thường và Shop Mall khác nhau, thường 17–21%. Mỗi ngành hàng một mức.'},
  {k:'piship',     l:'Phí dịch vụ PiShip',          unit:'₫', step:'100', max:100000,
   hint:'Cố định mỗi đơn, không theo giá'},
  {k:'infra',      l:'Phí hạ tầng',                 unit:'₫', step:'100', max:100000,
   hint:'Cố định mỗi đơn. Cùng với gói voucher extra tạo thành dòng “Phí Dịch Vụ” Shopee ghi trên đơn.'},
  {k:'xtraPct',    l:'Phí gói voucher extra',       unit:'%', step:'0.1', max:30},
  {k:'xtraCap',    l:'…tối đa',                     unit:'₫', step:'1000', max:5000000,
   hint:'Vượt mức này thì phí đứng lại, không tăng nữa'},
  {k:'payPct',     l:'Phí xử lý giao dịch',         unit:'%', step:'0.1', max:30},
  {k:'taxPct',     l:'Thuế',                        unit:'%', step:'0.1', max:30,
   hint:'GTGT 1% + TNCN 0,5% — Shopee giữ lại ngay trên đơn'},
  {k:'packCost',   l:'Hộp giấy và công đóng gói',   unit:'₫', step:'500', max:500000,
   hint:'Phí của MÌNH, Shopee không trừ. Đưa vào đây vì nó ăn vào lãi y như mọi phí khác.'},
  {k:'voucherPct', l:'Voucher shop đặt sẵn',        unit:'%', step:'0.5', max:90,
   hint:'Chỉ là mức điền sẵn khi thêm sản phẩm mới — từng sản phẩm vẫn đặt riêng được'}
];
const FEE_KEYS = FEE_FIELDS.map(f => f.k);
const KW_LIVE  = KW_STAGES.filter(s => s.live).map(s => s.id);

/* ============================================================
   MẪU TIN NHẮN
   Cùng vài nội dung gõ đi gõ lại cho hàng chục người: chào hỏi, gửi
   brief, nhắc hạn, xin số liệu. Mẫu có chỗ trống, app điền sẵn tên và
   sản phẩm — việc còn lại chỉ là bấm chép.
   ============================================================ */
const TPL_CATS = {
  hello:  'Chào hỏi · mời hợp tác',
  brief:  'Gửi brief · chốt deal',
  ship:   'Gửi hàng · theo dõi',
  remind: 'Nhắc hạn',
  ask:    'Xin số liệu',
  other:  'Khác'
};

/* Chỗ trống điền được. key là thứ gõ trong mẫu: {ten}, {sanpham}… */
const TPL_VARS = [
  {k:'ten',     l:'Tên KOC'},
  {k:'handle',  l:'@handle / nick'},
  {k:'kenh',    l:'Kênh chính (TikTok…)'},
  {k:'follow',  l:'Lượt theo dõi kênh chính'},
  {k:'sanpham', l:'Tên sản phẩm'},
  {k:'brand',   l:'Thương hiệu'},
  {k:'gia',     l:'Tiền booking đã thoả thuận'},
  {k:'ngaygui', l:'Ngày gửi sản phẩm'},
  {k:'hanclip', l:'Hạn lên clip'},
  {k:'code',    l:'Mã giảm giá của KOC'},
  {k:'link',    l:'Link sản phẩm'},
  {k:'ghichu',  l:'Ghi chú hẹn liên hệ lại'},
  {k:'homnay',  l:'Ngày hôm nay'},
  {k:'toi',     l:'Tên bạn (đặt trong Cài đặt)'}
];

/* Id cố định, cùng lý do với DEFAULT_STATUSES: hai máy khởi tạo lần đầu
   phải ra đúng cùng bộ id thì đồng bộ mới gộp được thay vì nhân đôi. */
/* Mốc giờ của mọi bản ghi mặc định — xem lý do ở chỗ nạp bộ mặc định. */
const MOC_MAC_DINH = '2000-01-01T00:00:00.000Z';
const DEFAULT_TEMPLATES = [
  {id:'tpl_hello', cat:'hello', name:'Chào hỏi lần đầu',
   body:'Chào {ten} nhé, mình là {toi}.\nMình theo dõi {kenh} của bạn ({follow} follow) và thấy nội dung rất hợp với sản phẩm bên mình.\nBên mình đang tìm KOC review {sanpham} của {brand}. Bạn cho mình xin bảng giá booking video với ạ?\nCảm ơn bạn nhiều!'},
  {id:'tpl_brief', cat:'brief', name:'Gửi brief sản phẩm',
   body:'Chào {ten}, mình gửi bạn brief {sanpham} nhé:\n\n• Sản phẩm: {sanpham} — {brand}\n• Link: {link}\n• Điểm cần nhấn: (điền)\n• Thời lượng: 30–60 giây\n• Hạn lên clip: {hanclip}\n• Mã giảm giá của bạn: {code}\n\nBạn xem qua rồi báo mình nếu cần chỉnh gì nha. Cảm ơn bạn!'},
  {id:'tpl_ship',  cat:'ship', name:'Báo đã gửi hàng',
   body:'Chào {ten}, bên mình đã gửi {sanpham} cho bạn ngày {ngaygui} rồi nhé.\nBạn nhận được thì nhắn mình một tiếng với ạ. Hạn lên clip mình ghi là {hanclip}, có gì bạn cứ báo sớm nếu cần dời.\nCảm ơn bạn!'},
  {id:'tpl_remind',cat:'remind', name:'Nhắc hạn lên clip',
   body:'Chào {ten}, mình nhắc nhẹ clip {sanpham} mình hẹn ngày {hanclip} nha.\nBạn còn kịp không, hay cần mình dời thêm vài ngày? Bạn báo mình sớm để mình sắp lịch với ạ.\nCảm ơn bạn nhiều!'},
  {id:'tpl_ask',   cat:'ask', name:'Xin số liệu clip',
   body:'Chào {ten}, clip {sanpham} chạy được mấy hôm rồi.\nBạn chụp giúp mình phần thống kê (lượt xem, lượt thích, bình luận, lượt chia sẻ) với nhé — mình tổng hợp để báo cáo bên nhãn.\nCảm ơn bạn nhiều ạ!'},
  {id:'tpl_again', cat:'hello', name:'Liên hệ lại sau một thời gian',
   body:'Chào {ten}, {toi} đây, lâu rồi mình chưa hợp tác lại.\n{ghichu}\nBên mình vừa có {sanpham} mới, bạn còn nhận booking trong tháng này không ạ? Bạn cho mình xin bảng giá mới nhất nhé.\nCảm ơn bạn!'}
];

/* ---------------- tiện ích ---------------- */
const $  = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
const now = () => new Date().toISOString();
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---- Danh sách trong ô chữ nhiều dòng (giống web Nhật ký giao dịch) ----
   Gõ ở đầu dòng: "*" / "-" / "1." + dấu cách → mục "  • " / "  - " / "  1. ";
   "[]" / "[x]" + dấu cách → ô tích ☐ / ☑; "---" + dấu cách → đường kẻ.
   Enter → mục kế tiếp (Enter ở mục trống thì lùi ra / thoát); Tab / Shift+Tab → thụt vào / ra
   một cấp; Shift+Enter → xuống dòng canh thẳng dưới chữ. Số thứ tự tự đánh lại liền mạch.
   Gắn một lần cho cả trang (xem app.js), ô nào không muốn thì thêm data-no-list.
   Lúc hiển thị, nl() vẽ mỗi mục một hàng, dòng dài canh thẳng dưới chữ, mục con lùi đúng cấp. */
const LS = (() => {
  const INDENT = '  ', HR = '────────────────────────';
  const ITEM = /^(\s*)(?:(\d{1,3})([.)])|([•\-+*☐☑]))(\s+)(.*)$/;
  const CHECK = {'[]': '☐', '[ ]': '☐', '[x]': '☑', '[X]': '☑'};
  const isRule = l => /^\s*(-{3,}|─{3,})\s*$/.test(l);
  const nextMark = m => m === '*' ? '•' : m === '☑' ? '☐' : m;
  function parse(line){
    const m = ITEM.exec(line);
    if (!m) return null;
    const [, indent, num, sep, mark, gap, text] = m;
    const marker = num ? num + sep : mark;
    return {indent, num: num ? Number(num) : null, sep: sep || '', mark: mark || '', gap, text, textCol: indent.length + marker.length + gap.length};
  }
  const itemLine = (indent, it, num) => indent + (it.num !== null ? (num == null ? it.num : num) + it.sep : it.mark) + it.gap + it.text;
  function blockRange(lines, i){
    const inB = k => lines[k].trim() !== '' && (parse(lines[k]) || /^\s/.test(lines[k]));
    let a = i; while (a > 0 && inB(a - 1)) a--;
    while (a < i && !parse(lines[a])) a++;
    let b = i; while (b < lines.length - 1 && inB(b + 1)) b++;
    return [a, b];
  }
  function renumber(lines, a, b){
    const st = [];
    for (let k = a; k <= b; k++){
      const it = parse(lines[k]); if (!it) continue;
      const d = it.indent.length;
      while (st.length && st[st.length - 1].indent > d) st.pop();
      let top = st[st.length - 1];
      if (!top || top.indent < d){ top = {indent: d, next: null}; st.push(top); }
      if (it.num === null){ top.next = null; continue; }
      const n = top.next == null ? it.num : top.next;
      if (n !== it.num) lines[k] = itemLine(it.indent, it, n);
      top.next = n + 1;
    }
  }
  function findAbove(lines, i, a, test){
    for (let k = i - 1; k >= a; k--){ const it = parse(lines[k]); if (it && test(it.indent.length)) return it; }
    return null;
  }
  function reindent(lines, i, a, it, indent){
    const sib = findAbove(lines, i, a, d => d <= indent.length);
    const num = it.num === null ? null : sib && sib.indent.length === indent.length && sib.num !== null ? sib.num + 1 : 1;
    lines[i] = itemLine(indent, it, num);
  }
  /* key: 'space' | 'enter' | 'tab'. Trả {value, caret} mới, hoặc null nếu phím không liên quan. */
  function applyKey(value, caret, key, shift){
    const lineStart = value.lastIndexOf('\n', caret - 1) + 1;
    const lines = value.split('\n');
    const i = value.slice(0, lineStart).split('\n').length - 1;
    const col = caret - lineStart;
    const done = (cl, cc) => {
      const out = lines.join('\n');
      const pos = lines.slice(0, cl).reduce((n, l) => n + l.length + 1, 0) + cc;
      return out === value && pos === caret ? null : {value: out, caret: pos};
    };
    const finish = (cl, colOf) => { const [a, b] = blockRange(lines, cl); renumber(lines, a, b); return done(cl, colOf()); };
    if (key === 'space'){
      if (shift) return null;
      const head = lines[i].slice(0, col);
      if (/^\s*-{3,}$/.test(head) && !lines[i].slice(col).trim()){ lines.splice(i, 1, HR, ''); return done(i + 1, 0); }
      const m = /^(\s*)(\d{1,3}[.)]|\*|-|\[ ?\]|\[[xX]\])$/.exec(head);
      if (!m) return null;
      const marker = m[2] === '*' ? '•' : CHECK[m[2]] || m[2];
      if (m[1] && marker === m[2]) return null;
      const indent = m[1] || INDENT;
      lines[i] = indent + marker + ' ' + lines[i].slice(col);
      return finish(i, () => indent.length + marker.length + 1);
    }
    const it = parse(lines[i]);
    if (key === 'enter' && shift){
      let pad;
      if (it) pad = ' '.repeat(it.textCol);
      else {
        const [a] = blockRange(lines, i);
        if (!/^\s+\S/.test(lines[i]) || !parse(lines[a])) return null;
        pad = lines[i].match(/^\s*/)[0];
      }
      if (col < pad.length && it) return null;
      lines.splice(i, 1, lines[i].slice(0, col), pad + lines[i].slice(col).replace(/^\s+/, ''));
      return done(i + 1, pad.length);
    }
    if (!it){
      if (key !== 'enter' || !/^\s+\S/.test(lines[i])) return null;
      const [a] = blockRange(lines, i);
      const ow = findAbove(lines, i + 1, a, () => true);
      if (!ow || lines[i].match(/^\s*/)[0].length < ow.textCol) return null;
      const head = lines[i].slice(0, col), tail = lines[i].slice(col).replace(/^\s+/, '');
      lines.splice(i, 1, head, itemLine(ow.indent, Object.assign({}, ow, {mark: nextMark(ow.mark), gap: ' ', text: tail}), ow.num === null ? null : ow.num + 1));
      return finish(i + 1, () => parse(lines[i + 1]).textCol);
    }
    const [a] = blockRange(lines, i);
    if (key === 'tab'){
      const stay = {value, caret}, d = it.indent.length;
      let indent;
      if (shift){
        const par = findAbove(lines, i, a, x => x < d);
        if (!par) return stay;
        indent = par.indent;
      } else {
        const prev = findAbove(lines, i, a, () => true);
        if (!prev) return stay;
        if (prev.indent.length > d) indent = prev.indent;
        else if (prev.indent.length === d) indent = ' '.repeat(prev.textCol);
        else return stay;
      }
      reindent(lines, i, a, it, indent);
      return finish(i, () => parse(lines[i]).textCol + Math.max(0, col - it.textCol));
    }
    if (key === 'enter'){
      if (col < it.textCol) return null;
      if (!it.text.trim()){
        const par = findAbove(lines, i, a, x => x < it.indent.length);
        if (par){ reindent(lines, i, a, it, par.indent); return finish(i, () => parse(lines[i]).textCol); }
        lines[i] = '';
        return finish(i, () => 0);
      }
      const head = lines[i].slice(0, col), tail = lines[i].slice(col).replace(/^\s+/, '');
      lines.splice(i, 1, head, itemLine(it.indent, Object.assign({}, it, {mark: nextMark(it.mark), gap: it.gap.length > 1 ? it.gap : ' ', text: tail}), it.num === null ? null : it.num + 1));
      return finish(i + 1, () => parse(lines[i + 1]).textCol);
    }
    return null;
  }
  /* Chèn qua execCommand để Cmd+Z hoàn tác được; chỉ thay đúng đoạn khác nhau. */
  function edit(el, next){
    const old = el.value;
    if (old === next.value && el.selectionStart === next.caret) return;
    let p = 0; while (p < old.length && p < next.value.length && old[p] === next.value[p]) p++;
    let s = 0; while (s < old.length - p && s < next.value.length - p && old[old.length - 1 - s] === next.value[next.value.length - 1 - s]) s++;
    const text = next.value.slice(p, next.value.length - s);
    el.setSelectionRange(p, old.length - s);
    const ok = document.execCommand && (text ? document.execCommand('insertText', false, text) : document.execCommand('delete'));
    if (!ok){ el.value = next.value; el.dispatchEvent(new Event('input', {bubbles: true})); }
    el.setSelectionRange(next.caret, next.caret);
  }
  function onKey(e){
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.isComposing || e.keyCode === 229) return;   // bộ gõ tiếng Việt đang ghép chữ
    const key = e.key === ' ' ? 'space' : e.key === 'Enter' ? 'enter' : e.key === 'Tab' ? 'tab' : null;
    if (!key) return;
    const el = e.target;
    if (!el || el.tagName !== 'TEXTAREA' || el.readOnly || el.disabled || el.hasAttribute('data-no-list')) return;
    if (el.selectionStart !== el.selectionEnd) return;
    const next = applyKey(el.value, el.selectionStart, key, e.shiftKey);
    if (!next) return;   // Tab ngoài danh sách vẫn chuyển ô như thường
    e.preventDefault();
    edit(el, next);
  }
  /* Chữ nhiều dòng → HTML. Không có danh sách / đường kẻ thì như cũ (xuống dòng = <br>).
     ref = "kind|id|trường" (trường lồng thì "pol.voucher") → ô ☐ / ☑ bấm được, lưu thẳng vào bản ghi. */
  function html(s, ref){
    s = s == null ? '' : String(s);
    const lines = s.split('\n');
    if (!lines.some(l => parse(l) || isRule(l))) return esc(s).replace(/\n/g, '<br>');
    const out = []; let st = [], lv = -1;
    lines.forEach((line, k) => {
      const it = parse(line);
      if (it){
        const d = it.indent.length;
        if (lv < 0) st = [];
        while (st.length && st[st.length - 1] > d) st.pop();
        if (!st.length || st[st.length - 1] < d) st.push(d);
        lv = st.length - 1;
        const ck = it.mark === '☐' || it.mark === '☑';
        const mk = it.num !== null ? it.num + it.sep : it.mark === '*' ? '•' : it.mark;
        const m = ck && ref ? `<button type="button" class="nt-mark nt-check" data-act="ntick" data-id="${esc(ref)}|${k}" title="${it.mark === '☑' ? 'Bỏ tích' : 'Tích xong'}">${mk}</button>`
          : `<span class="nt-mark${ck ? ' nt-check' : ''}">${esc(mk)}</span>`;
        out.push(`<span class="nt-li${it.mark === '☑' ? ' nt-done' : ''}" style="--lvl:${lv}">${m}<span class="nt-body">${esc(it.text)}</span></span>`);
      } else if (isRule(line)){ lv = -1; out.push('<span class="nt-hr" role="separator"></span>'); }
      else if (lv >= 0 && /^\s+\S/.test(line)) out.push(`<span class="nt-cont" style="--lvl:${lv}">${esc(line.trim())}</span>`);
      else { if (!line.trim() || !/^\s/.test(line)) lv = -1; out.push(`<span class="nt-line">${line ? esc(line) : '&#8203;'}</span>`); }
    });
    return `<span class="nt">${out.join('')}</span>`;
  }
  return {parse, applyKey, onKey, html, isRule};
})();
const nl  = (s, ref) => LS.html(s, ref);
/* nl() kèm chỗ lưu: ô ☐ trong chữ bấm tích được ngay lúc xem */
const nlr = (s, kind, rec, f) => LS.html(s, rec && rec.id ? kind + '|' + rec.id + '|' + f : '');

/* ---- Tự viết hoa chữ cái đầu câu khi gõ (giống web Nhật ký giao dịch) ----
   Đầu ô, đầu dòng, sau dấu mục danh sách ("• ", "- ", "1. "…) và sau . ! ? có dấu cách.
   Không đụng "..." , số thập phân, đường dẫn. Chỉ sửa khi con trỏ đứng ở CUỐI chữ đang gõ —
   sửa lại thành chữ thường ("iPhone") thì để yên. Mọi <textarea>; ô một dòng chỉ khi có
   data-autocap; ô nào không muốn thì data-no-autocap. */
const AC = (() => {
  const L = /\p{L}/u;
  function index(value, caret){
    let w = caret;
    while (w > 0 && L.test(value[w - 1])) w--;
    if (w === caret) return -1;
    if (L.test(value[caret] || '')) return -1;
    const ch = value[w];
    if (ch === ch.toUpperCase() || ch !== ch.toLowerCase()) return -1;
    const ls = value.lastIndexOf('\n', w - 1) + 1;
    const head = value.slice(ls, w);
    if (/^\s*$/.test(head)) return w;
    const it = LS.parse(head + 'x');
    if (it && it.textCol === head.length) return w;
    if (/(^|[^.])[.!?]["'”’)\]]*[ \t]+$/.test(head)) return w;
    return -1;
  }
  let busy = false;
  function fix(el){
    if (busy || !el || el.readOnly || el.disabled || !el.hasAttribute || el.hasAttribute('data-no-autocap')) return;
    if (el.tagName !== 'TEXTAREA' && !(el.tagName === 'INPUT' && el.hasAttribute('data-autocap'))) return;
    if (el.selectionStart !== el.selectionEnd) return;
    const caret = el.selectionStart, i = index(el.value, caret);
    if (i < 0) return;
    const up = el.value[i].toUpperCase();
    busy = true;
    try {
      el.setSelectionRange(i, i + 1);
      const ok = document.execCommand && document.execCommand('insertText', false, up);
      if (!ok){ el.value = el.value.slice(0, i) + up + el.value.slice(i + 1); el.dispatchEvent(new Event('input', {bubbles: true})); }
      el.setSelectionRange(caret, caret);
    } finally { busy = false; }
  }
  function onInput(e){
    if (e.isComposing) return;
    if (e.inputType && !/^insert(Text|ReplacementText)?$/.test(e.inputType)) return;   // dán thì để nguyên
    fix(e.target);
  }
  const onCompEnd = e => setTimeout(() => fix(e.target), 0);
  return {index, onInput, onCompEnd};
})();
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

/* Bỏ dấu để tìm kiếm: gõ "tuan" vẫn ra "Tuấn", "linh chi" ra "Linh Chi" */
function norm(s){
  return String(s == null ? '' : s).toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g,'')
    .replace(/đ/g,'d').trim();
}

/* Hiểu được: 250000 · 250.000 · 300k · 1tr2 · 1,5tr · 1tr250 · 2 tỷ */
function parseMoney(v){
  if (v == null) return 0;
  if (typeof v === 'number') return v;
  let s = String(v).toLowerCase().trim().replace(/[₫đ]|vnd|vnđ/g,'').replace(/\s/g,'');
  if (!s) return 0;
  const m = s.match(/^(\d+(?:[.,]\d+)?)(k|nghin|nghìn|tr|trieu|triệu|m|ty|tỷ|b)(\d*)$/);
  if (m){
    const u = m[2];
    const mult = (u==='k'||u==='nghin'||u==='nghìn') ? 1e3
               : (u==='ty'||u==='tỷ'||u==='b')      ? 1e9 : 1e6;
    const base = parseFloat(m[1].replace(',','.')) || 0;
    const frac = m[3] ? parseFloat('0.' + m[3]) : 0;
    return Math.round((base + frac) * mult);
  }
  const n = parseFloat(s.replace(/[.,]/g,''));
  return isNaN(n) ? 0 : Math.round(n);
}
/* Số đếm (view, click, follow): "1.2M", "350K", "12.345" đều hiểu được */
function parseCount(v){
  if (v == null) return 0;
  if (typeof v === 'number') return Math.round(v);
  let s = String(v).toLowerCase().trim().replace(/\s/g,'');
  if (!s) return 0;
  const m = s.match(/^(\d+(?:[.,]\d+)?)(k|m|tr|trieu|triệu|b|ty|tỷ)$/);
  if (m){
    const u = m[2];
    const mult = u === 'k' ? 1e3 : (u === 'b' || u === 'ty' || u === 'tỷ') ? 1e9 : 1e6;
    return Math.round(parseFloat(m[1].replace(',','.')) * mult);
  }
  const n = parseFloat(s.replace(/[.,]/g,''));
  return isNaN(n) ? 0 : Math.round(n);
}
/* Số thập phân nhỏ (ROAS, hệ số): "8,5" và "8.5" đều hiểu. Khác parseMoney
   ở chỗ KHÔNG bỏ dấu chấm đi — với ROAS thì "8.5" là tám phẩy năm, không
   phải tám mươi lăm. */
function parseX(v){
  if (v == null) return 0;
  if (typeof v === 'number') return isFinite(v) && v > 0 ? Math.round(v*100)/100 : 0;
  const n = parseFloat(String(v).replace(/[^\d.,]/g,'').replace(',','.'));
  return isFinite(n) && n > 0 ? Math.round(n*100)/100 : 0;
}
/* Số đếm viết đủ chữ số. num() rút gọn thành "6,1K" — hợp cho nhãn biểu đồ,
   nhưng ở ô tổng kết thì 6.123 đơn và 6.149 đơn không được phép nhìn giống nhau. */
const dem = n => Math.round(n || 0).toLocaleString('vi-VN');
const money = n => Math.round(n||0).toLocaleString('vi-VN') + '₫';
function moneyShort(n){
  n = Math.round(n || 0); const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e9) return s + (a/1e9).toFixed(a%1e9?1:0).replace('.',',') + ' tỷ';
  if (a >= 1e6) return s + (a/1e6).toFixed(a%1e6?1:0).replace('.',',') + 'tr';
  if (a >= 1e3) return s + Math.round(a/1e3) + 'k';
  return s + a;
}
function num(n){
  n = Math.round(n || 0); const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e9) return s + (a/1e9).toFixed(1).replace('.',',') + 'B';
  if (a >= 1e6) return s + (a/1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.',',') + 'M';
  if (a >= 1e4) return s + Math.round(a/1e3) + 'K';
  if (a >= 1e3) return s + (a/1e3).toFixed(1).replace('.',',') + 'K';
  return String(s + a);
}
const pct = (n, d) => d ? (n/d*100) : null;
function pctText(v, digits){
  if (v == null || !isFinite(v)) return '—';
  return v.toFixed(digits == null ? 2 : digits).replace('.',',') + '%';
}
/* Một TỈ LỆ (CTR, CVR, tỉ lệ thêm giỏ…) đổi bao nhiêu — có hai cách nói và
   phải nói cả hai, vì nói một cách là hiểu lầm:
     5% → 6%  = tăng 1 ĐIỂM PHẦN TRĂM (hiệu hai tỉ lệ, tiếng Anh là pp)
              = tăng 20% so với mức cũ (1 ÷ 5)
   Chỉ thấy "+1%" thì tưởng nhỏ, mà thật ra cùng ngân sách đó giờ được nhiều
   hơn 20% lượt bấm. Chỉ thấy "▲ 20%" cạnh con số 6% thì lại không biết là
   lên 6% hay lên 26%. `rel` null khi mức cũ bằng 0 (chia không được). */
function rateDelta(cur, prev){
  if (cur == null || prev == null || !isFinite(cur) || !isFinite(prev)) return null;
  return {pp: cur - prev, rel: prev ? (cur - prev) / prev * 100 : null};
}
function ppText(pp){
  const a = Math.abs(pp);
  return (pp < 0 ? '−' : '+') + a.toFixed(a >= 1 ? 1 : 2).replace('.', ',') + ' điểm';
}
function xText(v){
  if (v == null || !isFinite(v)) return '—';
  return v.toFixed(2).replace('.',',') + 'x';
}

/* Ngày phải tính theo giờ địa phương. Dùng toISOString() ở đây sẽ lệch một ngày
   với các múi giờ lệch UTC (Việt Nam UTC+7 lệch từ 0h đến 7h sáng). */
function ymd(d){
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
const today = () => ymd(new Date());
function fmtDate(iso){ if(!iso) return ''; const p = String(iso).slice(0,10).split('-'); return `${p[2]}/${p[1]}/${p[0]}`; }
function fmtShort(iso){ if(!iso) return ''; const p = String(iso).slice(0,10).split('-'); return `${p[2]}/${p[1]}`; }
function dayDiff(iso){
  if(!iso) return null;
  const a = new Date(String(iso).slice(0,10)+'T00:00:00'), b = new Date(today()+'T00:00:00');
  return Math.round((a-b)/86400000);
}
function addDays(iso, n){
  const d = new Date(String(iso).slice(0,10)+'T00:00:00');
  d.setDate(d.getDate()+n); return ymd(d);
}
function addMonths(iso, n){
  const d = new Date(String(iso).slice(0,10)+'T00:00:00');
  const day = d.getDate();
  d.setMonth(d.getMonth()+n);
  if (d.getDate() < day) d.setDate(0);       // 31/1 + 1 tháng → 28/2
  return ymd(d);
}
function agoText(iso){
  const d = dayDiff(iso); if(d===null) return '';
  const n = -d;
  if (n <= 0) return 'hôm nay';
  if (n === 1) return 'hôm qua';
  if (n < 30) return n + ' ngày trước';
  if (n < 365) return Math.round(n/30) + ' tháng trước';
  return (n/365).toFixed(1).replace('.',',') + ' năm trước';
}
function dueText(iso){
  const d = dayDiff(iso); if(d===null) return '';
  if (d === 0) return 'hôm nay';
  if (d === 1) return 'ngày mai';
  if (d < 0)  return 'trễ ' + (-d) + ' ngày';
  if (d < 30) return 'còn ' + d + ' ngày';
  return fmtDate(iso);
}

/* ---- tuần ----
   Một tuần được nhận diện bằng ngày thứ Hai của nó (dạng YYYY-MM-DD).
   Sắp xếp được bằng so sánh chuỗi, không phải quy đổi qua lại. */
function mondayOf(iso){
  const d = new Date(String(iso || today()).slice(0,10)+'T00:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
}
const thisMonday = () => mondayOf(today());
/* số tuần theo chuẩn ISO — tuần 1 là tuần chứa ngày 4/1 */
function weekNo(monday){
  const d = new Date(monday + 'T00:00:00');
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 3);                       // thứ Năm của tuần đó
  const first = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7) + 3);
  return {year: t.getUTCFullYear(), week: 1 + Math.round((t - first) / (7*86400000))};
}
function weekLabel(monday){
  const w = weekNo(monday);
  return 'Tuần ' + w.week;
}
function weekRange(monday){
  return fmtShort(monday) + '–' + fmtShort(addDays(monday, 6));
}
function weekFull(monday){
  return weekLabel(monday) + ' · ' + weekRange(monday);
}

function initials(name){
  const w = String(name||'?').trim().split(/\s+/);
  return (w.length > 1 ? w[w.length-2][0] + w[w.length-1][0] : w[0].slice(0,2)).toUpperCase();
}
function toast(msg){
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2400);
}
/* trung vị — dùng cho chấm điểm; ít bị một KOC ngoại lệ kéo lệch như trung bình */
function median(arr){
  const a = arr.filter(x => x != null && isFinite(x)).sort((x,y) => x-y);
  if (!a.length) return null;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m-1] + a[m]) / 2;
}
/* đứng trên bao nhiêu % số còn lại (0-100). dir = -1 nghĩa là nhỏ hơn thì tốt hơn */
function percentile(value, all, dir){
  const a = all.filter(x => x != null && isFinite(x));
  if (a.length < 2 || value == null || !isFinite(value)) return null;
  const better = a.filter(x => dir < 0 ? x > value : x < value).length;
  const same   = a.filter(x => x === value).length;
  return clamp(Math.round((better + same/2) / a.length * 100), 0, 100);
}

/* ============================================================
   BÀI ĐĂNG NỘI BỘ — nhân viên tự đăng, khác hẳn clip đi booking

   Hai luồng, mỗi luồng một bạn phụ trách: đăng ở kênh chính rồi đăng
   lại (reup) sang kênh thứ hai.

   Vì sao gộp chung một danh sách chứ không tách hai: hai việc chỉ khác
   nhau ở cái nhãn và một ô sản phẩm. Tách đôi là nhân đôi biểu mẫu,
   trang, bộ đếm tháng và phần nhắc — để phục vụ đúng một khác biệt.
   Thêm luồng thứ ba sau này chỉ là thêm một dòng ở đây.

   Vì sao reup là một trạng thái phải đóng chứ không phải ô để trống
   cũng chẳng sao: bài gốc khó quên vì có hạn nội dung, còn reup làm
   sau, không ai hỏi, tới cuối tháng đếm mới biết thiếu. Lúc đó thì
   không làm lại được nữa.
   ============================================================ */
/* ============================================================
   QUYỀN

   Mỗi tài khoản có một danh sách trang được vào. Danh sách này phải khớp
   KH_PERMS trong api/lib.php và serve.js — lệch một dòng thì giao diện mở
   một mục mà máy chủ không trả dữ liệu, người dùng thấy trang trống mà
   không hiểu vì sao.

   Nói cho rõ: ẩn mục ở đây KHÔNG chặn được ai. Nó chỉ làm màn hình gọn.
   Chặn thật nằm ở pull/push trên máy chủ (xem khMayRow).
   ============================================================ */
const PERMS = [
  {id:'dash',      label:'Tổng quan',    hint:'tiền đã chi cả hai kênh, ROAS chung'},
  {id:'pipeline',  label:'Booking',      hint:'bảng deal và tiền trả cho từng KOC'},
  {id:'kols',      label:'KOL / KOC',    hint:'hồ sơ, điểm, lịch sử hợp tác'},
  {id:'clips',     label:'Clip',         hint:'clip KOC đã lên và lượt xem'},
  {id:'postfb',    label:'Bài Facebook', hint:'chỉ luồng Facebook → Google'},
  {id:'posttt',    label:'Bài TikTok',   hint:'chỉ luồng TikTok → Shopee'},
  {id:'ads',       label:'Shopee Ads',   hint:'chi phí và doanh thu quảng cáo, chiến dịch, sản phẩm'},
  {id:'adreport',  label:'Báo cáo Ads',  hint:'Radar, số hôm nay / hôm qua / theo tháng / khung giờ'},
  /* Hai tab dưới đây có ô riêng từ 21/11/2026. Trước đó chúng đi theo
     adreport, nên ai xem được Báo cáo Ads là tự thấy luôn bot. */
  {id:'adtong',    label:'Tổng quan QC', hint:'biểu đồ chi phí, GMV, ROAS theo ngày của cả gian hàng và từng sản phẩm'},
  {id:'botgio',    label:'Bot ROAS giờ', hint:'xem bot chỉnh ROAS theo giờ và nhật ký — giao bot, dừng, cài đặt vẫn chỉ chủ'},
  {id:'keywords',  label:'Đánh từ khoá', hint:'dự án đẩy từ khoá và thứ hạng'},
  {id:'improve',   label:'Cải thiện SP', hint:'phễu và số liệu tuần trên Shopee'},
  {id:'newprod',   label:'Sản phẩm mới', hint:'ý tưởng sản phẩm đang dựng'},
  {id:'launch',    label:'Hàng mới về',  hint:'đợt hàng về: tính ROAS, up sản phẩm, chạy quảng cáo'},
  {id:'compare',   label:'So sánh kênh', hint:'đối chiếu KOC với Shopee Ads'},
  {id:'resources', label:'Tài nguyên',   hint:'thương hiệu, sản phẩm, mẫu tin nhắn'},
  /* Chỉ XEM. Thêm/sửa/xoá từ khoá, xoá lần quét, đánh dấu shop của mình vẫn
     chỉ chủ — máy chủ chặn ở requireOwner(). Dữ liệu này không đồng bộ qua
     items nên máy chủ kiểm quyền ở rival_state / rival_scans (requirePerm). */
  {id:'rival',     label:'Theo dõi đối thủ', hint:'top sản phẩm theo từ khoá, giá, voucher của đối thủ'},
  /* Bảng xây dựng sản phẩm: ảnh, giá & phân loại, chính sách, giao việc. Giá
     vốn của phân loại dự kiến vẫn cần thêm quyền `cost` mới thấy. */
  {id:'build',     label:'Xây dựng SP', hint:'dựng sản phẩm theo đối thủ bán chạy: ảnh, giá, chính sách, giao việc'},
  /* Quyền riêng, KHÔNG gộp vào `ads`: giá vốn là thứ nhạy nhất trong app.
     Người chạy quảng cáo cần biết chi bao nhiêu, không cần biết mua vào bao
     nhiêu. Bộ `costs` cũng vì thế mà tách khỏi `products` — `products` không
     khai quyền nên chảy về máy mọi nhân viên, để giá vốn vào đó là lộ. */
  {id:'cost',      label:'Tính chi phí',  hint:'giá vốn, lãi mỗi đơn, ngưỡng ROAS'},
  /* Chỉ XEM bảng giá sỉ (bộ `giasi` — không có giá vốn). Sửa giá sỉ vẫn phải có
     `cost`: máy chủ chặn ghi ở KH_KIND_GHI. */
  {id:'giasi',     label:'Xem giá sỉ',    hint:'bảng giá sỉ cấp 1 và sỉ thường để bán sỉ — không thấy giá vốn'},
  /* Tin khách Shopee/TikTok mà bot chat CSKH chưa tự trả lời được. Có tin khách
     (tên, nội dung) nên là quyền riêng; dữ liệu ở máy chủ (chat_list), không đồng bộ. */
  {id:'chat',      label:'Tin khách',     hint:'tin khách Shopee/TikTok cần trả lời tay — xem bản nháp AI, bấm gửi, đánh dấu xong'}
];
const PERM_IDS = PERMS.map(p => p.id);
const PERM = Object.fromEntries(PERMS.map(p => [p.id, p]));
/* Bộ quyền dựng sẵn, để thêm một người không phải tick từng ô */
const PERM_PRESETS = [
  {id:'fb',   label:'Bạn đăng Facebook', perms:['postfb']},
  {id:'tt',   label:'Bạn đăng TikTok',   perms:['posttt']},
  {id:'noidung', label:'Cả hai luồng bài đăng', perms:['postfb','posttt']},
  {id:'full', label:'Như nhân viên cũ (mọi thứ trừ Cài đặt)', perms:PERM_IDS.slice()},
  {id:'none', label:'Bỏ hết, tự tick', perms:[]}
];
const may = p => !window.Server || Server.may(p);

const POST_FLOWS = {
  fb: {page:'postfb', label:'Facebook → Google', short:'Facebook', icon:'📘', reupShort:'Google',
       main:{label:'Link bài Facebook', ph:'facebook.com/…'},
       reup:{label:'Link bài Google',   ph:'dán vào sau khi đã đăng lại'},
       needProduct:false},
  tt: {page:'posttt', label:'TikTok → Shopee', short:'TikTok', icon:'🎬', reupShort:'Shopee',
       main:{label:'Link clip TikTok',  ph:'tiktok.com/@…'},
       reup:{label:'Link video Shopee', ph:'dán vào sau khi đã đăng lại'},
       needProduct:true}
};
const POST_FLOW_IDS = Object.keys(POST_FLOWS);
/* Những luồng tài khoản đang mở được phép nhìn thấy. Dùng ở mọi chỗ tính
   tổng và mọi ô chọn — nếu không thì bạn ở luồng Facebook vẫn thấy tên
   luồng TikTok trong ô chọn, dù dữ liệu của nó chẳng bao giờ về tới máy. */
const myFlows = () => POST_FLOW_IDS.filter(f => may(POST_FLOWS[f].page));
/* Chỉ tiêu bài mỗi tháng cho từng luồng. 0 = không đặt chỉ tiêu, lúc đó
   app chỉ đếm chứ không nhắc thiếu. */
const DEFAULT_POST_TARGETS = {fb:0, tt:0};

/* ---------------- kho dữ liệu ---------------- */
const KEY = 'kolhub.v1';
const COLLECTIONS = ['kols','bookings','clips','products','adperiods','actions','brands','statuses',
                     'templates','spweeks','impacts','ideas','posts','adcamps','shops','addays',
                     'orderstats','adfixes','keywords','kwranks','costs','projects','costlogs',
                     'launches','lsteps','lmarks','builds','btasks','bnotes','bimgs','bcosts','giasi'];

function blank(){
  return {
    kols:[], bookings:[], clips:[], products:[], adperiods:[], actions:[], brands:[], statuses:[],
    templates:[], spweeks:[], impacts:[], ideas:[], posts:[], adcamps:[], shops:[], addays:[],
    orderstats:[], adfixes:[], keywords:[], kwranks:[], costs:[], projects:[], costlogs:[],
    launches:[], lsteps:[], lmarks:[], builds:[], btasks:[], bnotes:[], bimgs:[], bcosts:[], giasi:[],
    settings:{
      theme:'dark',
      myName:'',
      weights: Object.assign({}, DEFAULT_WEIGHTS),
      alerts:  Object.assign({}, DEFAULT_ALERTS),
      postTargets: Object.assign({}, DEFAULT_POST_TARGETS),
      adRules:     Object.assign({}, DEFAULT_AD_RULES)
    },
    /* srvSeq: số thứ tự máy chủ đã kéo tới (xem doPull trong sync.js) ·
       srvHealed: đã đẩy lại toàn bộ một lần sau khi có capAt */
    meta:{ lastPull:null, lastPush:null, srvPull:'', srvPush:'', srvSeq:null, srvHealed:false }
  };
}
let db = blank();

/* mọi bản ghi đều có id + updatedAt + deleted để đồng bộ theo từng dòng */
/* Ai vừa sửa bản ghi này. Có nhân viên cùng dùng thì lúc số liệu trông lạ,
   câu hỏi đầu tiên luôn là "ai nhập cái này" — không ghi lại thì không trả
   lời được. 'telegram' là do bấm nút dưới tin nhắn (xem api/tg.php). */
const BY = {owner:'bạn', staff:'nhân viên', telegram:'nút Telegram', auto:'tác vụ tự động'};
const whoAmI = () => (window.Server && Server.role() === 'staff') ? 'staff' : 'owner';

function stamp(o){
  dongGio(o);
  o.by = whoAmI();
  if(!o.id) o.id = uid();
  if(o.deleted===undefined) o.deleted = false;
  return o;
}
/* Đổi mốc thời gian mà KHÔNG đổi người sửa — dùng khi bạn chỉ đánh dấu
   "đã xem", chứ không phải sửa nội dung. Ghi đè o.by ở đây thì mất luôn
   thông tin ai đã nhập, tức là mất chính thứ mục Cần duyệt dựa vào. */
function touch(o){ dongGio(o); return o; }
/* Giờ đóng luôn MỚI HƠN bản đang cầm trong tay. Hai máy lệch đồng hồ thì máy chạy chậm sửa
   lại thứ máy chạy nhanh vừa sửa sẽ ra giờ "cũ hơn": máy chủ bỏ qua, chữ vừa gõ chỉ còn trên
   đúng máy đó mà không báo gì. Cộng số lẻ ngẫu nhiên chứ không cộng đúng 1, để hai máy cùng
   sửa từ một bản không ra trùng giờ mà khác chữ. Bản PHP: isoSau() trong api/lib.php. */
function dongGio(o){
  const t = Date.now(), cu = Date.parse(o.updatedAt || '');
  o.updatedAt = new Date(cu >= t ? cu + 1 + Math.floor(Math.random() * 999) : t).toISOString();
}

function alive(arr){ return (arr||[]).filter(x => !x.deleted); }

/* Xoá sạch bản sao dưới máy và bắt đồng bộ kéo lại từ đầu.

   Dùng khi người đăng nhập đổi, hoặc quyền của họ đổi. Máy chủ lọc đúng ở
   lượt kéo kế tiếp, nhưng những gì đã kéo về hôm qua thì vẫn nằm đây — và
   app vẽ thẳng từ đây chứ không hỏi lại máy chủ. Không dọn thì "gỡ quyền"
   với "đổi người trên cùng một máy" đều không có tác dụng gì cả. */
function wipeLocal(){
  try { localStorage.removeItem(KEY); } catch(e){}
  db = blank();
  ensure();
}

/* ---- cất gọn xuống máy (22/12/2026) ----
   Chrome chỉ cho mỗi trang web 5,24 triệu ký tự trong máy (Safari còn ít hơn).
   Số quảng cáo theo ngày là hàng nghìn dòng, dòng nào cũng lặp lại tên trường,
   tên chiến dịch, mã sản phẩm… — riêng nó đã 4,8 triệu ký tự, cả kho 5,87 triệu
   là vượt trần: persist() hỏng mỗi lần lưu, mọi thứ chỉ còn nằm trong bộ nhớ,
   đóng tab trước khi đẩy xong là mất.

   Nên lúc cất xuống máy, hai bộ số quảng cáo được gói theo CỘT: giá trị lặp chỉ
   ghi một lần trong bảng tra, mỗi dòng còn lại vài con số. Mở ra đúng y bản gốc
   (moGoi(goiLai(x)) = x). Trong bộ nhớ, lúc đồng bộ và trong file xuất sao lưu
   vẫn là bản ghi bình thường. */
const GOI_KINDS = ['addays', 'adcamps'];
function goiLai(rows){
  const n = rows.length, k = [], vt = new Map();
  rows.forEach(r => { for (const x in r) if (!vt.has(x)){ vt.set(x, k.length); k.push(x); } });
  const r = rows.map(() => new Array(k.length));
  const d = k.map((x, i) => {
    /* cột nào dòng nào cũng có, và toàn số — hoặc toàn chữ mà gần như không lặp
       (id) — thì ghi thẳng; còn lại ghi số thứ tự trong bảng tra, −1 = không có */
    let so = true, chu = true; const khac = new Set();
    for (const o of rows){
      const v = o[x];
      if (typeof v !== 'number' || !isFinite(v)) so = false;
      if (typeof v !== 'string') chu = false; else khac.add(v);
      if (!so && !chu) break;
    }
    if (so || (chu && khac.size > n / 2)){ rows.forEach((o, j) => { r[j][i] = o[x]; }); return 0; }
    const bang = [], tra = new Map();
    rows.forEach((o, j) => {
      const v = o[x];
      if (v === undefined){ r[j][i] = -1; return; }
      const kh = typeof v === 'string' ? 's' + v : JSON.stringify(v);
      if (!tra.has(kh)){ tra.set(kh, bang.length); bang.push(v); }
      r[j][i] = tra.get(kh);
    });
    return bang;
  });
  return {g:1, k, d, r};
}
function moGoi(p){
  if (Array.isArray(p)) return p;
  if (!p || p.g !== 1 || !Array.isArray(p.r) || !Array.isArray(p.k) || !Array.isArray(p.d)) return [];
  return p.r.map(a => {
    const o = {};
    p.k.forEach((x, i) => {
      const bang = p.d[i];
      if (!bang){ o[x] = a[i]; return; }
      if (a[i] < 0) return;
      const v = bang[a[i]];
      o[x] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
    });
    return o;
  });
}
const dbDeCat = () => {
  const o = Object.assign({}, db);
  GOI_KINDS.forEach(k => { if (Array.isArray(db[k]) && db[k].length > 60) o[k] = goiLai(db[k]); });
  return o;
};

function load(){
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch(e){}
  if (raw) GOI_KINDS.forEach(k => { if (raw[k] && !Array.isArray(raw[k])) raw[k] = moGoi(raw[k]); });
  db = raw ? mergeInto(blank(), raw) : blank();
  migrate(raw || {});
  ensure();
  return db;
}
function mergeInto(base, raw){
  const out = Object.assign({}, base, raw);
  out.settings = Object.assign({}, base.settings, raw.settings || {});
  out.settings.weights = Object.assign({}, DEFAULT_WEIGHTS, raw.settings && raw.settings.weights || {});
  out.settings.alerts  = Object.assign({}, DEFAULT_ALERTS,  raw.settings && raw.settings.alerts  || {});
  out.settings.postTargets = Object.assign({}, DEFAULT_POST_TARGETS,
                                           raw.settings && raw.settings.postTargets || {});
  out.settings.adRules = Object.assign({}, DEFAULT_AD_RULES,
                                       raw.settings && raw.settings.adRules || {});
  out.meta     = Object.assign({}, base.meta, raw.meta || {});
  COLLECTIONS.forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
  return out;
}

/* Chuyển dữ liệu từ bản cũ sang cấu trúc mới. Chạy được nhiều lần mà
   không hỏng gì: mỗi bước đều kiểm "đã chuyển chưa" trước khi làm. */
function migrate(raw){
  /* 1. adweeks (khoá cứng theo tuần) → adperiods (khoảng ngày bất kỳ) */
  if (Array.isArray(raw.adweeks) && raw.adweeks.length){
    raw.adweeks.forEach(w => {
      if (db.adperiods.some(p => p.id === w.id)) return;
      const from = mondayOf(w.week || today());
      db.adperiods.push(Object.assign({}, w, {
        from, to: addDays(from, 6), actionId:'', label:'', deleted: !!w.deleted
      }));
    });
    delete db.adweeks;
  }
  /* 2. thương hiệu: từ danh sách chữ trong Cài đặt → bộ bản ghi riêng */
  const oldBrands = (raw.settings && raw.settings.brands) || [];
  const known = new Set(db.brands.map(b => norm(b.name)));
  const fromData = new Set();
  (db.bookings || []).forEach(b => { if (b.brand) fromData.add(b.brand); });
  (db.products || []).forEach(p => { if (p.brand) fromData.add(p.brand); });
  [...oldBrands, ...fromData].forEach(name => {
    if (!name || known.has(norm(name))) return;
    known.add(norm(name));
    db.brands.push(stamp({name: String(name), note:'', color:''}));
  });
  if (db.settings.brands) delete db.settings.brands;

  /* 3. tình trạng KOL/KOC: nạp bộ mặc định lần đầu.

     Đóng dấu bằng MOC_MAC_DINH chứ không phải now(). Đồng bộ trộn theo "ai
     mới hơn thì thắng", nên một máy vừa mở với kho trống — máy mới, xoá bộ
     nhớ trình duyệt, hay chỉ là bị đăng xuất — mà đóng dấu bộ mặc định bằng
     giờ hiện tại thì lượt đẩy đầu tiên sẽ đè lên bản trên máy chủ: tên tình
     trạng bạn đã đổi quay về mặc định, mẫu tin đã sửa mất nội dung, mẫu đã
     xoá sống lại. Mốc thật cũ thì bản nào trên máy chủ cũng mới hơn nó —
     máy chủ luôn thắng, còn kho mới tinh vẫn có bộ mặc định để dùng. */
  DEFAULT_STATUSES.forEach((s, i) => {
    if (db.statuses.some(x => x.id === s.id)) return;
    db.statuses.push(Object.assign({}, s, {order:i, updatedAt: MOC_MAC_DINH, deleted:false}));
  });

  /* 4. mẫu tin nhắn: nạp bộ mặc định lần đầu.
     Đã xoá một mẫu mặc định thì bản ghi vẫn còn (deleted=true) nên nó
     không mọc lại — kiểm theo id chứ không kiểm theo danh sách đang sống. */
  DEFAULT_TEMPLATES.forEach((t, i) => {
    if (db.templates.some(x => x.id === t.id)) return;
    db.templates.push(Object.assign({order:i, updatedAt: MOC_MAC_DINH, deleted:false}, t));
  });

  /* 5. booking/clip: nối vào bản ghi sản phẩm thay vì chỉ giữ tên tự do */
  linkProducts();
}
/* Ghép booking ↔ sản phẩm theo tên (bỏ dấu). Gọi lại sau mỗi lần thêm sản phẩm
   mới để những booking gõ tay từ trước tự bắt vào đúng sản phẩm. */
function linkProducts(){
  const byName = {};
  (db.products || []).forEach(p => { if (!p.deleted && p.name) byName[norm(p.name)] = p.id; });
  (db.bookings || []).forEach(b => {
    if (b.productId || !b.product) return;
    const id = byName[norm(b.product)];
    if (id){ b.productId = id; dongGio(b); }
  });
}

/* Vá bản ghi thiếu trường. Dữ liệu đồng bộ về từ bản cũ hơn của app mà
   thiếu một trường lồng nhau sẽ làm sập cả trang ở chỗ đọc `x.cost.fee`. */
function ensure(){
  COLLECTIONS.forEach(k => db[k].forEach(o => {
    if (!o.id) o.id = uid();
    if (o.deleted === undefined) o.deleted = false;
    if (!o.updatedAt) o.updatedAt = now();
  }));
  db.kols.forEach(k => {
    if (typeof k.name !== 'string') k.name = String(k.name || 'Không tên');
    if (!Array.isArray(k.channels)) k.channels = [];
    k.channels.forEach(c => {
      if (!PLATFORMS[c.platform]) c.platform = 'other';
      c.followers = parseCount(c.followers);
      if (!Array.isArray(c.log)) c.log = [];
    });
    if (!Array.isArray(k.niches)) k.niches = [];
    k.quote = Object.assign({video:0, live:0, photo:0}, k.quote || {});
    k.rate  = Object.assign({attitude:0, quality:0, speed:0}, k.rate || {});
    if (!FLAGS[k.flag]) k.flag = '';
    ['phone','zalo','email','address','note','city','source','handle',
     'statusId','followUpAt','followUpNote'].forEach(f => {
      if (k[f] === undefined) k[f] = '';
    });
    /* trạng thái trỏ tới bản ghi đã xoá → trả về trống, đừng để tra ra undefined */
    if (k.statusId && !db.statuses.some(s => s.id === k.statusId && !s.deleted)) k.statusId = '';
  });
  db.bookings.forEach(b => {
    if (!STAGE[b.stage]) b.stage = 'contact';
    b.dates = Object.assign({contact:'', deal:'', shipped:'', due:'', posted:'', done:''}, b.dates || {});
    b.cost  = Object.assign({fee:0, product:0, ship:0}, b.cost || {});
    ['fee','product','ship'].forEach(f => b.cost[f] = parseMoney(b.cost[f]));
    if (!FORMS[b.form]) b.form = 'video';
    if (!b.qty || b.qty < 1) b.qty = 1;
    b.codeOrders = parseCount(b.codeOrders);
    b.codeGmv    = parseMoney(b.codeGmv);
    ['kolId','brand','product','productId','campaign','tracking','code','lostReason','note'].forEach(f => {
      if (b[f] === undefined) b[f] = '';
    });
    if (!Array.isArray(b.history)) b.history = [];
  });
  db.clips.forEach(c => {
    if (!PLATFORMS[c.platform]) c.platform = 'tiktok';
    if (!Array.isArray(c.snaps)) c.snaps = [];
    c.snaps.forEach(s => {
      ['views','likes','comments','shares','saves'].forEach(f => s[f] = parseCount(s[f]));
    });
    c.snaps.sort((a,b) => String(a.date).localeCompare(String(b.date)));
    c.orders = parseCount(c.orders);
    c.gmv    = parseMoney(c.gmv);
    if (c.boosted === undefined) c.boosted = false;
    ['bookingId','kolId','url','title','postedAt','note'].forEach(f => {
      if (c[f] === undefined) c[f] = '';
    });
  });
  db.products.forEach(p => {
    if (typeof p.name !== 'string') p.name = String(p.name || 'Không tên');
    /* shopeeName/shopeeSku: chốt lại từ lần nạp số liệu đầu tiên, rồi mọi lần
       nạp sau phải khớp cả hai mới cho vào — xem spMatch(). */
    ['sku','brand','url','note','spStatus','shopeeName','shopeeSku','spSnoozeUntil']
      .forEach(f => { if (p[f] === undefined) p[f] = ''; });
    if (!SP_STATUS[p.spStatus]) p.spStatus = '';
    p.price = parseMoney(p.price);
    /* ROAS đã tối ưu: mốc bạn tự chốt sau khi đã dò ra, để người sau chỉnh
       giá thầu quanh đó thay vì dò lại từ đầu. 0 = chưa chốt. */
    p.roasTarget = parseX(p.roasTarget);
    if (p.archived === undefined) p.archived = false;
  });
  db.adperiods.forEach(w => {
    if (!w.from) w.from = w.week ? mondayOf(w.week) : thisMonday();
    if (!w.to || w.to < w.from) w.to = addDays(w.from, 6);
    if (!AD_TYPES[w.type]) w.type = 'search';
    ['impressions','clicks','orders'].forEach(f => w[f] = parseCount(w[f]));
    ['cost','gmv'].forEach(f => w[f] = parseMoney(w[f]));
    ['productId','campaign','note','actionId','label','verdict','verdictNote']
      .forEach(f => { if (w[f] === undefined) w[f] = ''; });
  });
  db.shops.forEach(sh => {
    if (typeof sh.name !== 'string') sh.name = String(sh.name || 'Shop không tên');
    ['code','note'].forEach(f => { if (typeof sh[f] !== 'string') sh[f] = String(sh[f] == null ? '' : sh[f]); });
    if (sh.archived === undefined) sh.archived = false;
    /* Bảng phí nằm TRÊN gian hàng chứ không nằm trong db.settings, vì
       db.settings không có trong COLLECTIONS nên nó chỉ sống trên một máy.
       Để ở đó thì mỗi người một bảng phí, và cùng một sản phẩm sẽ ra hai
       ngưỡng ROAS khác nhau tuỳ mở app ở máy nào. */
    const f = Object.assign({}, DEFAULT_FEES, sh.fees || {});
    FEE_FIELDS.forEach(x => {
      const v = +f[x.k];
      f[x.k] = isFinite(v) && v >= 0 ? Math.min(v, x.max) : DEFAULT_FEES[x.k];
    });
    /* Ngày sửa bảng phí lần cuối. Shopee đổi biểu phí luôn, mà một bảng phí
       cũ sáu tháng vẫn cho ra số đẹp như thường — không có cái mốc này thì
       không ai biết là mình đang tính bằng biểu phí của năm ngoái. */
    f.at = /^\d{4}-\d{2}-\d{2}$/.test(f.at || '') ? f.at : '';
    sh.fees = f;
  });
  db.adcamps.forEach(c => {
    /* KHÔNG lưu productId ở đây. Chiến dịch nối vào sản phẩm qua mã Shopee,
       tra lại mỗi lần đọc — nhờ vậy thêm một sản phẩm hôm nay là toàn bộ
       chiến dịch cũ của nó tự nối vào, không phải đi vá lại dữ liệu cũ. */
    if (!/^\d{4}-\d{2}$/.test(c.ym || '')) c.ym = String(c.from || today()).slice(0,7);
    if (!c.from) c.from = monthStart(c.ym);
    if (!c.to || c.to < c.from) c.to = monthEnd(c.ym);
    ['name','sku','status','bid','note','shopId'].forEach(f => {
      if (typeof c[f] !== 'string') c[f] = String(c[f] == null ? '' : c[f]);
    });
    ['impressions','clicks','orders'].forEach(f => c[f] = parseCount(c[f]));
    ['cost','gmv'].forEach(f => c[f] = parseMoney(c[f]));
  });
  db.addays.forEach(c => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date || '')) c.date = today();
    /* partial = tệp chụp giữa ngày, chưa trọn 24 giờ. Không đánh dấu thì hôm
       sau nó nằm im trong báo cáo ngày như một ngày đầy đủ, và mọi so sánh
       với nó đều thấp giả. atHour là giờ lúc nạp — mốc để biết đã qua bao
       nhiêu phần của ngày. */
    c.partial = !!c.partial;
    /* KHÔNG viết `+c.atHour || mặc-định`: nạp lúc 0h cho atHour = 0, mà 0 là
       giá trị falsy nên nó sẽ bị đá về mặc định 12 hoặc 23. Một tệp chụp lúc
       nửa đêm sẽ bị coi như đã qua gần hết ngày. */
    const gio = Math.round(+c.atHour);
    c.atHour = isFinite(gio) ? Math.min(23, Math.max(0, gio)) : (c.partial ? 12 : 23);
    ['name','sku','status','bid','shopId'].forEach(f => {
      if (typeof c[f] !== 'string') c[f] = String(c[f] == null ? '' : c[f]);
    });
    ['impressions','clicks','orders'].forEach(f => c[f] = parseCount(c[f]));
    ['cost','gmv'].forEach(f => c[f] = parseMoney(c[f]));
  });
  db.adfixes.forEach(f => {
    if (!AD_FIX_TYPES[f.type]) f.type = 'other';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date || '')) f.date = today();
    ['campKey','shopId','name','sku','detail','who','whoName','baseLabel','verdictNote']
      .forEach(k => { if (typeof f[k] !== 'string') f[k] = String(f[k] == null ? '' : f[k]); });
    f.mute = !!f.mute;
    f.done = !!f.done;
    if (!VERDICTS[f.verdict]) f.verdict = '';
    /* Ẩn cờ thì không hẹn ngày: "cố ý để vậy" không có hạn nào để đo lại.
       Còn đã sửa gì đó thì buộc phải có ngày, nếu không việc rơi vào im lặng
       — mà im lặng chính là thứ tính năng này sinh ra để chữa. */
    f.reviewDays = f.mute ? 0 : Math.max(1, +f.reviewDays || 7);
    f.reviewAt = f.mute ? '' : (f.reviewAt || addDays(f.date, f.reviewDays));
    if (typeof f.base !== 'object' || !f.base) f.base = null;
    if (f.verdict) f.done = true;
  });
  db.keywords.forEach(k => {
    if (typeof k.name !== 'string') k.name = String(k.name || 'chưa đặt tên');
    if (!KW_STAGE[k.stage]) k.stage = 'scan';
    k.volume = parseCount(k.volume);
    ['source','shopId','note','volAt','topAt','nextAt','nextNote','who','whoName',
     'turn','dropReason'].forEach(f => { if (typeof k[f] !== 'string') k[f] = String(k[f] == null ? '' : k[f]); });
    /* Ba ô đối thủ và ba ô của mình LUÔN có mặt, kể cả khi còn trống. Bản ghi
       cũ thiếu ô thì đắp thêm, thừa thì cắt — nhờ vậy chỗ nào vẽ cũng đọc
       thẳng k.tops[2] được mà không phải hỏi "có tồn tại không". */
    if (!Array.isArray(k.tops)) k.tops = [];
    k.tops = k.tops.slice(0, KW_SLOTS).map(t => ({
      name:  String(t && t.name  != null ? t.name  : ''),
      shop:  String(t && t.shop  != null ? t.shop  : ''),
      url:   String(t && t.url   != null ? t.url   : ''),
      note:  String(t && t.note  != null ? t.note  : ''),
      price:   parseMoney(t && t.price),
      revenue: parseMoney(t && t.revenue),
      orders:  parseCount(t && t.orders),
      reviews: parseCount(t && t.reviews)
    }));
    while (k.tops.length < KW_SLOTS)
      k.tops.push({name:'', shop:'', url:'', note:'', price:0, revenue:0, orders:0, reviews:0});

    if (!Array.isArray(k.mine)) k.mine = [];
    k.mine = k.mine.slice(0, KW_SLOTS).map((m, i) => ({
      /* sid cố định theo chỗ ngồi ('s1'..'s3'), không sinh ngẫu nhiên: bảng
         hạng trỏ vào nó, mà ba ô này không bao giờ đổi chỗ cho nhau. */
      sid:     KW_SIDS[i],
      name:    String(m && m.name    != null ? m.name    : ''),
      url:     String(m && m.url     != null ? m.url     : ''),
      sku:     String(m && m.sku     != null ? m.sku     : ''),
      campKey: String(m && m.campKey != null ? m.campKey : ''),
      note:    String(m && m.note    != null ? m.note    : ''),
      /* Đơn một tháng gõ tay, lấy từ trang bán hàng. Xem kwSlotOrders() để
         biết vì sao không dùng thẳng số đơn của quảng cáo. */
      orders:  parseCount(m && m.orders)
    }));
    while (k.mine.length < KW_SLOTS)
      k.mine.push({sid:KW_SIDS[k.mine.length], name:'', url:'', sku:'', campKey:'', note:'', orders:0});
    /* Lượt đang đánh trỏ vào một ô đã bị xoá trắng thì bỏ lượt, đừng để thẻ
       khoe "đang đánh" một ô không có gì trong đó. */
    if (k.turn && !k.mine.some(m => m.sid === k.turn && (m.name || m.campKey))) k.turn = '';
  });
  db.costs.forEach(c => {
    ['productId','shopId','note'].forEach(f => { if (typeof c[f] !== 'string') c[f] = String(c[f] == null ? '' : c[f]); });
    c.cost     = parseMoney(c.cost);
    c.packCost = parseMoney(c.packCost);
    /* 0 ở feePct và packCost nghĩa là "theo bảng phí của gian hàng", không
       phải "bằng không". Chọn 0 làm dấu thay vì ô rỗng vì Shopee không có
       ngành hàng nào 0%; còn ai thật sự không mất tiền đóng gói thì đặt 0 ở
       bảng phí của gian hàng, chứ không đặt ở từng sản phẩm. */
    const fp = +c.feePct;
    c.feePct = isFinite(fp) && fp > 0 ? Math.min(fp, 60) : 0;
    const vp = +c.voucherPct;
    c.voucherPct = isFinite(vp) && vp > 0 ? Math.min(vp, 90) : 0;
    /* Quà tặng kèm để tăng tỉ lệ chốt. Đứng riêng chứ không cộng thẳng vào
       giá vốn: nó là một quyết định bán hàng có thể bỏ, còn giá vốn thì
       không — gộp lại là mất khả năng thử "bỏ quà thì lãi thêm bao nhiêu". */
    c.gift = parseMoney(c.gift);
    /* Size của cùng một con hàng — 50gr / 100gr / 150gr. Mảng RỖNG là bình
       thường và là mặc định: phần lớn sản phẩm không có size, lúc đó giá vốn
       và giá bán nằm thẳng ở đây như cũ.

       Size chỉ mang BA thứ của riêng nó: tên, giá vốn, giá bán. Voucher, quà,
       phí ngành hàng, phí đóng gói đều lấy từ sản phẩm mẹ — cùng một ngành
       hàng, cùng một cái hộp. Cho size ô riêng cho từng thứ nghe có vẻ linh
       hoạt hơn, nhưng thực tế là bốn chỗ phải sửa mỗi lần Shopee đổi phí, và
       sót một chỗ thì sai âm thầm. */
    /* ★ Key SKU / hero — con hàng gánh doanh số, đáng theo giá đối thủ hằng
       tuần. Chỉ là một DẤU trên sản phẩm đã có, không phải một kho thứ hai:
       hai bản giá vốn của cùng một con sẽ trôi khỏi nhau, và không ai phát
       hiện cho tới lúc tính sai tiền thật. */
    c.hero = !!c.hero;
    /* 🔒 Giữ giá hãng: hãng bắt bán ĐÚNG giá niêm yết của họ, thấp hơn là bị
       cảnh cáo phá giá. Lúc đó giá treo trên Shopee không phải thứ mình tự
       chọn nữa — nó phải là giá hãng CỘNG voucher shop, để khách dùng voucher
       xong trả đúng giá hãng. giaHang là giá của hãng; giá treo tính ra từ nó
       (giaShopee). Không phải con nào cũng bị bắt, nên đây là một dấu riêng. */
    c.giuGia  = !!c.giuGia;
    c.giaHang = parseMoney(c.giaHang);
    /* si1 / si2 / siLog: giá sỉ ĐỢT ĐẦU (17/11/2026) để ở đây; từ bản sau nằm ở
       bộ `giasi` (nhân viên đọc được mà không thấy giá vốn). Còn đọc chỉ để
       giasiDongBo() chuyển sang rồi xoá. */
    c.si1 = parseMoney(c.si1);
    c.si2 = parseMoney(c.si2);
    c.siLog = (Array.isArray(c.siLog) ? c.siLog : []).filter(l => l && typeof l === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(l.date || ''))
      .map(l => ({sid: String(l.sid || ''), date: l.date, si1: parseMoney(l.si1), si2: parseMoney(l.si2),
                  note: String(l.note || '').slice(0, 200), by: String(l.by || '')}))
      .sort((a, b) => a.date.localeCompare(b.date)).slice(-400);

    /* Năm ô đối thủ LUÔN có mặt, kể cả khi trống — giống ba ô trong mục Đánh
       từ khoá. Nhờ vậy chỗ nào vẽ cũng đọc thẳng c.rivals[3] được mà không
       phải hỏi "có tồn tại không", và ô trống vẫn là một chỗ mời điền chứ
       không phải một nút "thêm dòng" nữa phải đi tìm. */
    if (!Array.isArray(c.rivals)) c.rivals = [];
    c.rivals = c.rivals.slice(0, RIVAL_SLOTS).map((r, i) => ({
      rid:   RIVAL_IDS[i],
      name:  String(r && r.name  != null ? r.name  : ''),
      shop:  String(r && r.shop  != null ? r.shop  : ''),
      url:   String(r && r.url   != null ? r.url   : ''),
      promo: String(r && r.promo != null ? r.promo : ''),
      price: parseMoney(r && r.price),
      /* Ngày kiểm giá. Bắt buộc có vì giá đối thủ ôi thiu nhanh hơn bảng phí
         Shopee nhiều — không có mốc này thì ba tuần sau vẫn đang quyết định
         bằng giá của tháng trước mà không biết. */
      at:    /^\d{4}-\d{2}-\d{2}$/.test(r && r.at) ? r.at : ''
    }));
    while (c.rivals.length < RIVAL_SLOTS)
      c.rivals.push({rid: RIVAL_IDS[c.rivals.length], name:'', shop:'', url:'',
                     promo:'', price:0, at:''});

    if (!Array.isArray(c.sizes)) c.sizes = [];
    c.sizes = c.sizes.filter(x => x && typeof x === 'object').map(x => ({
      sid:   String(x.sid || uid()),
      name:  String(x.name != null ? x.name : ''),
      note:  String(x.note != null ? x.note : ''),
      cost:  parseMoney(x.cost),
      price: parseMoney(x.price),
      /* giá hãng của riêng size này — mỗi size hãng niêm yết một giá */
      giaHang: parseMoney(x.giaHang),
      /* giá sỉ của riêng size này — xem c.si1 / c.si2 */
      si1: parseMoney(x.si1), si2: parseMoney(x.si2)
    }));

    /* Combo dựng từ chính sản phẩm này. Để trong bản ghi giá vốn chứ không
       tách bộ riêng: một combo không sống được nếu thiếu sản phẩm chính, và
       giá vốn phần chính nó lấy thẳng từ đây, không chép lại. */
    if (!Array.isArray(c.combos)) c.combos = [];
    const coSid = new Set(c.sizes.map(x => x.sid));
    c.combos = c.combos.filter(x => x && typeof x === 'object').map(x => {
      const v = +x.voucherPct;
      /* Combo ghép từ size nào. Size bị xoá thì combo rơi về sản phẩm gốc chứ
         không biến mất — mất một combo không dấu vết thì tệ hơn nhiều so với
         một combo tính theo giá vốn gốc mà bảng có nói rõ. */
      const sid = String(x.sid || '');
      return {
        cid:     String(x.cid || uid()),
        sid:     coSid.has(sid) ? sid : '',
        name:    String(x.name != null ? x.name : ''),
        note:    String(x.note != null ? x.note : ''),
        price:   parseMoney(x.price),
        addCost: parseMoney(x.addCost),
        gift:    parseMoney(x.gift),
        voucherPct: isFinite(v) && v > 0 ? Math.min(v, 90) : 0
      };
    });
    if (c.shopId && !db.shops.some(x => x.id === c.shopId && !x.deleted)) c.shopId = '';
    /* Sản phẩm bị xoá thì dòng giá vốn cũng đi theo — giữ lại chỉ tạo ra một
       dòng không tên trong bảng, không tra ngược được là của con nào. */
    if (c.productId && !db.products.some(x => x.id === c.productId && !x.deleted)) c.deleted = true;
  });
  /* Sổ giá vốn: mỗi lần đổi giá nhập là MỘT bản ghi riêng, không phải một
     mảng nằm trong bản ghi giá vốn. Hai người cùng ghi một ngày thì mỗi người
     một dòng, máy chủ giữ cả hai — để chung một mảng thì bản đẩy sau đè mất
     dòng của bản đẩy trước, và lịch sử lại là thứ không ai kiểm lại được.

     Không đánh dấu xoá ở đây khi sản phẩm mất: ensure() chạy trên mọi máy mà
     không đóng dấu giờ, nên xoá ở đây không bao giờ tới máy chủ. Dòng mồ côi
     chỉ bị lọc lúc đọc (costLogsOf). */
  /* 🏷 giasi — một bản ghi mỗi sản phẩm (id 'gs' + mã sản phẩm, để hai máy cùng
     tạo thì trùng làm một). rows = giá sỉ đang dùng của từng size ('' = không
     size) kèm tên size và giá lẻ chụp lại — nhân viên không đọc được bộ costs
     nên không tự tra ra tên size được. log = lịch sử đổi giá sỉ. */
  db.giasi.forEach(g => {
    g.productId = String(g.productId || '');
    g.rows = (Array.isArray(g.rows) ? g.rows : []).filter(r => r && typeof r === 'object').map(r => ({
      sid: String(r.sid || ''), nhan: String(r.nhan || ''), si1: parseMoney(r.si1), si2: parseMoney(r.si2), le: parseMoney(r.le), ban: parseMoney(r.ban)}));
    g.log = (Array.isArray(g.log) ? g.log : []).filter(l => l && typeof l === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(l.date || ''))
      .map(l => ({sid: String(l.sid || ''), date: l.date, si1: parseMoney(l.si1), si2: parseMoney(l.si2),
                  note: String(l.note || '').slice(0, 200), by: String(l.by || '')}))
      .sort((a, b) => a.date.localeCompare(b.date)).slice(-400);
  });
  db.costlogs.forEach(l => {
    ['productId','sid','note'].forEach(f => { if (typeof l[f] !== 'string') l[f] = String(l[f] == null ? '' : l[f]); });
    l.cost = parseMoney(l.cost);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.date || '')) l.date = String(l.updatedAt || '').slice(0,10) || today();
  });
  /* Ba ô kiểu {bước: …} dưới đây phải kiểm cả Array.isArray: máy chủ PHP đọc
     {} rỗng thành mảng rỗng rồi trả về [] — không chặn thì lần gán
     dueOv.up đầu tiên ghi vào một mảng và mất luôn. */
  const bang = o => (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  db.launches.forEach(L => {
    ['name','shopId','brand','note'].forEach(f => { if (typeof L[f] !== 'string') L[f] = String(L[f] == null ? '' : L[f]); });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(L.date || '')) L.date = String(L.updatedAt || '').slice(0,10) || today();
    L.newBrand = !!L.newBrand;
    L.closed   = !!L.closed;
    L.pids = Array.from(new Set((Array.isArray(L.pids) ? L.pids : []).map(String).filter(Boolean)));
    L.dueOv = bang(L.dueOv); L.who = bang(L.who); L.whoName = bang(L.whoName);
  });
  db.lsteps.forEach(st => {
    ['label','icon','scope','who','whoName'].forEach(f => { if (typeof st[f] !== 'string') st[f] = String(st[f] == null ? '' : st[f]); });
    if (!['sp','brand'].includes(st.scope)) st.scope = 'sp';
    st.days = Math.max(0, Math.min(90, Math.round(+st.days || 0)));
    st.off  = !!st.off;
    st.order = isFinite(+st.order) ? +st.order : 500;
  });
  db.lmarks.forEach(m => {
    ['launchId','pid','step','whoName','note'].forEach(f => { if (typeof m[f] !== 'string') m[f] = String(m[f] == null ? '' : m[f]); });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m.at || '')) m.at = String(m.updatedAt || '').slice(0,10) || today();
    m.auto = !!m.auto; m.pending = !!m.pending; m.off = !!m.off;
    if (!m.val || typeof m.val !== 'object' || Array.isArray(m.val)) m.val = null;
  });
  db.projects.forEach(pj => {
    ['shopId','name','note','stage'].forEach(f => { if (typeof pj[f] !== 'string') pj[f] = String(pj[f] == null ? '' : pj[f]); });
    if (!PJ_STAGES.some(x => x.id === pj.stage)) pj.stage = 'draft';
    if (pj.shopId && !db.shops.some(x => x.id === pj.shopId && !x.deleted)) pj.shopId = '';
    const r = pj.rival && typeof pj.rival === 'object' ? pj.rival : {};
    pj.rival = {name: String(r.name || ''), url: String(r.url || ''), price: parseMoney(r.price)};
    /* Chỉ giữ id. Sản phẩm bị xoá thì lặng lẽ rời khỏi dự án — ở đây làm thế
       là đúng, vì dự án chỉ là một cách gom: mất một con khỏi nhóm không làm
       con số nào của những con còn lại sai đi. */
    if (!Array.isArray(pj.productIds)) pj.productIds = [];
    /* Chuyển bản cũ: dự án từng giữ "phương án" và "phần", mỗi phần trỏ tới
       một sản phẩm. Gom hết id đó lại thành danh sách sản phẩm của dự án.
       Vứt thẳng plans đi thì người đã dựng vài phương án mất sạch công mà
       không có một dòng nào báo — mà đây đúng là loại mất mát không bao giờ
       lần ra được sau này. */
    if (Array.isArray(pj.plans) && pj.plans.length && !pj.productIds.length)
      pj.plans.forEach(pl => (pl && Array.isArray(pl.parts) ? pl.parts : [])
        .forEach(q => { if (q && q.productId) pj.productIds.push(String(q.productId)); }));
    delete pj.plans;
    const co = new Set();
    pj.productIds = pj.productIds.map(x => String(x || ''))
      .filter(x => x && !co.has(x) && co.add(x) !== null &&
                   db.products.some(q => q.id === x && !q.deleted));
  });
  db.kwranks.forEach(r => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) r.date = today();
    ['kwId','sid','note'].forEach(f => { if (typeof r[f] !== 'string') r[f] = String(r[f] == null ? '' : r[f]); });
    /* Hạng 0 = tìm hết mấy trang đầu mà không thấy. Giữ 0 chứ không đổi
       thành rỗng: "không thấy" là một kết quả, và nó khác hẳn "chưa đi tìm". */
    r.rank = Math.max(0, Math.round(+r.rank || 0));
    if (r.kwId && !db.keywords.some(k => k.id === r.kwId && !k.deleted)) r.deleted = true;
  });
  db.orderstats.forEach(o => {
    if (!/^\d{4}-\d{2}$/.test(o.ym || '')) o.ym = String(o.from || today()).slice(0,7);
    if (typeof o.shopId !== 'string') o.shopId = String(o.shopId == null ? '' : o.shopId);
    ['orders','units','gmv','huyOrders','huyGmv','spTong']
      .forEach(f => o[f] = Math.max(0, Math.round(+o[f] || 0)));
    /* Ba mảng này vẽ thẳng ra biểu đồ nên độ dài phải đúng — một mảng 23 phần
       tử sẽ vẽ ra một cái cột thiếu mà không báo lỗi gì. */
    o.gio = Array.from({length:24}, (_, h) => {
      const x = (o.gio && o.gio[h]) || {};
      return {orders:+x.orders||0, units:+x.units||0, gmv:+x.gmv||0, huy:+x.huy||0};
    });
    o.thu = Array.from({length:7}, (_, d) => {
      const x = (o.thu && o.thu[d]) || {};
      return {orders:+x.orders||0, gmv:+x.gmv||0};
    });
    o.sp = (Array.isArray(o.sp) ? o.sp : []).map(x => ({
      name: String(x.name || ''), sku: String(x.sku || ''),
      units: +x.units||0, gmv: +x.gmv||0,
      gio: Array.from({length:24}, (_, h) => +((x.gio||[])[h]) || 0)
    }));
  });
  db.actions.forEach(a => {
    if (!ACTION_TYPES[a.type]) a.type = 'other';
    if (!a.date) a.date = today();
    if (a.reviewDays === undefined) a.reviewDays = 7;
    if (!a.reviewAt && a.reviewDays) a.reviewAt = addDays(a.date, a.reviewDays);
    if (!VERDICTS[a.verdict]) a.verdict = '';
    ['productId','title','detail','before','after','verdictNote'].forEach(f => {
      if (a[f] === undefined) a[f] = '';
    });
    a.done = !!a.done;
  });
  db.brands.forEach(b => {
    if (typeof b.name !== 'string') b.name = String(b.name || 'Không tên');
    ['note','color'].forEach(f => { if (b[f] === undefined) b[f] = ''; });
    /* Hãng có bắt giữ giá niêm yết không: 'yes' · 'no' · '' = chưa hỏi.
       Để ở thương hiệu chứ không ở từng sản phẩm, vì luật này là của hãng —
       hỏi một lần lúc nhận brand mới, con nào thêm sau cũng theo. */
    if (!['yes','no'].includes(b.giuGia)) b.giuGia = '';
  });
  db.statuses.forEach((s, i) => {
    if (typeof s.name !== 'string') s.name = String(s.name || 'Không tên');
    if (!s.color) s.color = '#8d95a5';
    if (typeof s.order !== 'number') s.order = i;
    s.follow = Math.max(0, +s.follow || 0);
  });
  db.templates.forEach((t, i) => {
    if (typeof t.name !== 'string') t.name = String(t.name || 'Không tên');
    if (typeof t.body !== 'string') t.body = String(t.body || '');
    if (!TPL_CATS[t.cat]) t.cat = 'other';
    if (typeof t.order !== 'number') t.order = i;
  });
  /* Tuần số liệu Shopee. Mọi ô đếm phải là số — một ô còn là chuỗi "1.229"
     thì mọi phép cộng bên dưới lặng lẽ nối chuỗi thay vì cộng. */
  db.spweeks.forEach(w => {
    if (!w.from) w.from = thisMonday();
    if (!w.to || w.to < w.from) w.to = addDays(w.from, 6);
    SP_COUNTS.forEach(f => w[f] = parseCount(w[f]));
    w.gmv  = parseMoney(w.gmv);
    w.cGmv = parseMoney(w.cGmv);
    w.ch  = Object.assign({card:0, live:0, video:0, affiliate:0}, w.ch || {});
    w.src = Object.assign({search:0, rec:0, shop:0, cart:0, promo:0, other:0}, w.src || {});
    Object.keys(w.ch).forEach(k => w.ch[k] = parseMoney(w.ch[k]));
    Object.keys(w.src).forEach(k => w.src[k] = parseMoney(w.src[k]));
    ['productId','note','chFrom','chTo','odd'].forEach(f => { if (w[f] === undefined) w[f] = ''; });
    if (!SP_ODD[w.odd]) w.odd = '';
  });
  db.impacts.forEach(im => {
    if (!IMP_TYPES[im.type]) im.type = 'other';
    if (!im.date) im.date = today();
    if (im.reviewDays === undefined) im.reviewDays = 7;
    if (!im.reviewAt && im.reviewDays) im.reviewAt = addDays(im.date, im.reviewDays);
    if (!SP_STAGE[im.metric]) im.metric = IMP_TYPES[im.type].metric || '';
    if (!VERDICTS[im.verdict]) im.verdict = '';
    ['productId','title','detail','verdictNote'].forEach(f => { if (im[f] === undefined) im[f] = ''; });
    im.done = !!im.done;
  });
  /* Người đăng để ở ô `poster`, KHÔNG phải `by`: mọi bản ghi đều có sẵn `by`
     và stamp() ghi đè nó bằng "ai vừa sửa dòng này" (owner / staff). Đặt tên
     người đăng vào đó thì cứ lưu một cái là tên bay mất, mà mục Cần duyệt —
     thứ lọc theo by === 'staff' — cũng mù luôn với bảng này. */
  db.posts.forEach(p => {
    if (!POST_FLOWS[p.flow]) p.flow = 'fb';
    if (!p.date) p.date = today();
    ['poster','title','url','reupUrl','reupAt','productId','note']
      .forEach(f => { if (typeof p[f] !== 'string') p[f] = String(p[f] == null ? '' : p[f]); });
    /* Một bài gắn được NHIỀU sản phẩm (clip so sánh 3 loại sáp, combo…).
       Bài cũ chỉ có productId — chuyển sang mảng ở đây. productId vẫn giữ,
       bằng sản phẩm đầu tiên, để máy chưa cập nhật app vẫn đọc ra một con
       thay vì thấy bài không gắn gì. */
    if (!Array.isArray(p.productIds)) p.productIds = p.productId ? [p.productId] : [];
    const coSp = new Set();
    p.productIds = p.productIds.map(x => String(x || ''))
      .filter(x => x && !coSp.has(x) && coSp.add(x) && db.products.some(q => q.id === x && !q.deleted));
    /* Luồng không gắn sản phẩm thì không giữ sản phẩm — đổi luồng xong mà
       vẫn còn sản phẩm cũ dính lại là bảng thống kê sản phẩm đếm nhầm. */
    if (!POST_FLOWS[p.flow].needProduct) p.productIds = [];
    p.productId = p.productIds[0] || '';
    /* Kênh đăng — tên tài khoản/trang bài lên, một bài lên được nhiều kênh.
       Giữ TÊN chứ không giữ id của một danh sách kênh riêng: danh sách đó sẽ
       phải có quyền riêng, đồng bộ riêng, và chỉ để đổi lấy một cái tên. Gõ
       trùng tên khác hoa thường thì gộp về một. */
    if (!Array.isArray(p.channels)) p.channels = [];
    const coKn = new Set();
    p.channels = p.channels.map(x => String(x || '').trim().replace(/\s+/g, ' '))
      .filter(x => x && !coKn.has(norm(x)) && coKn.add(norm(x)));
    if (!p.reupUrl) p.reupAt = '';
  });
  db.builds.forEach(b => {
    if (typeof b.name !== 'string') b.name = String(b.name || 'Chưa đặt tên');
    if (!BUILD_MODE[b.mode]) b.mode = 'new';
    if (!BUILD_ST[b.st]) b.st = 'dang';
    if (!Array.isArray(b.refs)) b.refs = [];
    if (!Array.isArray(b.vars)) b.vars = [];
    b.vars.forEach(v => { if (!v.vk) v.vk = uid(); v.pb = parseMoney(v.pb); v.p = parseMoney(v.p); v.n = String(v.n || ''); });
    b.vPct = Math.max(0, Math.min(90, +b.vPct || 0));
    if (typeof b.vShop !== 'object' || !b.vShop || Array.isArray(b.vShop)) b.vShop = {};
    Object.keys(b.vShop).forEach(k => { const x = +b.vShop[k]; if (!isFinite(x)) delete b.vShop[k]; else b.vShop[k] = Math.max(0, Math.min(90, x)); });
    if (typeof b.pol !== 'object' || !b.pol) b.pol = {};
    ['ideaId','productId','who','whoName','goal','priceNote','created','shopId'].forEach(f => { if (b[f] === undefined) b[f] = ''; });
  });
  db.btasks.forEach(t => {
    if (!BUILD_SECS[t.sec]) t.sec = 'other';
    if (!BTASK_ST[t.st]) t.st = 'todo';
    ['title','who','whoName','due','note','doneAt','byName'].forEach(f => { if (t[f] === undefined) t[f] = ''; });
  });
  db.bimgs.forEach(i => {
    if (!BIMG_SLOTS[i.slot]) i.slot = 'phu';
    if (!BIMG_ST[i.st]) i.st = 'nhap';
    ['cap','note','byName'].forEach(f => { if (i[f] === undefined) i[f] = ''; });
  });
  db.ideas.forEach(i => {
    if (typeof i.name !== 'string') i.name = String(i.name || 'Chưa đặt tên');
    if (!IDEA_STAGE[i.stage]) i.stage = 'idea';
    i.cost  = parseMoney(i.cost);
    i.price = parseMoney(i.price);
    i.compPrice = parseMoney(i.compPrice);
    i.score = Object.assign({demand:0, comp:0, margin:0, ease:0}, i.score || {});
    IDEA_AXES.forEach(a => i.score[a.id] = clamp(+i.score[a.id] || 0, 0, 5));
    if (typeof i.checks !== 'object' || !i.checks) i.checks = {};
    i.dates = Object.assign({idea:'', research:'', sample:'', listing:'', live:'', won:''}, i.dates || {});
    ['brand','category','source','supplier','link','note','nextAt','nextNote',
     'productId','killReason'].forEach(f => { if (i[f] === undefined) i[f] = ''; });
    /* trỏ tới sản phẩm đã xoá thì cắt liên kết, đừng để tra ra undefined */
    if (i.productId && !db.products.some(p => p.id === i.productId && !p.deleted)) i.productId = '';
  });
}

/* Safari ở chế độ riêng tư, hoặc kho đầy, sẽ ném lỗi ở đây. Không bắt thì
   thao tác đang làm dở sẽ đứng im mà không báo gì. */
let _saveWarned = false;
function persist(){
  try { localStorage.setItem(KEY, JSON.stringify(dbDeCat())); return true; }
  catch(e){
    if (!_saveWarned){
      _saveWarned = true;
      toast(window.Server && Server.authed()
        ? 'Trình duyệt này hết chỗ lưu tạm. Dữ liệu vẫn gửi lên máy chủ — đợi góc trái báo "đã đồng bộ" rồi hãy đóng tab'
        : 'Không lưu được xuống máy — hãy xuất sao lưu ngay và kiểm tra dung lượng trình duyệt');
    }
    return false;
  }
}
function save(){
  /* Vừa nhập giá vốn, dán link Shopee, ghi bài… thì ô tương ứng ở Hàng mới
     về phải đóng ngay lúc này, không đợi lần đồng bộ sau */
  try { launchAutoMarks(); } catch(e){ console.error(e); }
  persist();
  if (window.Sync) Sync.markDirty();
}

/* ---------------- truy vấn cơ bản ---------------- */
const kols      = () => alive(db.kols);
const bookings  = () => alive(db.bookings);
const clips     = () => alive(db.clips);
const products  = () => alive(db.products);
const adperiods = () => alive(db.adperiods);
const actions   = () => alive(db.actions);
const brands    = () => alive(db.brands).sort((a,b) => a.name.localeCompare(b.name, 'vi'));
const statuses  = () => alive(db.statuses).sort((a,b) => (a.order||0) - (b.order||0));
const templates = () => alive(db.templates).sort((a,b) =>
  (Object.keys(TPL_CATS).indexOf(a.cat) - Object.keys(TPL_CATS).indexOf(b.cat)) ||
  ((a.order||0) - (b.order||0)) || a.name.localeCompare(b.name, 'vi'));

const kolOf     = id => kols().find(k => k.id === id) || null;
const bookingOf = id => bookings().find(b => b.id === id) || null;
const clipOf    = id => clips().find(c => c.id === id) || null;
const productOf = id => products().find(p => p.id === id) || null;
const actionOf  = id => actions().find(a => a.id === id) || null;
const brandOf   = id => brands().find(b => b.id === id) || null;
const statusOf  = id => statuses().find(s => s.id === id) || null;
const templateOf= id => templates().find(t => t.id === id) || null;

const kolName = id => (kolOf(id) || {}).name || '— đã xoá —';
const productName = id => (productOf(id) || {}).name || '— đã xoá —';
/* Booking có thể trỏ tới sản phẩm, hoặc chỉ có tên gõ tay từ trước */
const bookingProduct = b => b.productId ? productName(b.productId) : (b.product || '');

const allBrands = () => brands().map(b => b.name);
function allNiches(){
  const set = new Set();
  kols().forEach(k => k.niches.forEach(n => { if (n) set.add(n); }));
  return Array.from(set).sort((a,b) => a.localeCompare(b, 'vi'));
}
function allProductNames(){
  const set = new Set();
  bookings().forEach(b => { if (b.product) set.add(b.product); });
  products().forEach(p => { if (p.name) set.add(p.name); });
  return Array.from(set).sort((a,b) => a.localeCompare(b, 'vi'));
}

/* ============================================================
   TÀI NGUYÊN — thương hiệu, sản phẩm, tình trạng
   ============================================================ */

/* mọi thứ dính tới một sản phẩm, gom về một chỗ:
   ai đã làm, clip nào, tốn bao nhiêu, quảng cáo ra sao */
function productBookings(pid){
  const p = productOf(pid);
  const nm = p ? norm(p.name) : '';
  return bookings().filter(b => b.productId === pid || (!b.productId && nm && norm(b.product) === nm));
}
function productClips(pid){
  const ids = new Set(productBookings(pid).map(b => b.id));
  return clips().filter(c => ids.has(c.bookingId));
}
function productKols(pid){
  const map = {};
  productBookings(pid).forEach(b => {
    if (!b.kolId) return;
    (map[b.kolId] = map[b.kolId] || {kolId:b.kolId, bookings:[], cost:0, views:0, gmv:0}).bookings.push(b);
    map[b.kolId].cost += bookingCost(b);
    map[b.kolId].gmv  += b.codeGmv || 0;
    clipsOfBooking(b.id).forEach(c => {
      map[b.kolId].views += clipViews(c);
      map[b.kolId].gmv   += c.gmv || 0;
    });
  });
  return Object.values(map).map(x => Object.assign(x, {
    kol: kolOf(x.kolId),
    cpm: x.views ? x.cost / x.views * 1000 : null,
    roas: x.cost ? x.gmv / x.cost : null
  })).filter(x => x.kol).sort((a,b) => b.views - a.views);
}

/* số liệu tổng của một thương hiệu — để tab Thương hiệu không chỉ là danh sách chữ */
function brandStats(name){
  const nm = norm(name);
  const ps = products().filter(p => norm(p.brand) === nm);
  const bs = bookings().filter(b => norm(b.brand) === nm);
  const pids = new Set(ps.map(p => p.id));
  const ads  = adSum(adperiods().filter(w => pids.has(w.productId)));
  const spent = bs.filter(b => ['shipped','posted','done','ghost'].includes(b.stage));
  const kocCost = spent.reduce((s,b) => s + bookingCost(b), 0);
  const bids = new Set(bs.map(b => b.id));
  const cs = clips().filter(c => bids.has(c.bookingId));
  const kocGmv = bs.reduce((s,b) => s + (b.codeGmv||0), 0) + cs.reduce((s,c) => s + (c.gmv||0), 0);
  return {
    products: ps, bookings: bs, clips: cs, ads,
    kocCost, kocGmv, views: cs.reduce((s,c) => s + clipViews(c), 0),
    totalCost: kocCost + ads.cost, totalGmv: kocGmv + ads.gmv,
    roas: (kocCost + ads.cost) ? (kocGmv + ads.gmv) / (kocCost + ads.cost) : null
  };
}

const kolsWithStatus = sid => kols().filter(k => k.statusId === sid);
/* KOL đã tới hoặc quá hạn hẹn liên hệ lại */
function dueFollowUps(){
  return kols().filter(k => k.followUpAt && dayDiff(k.followUpAt) <= 0 && k.flag !== 'blacklist')
               .sort((a,b) => a.followUpAt.localeCompare(b.followUpAt));
}

/* ============================================================
   MẪU TIN NHẮN — điền chỗ trống
   ============================================================ */

/* Gom sẵn mọi thứ biết được về một KOC (và lần booking đang nói tới)
   thành bảng chỗ-trống → giá-trị. Không biết thì để trống chứ không
   bịa: gửi nhầm giá cho khách còn tệ hơn là phải gõ tay một chữ. */
function tplContext(kolId, bookingId){
  const k = kolOf(kolId) || {};
  const b = bookingId ? bookingOf(bookingId) : null;
  const ch = mainChannel(k);
  const p  = b ? (productOf(b.productId) || null) : null;

  return {
    ten:     k.name || '',
    handle:  k.handle || '',
    kenh:    ch ? PLATFORMS[ch.platform].label : '',
    follow:  ch && ch.followers ? num(ch.followers) : '',
    sanpham: b ? bookingProduct(b) : '',
    brand:   b ? (b.brand || (p ? p.brand : '')) : '',
    gia:     b && bookingCost(b) ? money(bookingCost(b)) : '',
    ngaygui: b && b.dates.shipped ? fmtDate(b.dates.shipped) : '',
    hanclip: b && b.dates.due ? fmtDate(b.dates.due) : '',
    code:    b ? (b.code || '') : '',
    link:    p ? (p.url || '') : '',
    ghichu:  k.followUpNote || '',
    homnay:  fmtDate(today()),
    toi:     db.settings.myName || ''
  };
}
/* {ten} → giá trị. Chỗ nào không có dữ liệu thì giữ nguyên dấu ngoặc để
   bạn nhìn thấy mà điền, thay vì lặng lẽ để lại một câu cụt. */
function fillTemplate(body, ctx){
  return String(body || '').replace(/\{(\w+)\}/g, (m, key) => {
    const v = ctx[key];
    return v == null || v === '' ? m : v;
  });
}
/* những chỗ trống chưa điền được — hiện ra để nhắc trước khi chép */
function missingVars(text){
  const out = [];
  String(text || '').replace(/\{(\w+)\}/g, (m, key) => { if (!out.includes(key)) out.push(key); return m; });
  return out;
}

/* ============================================================
   CẦN BẠN DUYỆT — nhân viên đã nhập, chủ chưa xem qua

   Không phải một quy trình "chờ phê duyệt": bản ghi vẫn có hiệu lực ngay.
   Đây chỉ là danh sách "từ lần bạn xem gần nhất tới giờ, nhân viên đã đổi
   những gì" — để bạn soi một lượt rồi chốt, không phải đi khắp app mò.

   Vì sao lọc kiểu này chạy được mà không cần thêm quy trình cho nhân viên:
   mọi bản ghi đều đã mang sẵn `by` (mục 1). Nhân viên nhập là by='staff';
   bạn bấm "đã xem" thì ghi `seen`, còn `by` giữ nguyên để biết ai đã nhập.
   ============================================================ */
/* adcamps và addays cố ý KHÔNG có trong đây. Chúng vào bằng đường nạp file:
   một lần nạp là trăm rưỡi dòng, mà "Cần bạn duyệt" xếp mỗi dòng một mục —
   duyệt tay trăm rưỡi dòng số máy móc thì không ai duyệt, và những thứ đáng
   duyệt thật (một deal, một clip) sẽ chìm mất trong đó. Số quảng cáo được
   soi bằng cờ cảnh báo trong chính báo cáo, đó mới là chỗ đọc được. */
const REVIEW_KINDS = {
  adfixes:   'Việc làm trên chiến dịch quảng cáo',
  keywords:  'Dự án đánh từ khoá',
  costs:     'Giá vốn sản phẩm',
  costlogs:  'Cập nhật giá vốn',
  launches:  'Đợt hàng mới về',
  projects:  'Dự án — sản phẩm tổng',
  adperiods: 'Kỳ số liệu quảng cáo',
  spweeks:   'Tuần số liệu Shopee',
  impacts:   'Hành động cải thiện sản phẩm',
  clips:     'Clip',
  posts:     'Bài đăng nội bộ',
  bookings:  'Booking',
  kols:      'Hồ sơ KOC',
  actions:   'Hành động quảng cáo',
  shops:     'Gian hàng',
  products:  'Sản phẩm',
  ideas:     'Sản phẩm mới',
  brands:    'Thương hiệu',
  statuses:  'Tình trạng KOC',
  templates: 'Mẫu tin nhắn'
};

/* Mô tả một dòng cần duyệt sao cho đọc là hiểu, không phải bấm vào mới biết */
function reviewLabel(kind, rec){
  switch (kind){
    case 'adperiods': {
      const p = productOf(rec.productId);
      const m = adMetrics(rec);
      return {title: (p ? p.name : 'sản phẩm đã xoá') + ' · ' + periodLabel(rec),
              sub: periodRange(rec) + ' · chi ' + moneyShort(m.cost) + ' · GMV ' + moneyShort(m.gmv)
                   + ' · ROAS ' + xText(m.roas),
              go: rec.productId ? ['product', rec.productId] : null};
    }
    case 'clips': {
      const b = rec.bookingId ? bookingOf(rec.bookingId) : null;
      return {title: rec.title || 'clip chưa đặt tên',
              sub: (b ? kolName(b.kolId) + ' · ' : '') + PLATFORMS[rec.platform].label
                   + (rec.postedAt ? ' · lên ' + fmtDate(rec.postedAt) : ''),
              go: b ? ['kol', b.kolId] : null};
    }
    case 'posts': {
      const F = POST_FLOWS[rec.flow] || POST_FLOWS.fb;
      const ps = postProducts(rec);
      return {title: F.icon + ' ' + (rec.title || 'bài ' + F.short + ' ngày ' + fmtDate(rec.date)),
              sub: F.label + (rec.poster ? ' · ' + rec.poster : '') + ' · ' + fmtDate(rec.date)
                   + ((rec.channels || []).length ? ' · ' + rec.channels.join(', ') : '')
                   + (ps.length ? ' · ' + ps.map(x => x.name).join(', ') : '')
                   + (rec.reupUrl ? ' · đã reup' : ' · chưa reup'),
              go: [F.page || 'postfb', '']};
    }
    case 'bookings':
      return {title: kolName(rec.kolId) + ' · ' + (bookingProduct(rec) || 'chưa ghi sản phẩm'),
              sub: STAGE[rec.stage].label + ' · ' + moneyShort(bookingCost(rec)),
              go: ['kol', rec.kolId]};
    case 'kols':
      return {title: rec.name, sub: 'hồ sơ KOC', go: ['kol', rec.id]};
    case 'actions': {
      const p = productOf(rec.productId);
      return {title: (p ? p.name + ': ' : '') + (rec.title || ACTION_TYPES[rec.type].label),
              sub: ACTION_TYPES[rec.type].label + ' · làm ngày ' + fmtDate(rec.date),
              go: rec.productId ? ['product', rec.productId] : null};
    }
    case 'products':
      return {title: rec.name, sub: 'sản phẩm', go: ['product', rec.id]};
    case 'shops':
      return {title: rec.name, sub: 'gian hàng' + (rec.code ? ' · mã ' + rec.code : ''),
              go: ['adreport', '']};
    case 'spweeks': {
      const p = productOf(rec.productId);
      const m = spMetrics(rec);
      return {title: (p ? p.name : 'sản phẩm đã xoá') + ' · tuần ' + fmtShort(rec.from) + '–' + fmtShort(rec.to),
              sub: num(m.impV) + ' lượt hiển thị · CTR ' + pctText(m.ctr) +
                   ' · ' + num(m.buyers) + ' người mua · ' + moneyShort(m.gmv),
              go: rec.productId ? ['sp', rec.productId] : null};
    }
    case 'impacts': {
      const p = productOf(rec.productId);
      const s = rec.metric ? SP_STAGE[rec.metric] : null;
      return {title: (p ? p.name + ': ' : '') + (rec.title || IMP_TYPES[rec.type].label),
              sub: IMP_TYPES[rec.type].label + ' · làm ngày ' + fmtDate(rec.date) +
                   (s ? ' · nhắm vào ' + s.label.toLowerCase() : ''),
              go: rec.productId ? ['sp', rec.productId] : null};
    }
    case 'adfixes': {
      const c = adFixCamp(rec);
      return {title: rec.name + ': ' + AD_FIX_TYPES[rec.type].label,
              sub: (rec.whoName ? 'phụ trách ' + rec.whoName + ' · ' : '') +
                   'làm ngày ' + fmtDate(rec.date) +
                   (rec.mute ? ' · đánh dấu cố ý để vậy'
                             : rec.reviewAt ? ' · hẹn đo lại ' + fmtDate(rec.reviewAt) : '') +
                   (rec.detail ? ' · ' + rec.detail : ''),
              go: c ? ['adcamp', c.id] : ['adreport', '']};
    }
    case 'keywords': {
      const g = kwGap(rec);
      return {title: 'Từ khoá ' + rec.name,
              sub: KW_STAGE[rec.stage].label +
                   (rec.volume ? ' · ' + dem(rec.volume) + ' lượt tìm/tháng' : '') +
                   (rec.whoName ? ' · phụ trách ' + rec.whoName : '') +
                   (g ? (g.trong ? ' · đã trong top' : ' · còn thiếu ' + dem(g.thieu) + ' đơn/tháng') : ''),
              go: ['kw', rec.id]};
    }
    case 'projects': {
      const cd = projCard(rec);
      return {title: 'Dự án: ' + (rec.name || 'chưa đặt tên'),
              sub: (rec.shopId ? shopName(rec.shopId) + ' · ' : '') +
                   cd.n + ' sản phẩm' +
                   (cd.nLo ? ' · ' + cd.nLo + ' đang lỗ' : '') +
                   (rec.rival && rec.rival.price ? ' · đối thủ ' + moneyShort(rec.rival.price) : '')};
    }
    case 'costs': {
      const pr = productOf(rec.productId);
      const x  = pr ? costCalc(pr) : null;
      return {title: (pr ? pr.name : 'Sản phẩm đã xoá') + ': giá vốn ' + money(rec.cost),
              sub: (rec.shopId ? shopName(rec.shopId) + ' · ' : '') +
                   (x ? (x.lo ? 'ĐANG LỖ ' + money(-x.lai) + ' mỗi đơn'
                              : 'lãi ' + money(x.lai) + '/đơn · ROAS min ' + xText(x.roas))
                      : 'chưa có giá bán nên chưa tính được'),
              go: pr ? ['costsp', pr.id] : ['cost', '']};
    }
    case 'costlogs': {
      const pr = productOf(rec.productId);
      const c  = pr ? costOf(pr.id) : null;
      const sz = rec.sid && c ? (c.sizes || []).find(x => x.sid === rec.sid) : null;
      return {title: (pr ? pr.name : 'Sản phẩm đã xoá') + (sz ? ' · ' + (sz.name || 'size') : '') +
                     ': giá vốn ' + money(rec.cost),
              sub: 'áp dụng từ ' + fmtDate(rec.date) + (rec.note ? ' · ' + rec.note : ''),
              go: pr ? ['costsp', pr.id] : ['cost', '']};
    }
    case 'ideas':
      return {title: rec.name, sub: 'sản phẩm mới · ' + IDEA_STAGE[rec.stage].label,
              go: ['newprod', '']};
    case 'launches':
      return {title: 'Đợt hàng: ' + launchName(rec),
              sub: 'về ' + fmtDate(rec.date) + ' · ' + (rec.pids || []).length + ' sản phẩm' +
                   (rec.newBrand ? ' · brand mới' : '') + (rec.closed ? ' · đã khép' : ''),
              go: ['launch', rec.id]};
    default:
      return {title: rec.name || '(không tên)', sub: REVIEW_KINDS[kind] || kind, go: null};
  }
}

/* Nhân viên đã đổi mà bạn chưa bấm "đã xem", mới nhất lên trước */
function pendingReview(){
  const out = [];
  Object.keys(REVIEW_KINDS).forEach(kind => {
    (db[kind] || []).forEach(rec => {
      if (rec.deleted || rec.by !== 'staff' || rec.seen) return;
      let info;
      try { info = reviewLabel(kind, rec); } catch(e){ info = {title:'(không đọc được)', sub:kind, go:null}; }
      out.push(Object.assign({kind, rec, at: rec.updatedAt || ''}, info));
    });
  });
  return out.sort((a,b) => (b.at || '').localeCompare(a.at || ''));
}
/* Nhân viên không cần thấy mục này — đó là việc của chủ */
const reviewCount = () => (window.Server && !Server.isOwner()) ? 0 : pendingReview().length;

/* ============================================================
   VIỆC CẦN LÀM CÓ NGÀY HẸN — dùng cho nhắc qua Telegram

   Khác với alerts(): ở đây mỗi việc đều mang một NGÀY tuyệt đối. Máy chủ
   nhận danh sách này rồi tự lọc "đến hạn chưa" mỗi sáng, nên không cần
   bạn mở app thì lời nhắc mới chạy.

   Mỗi việc còn mang theo hai thứ nữa, để bấm nút ngay trong Telegram được:

     ref      dòng nào trong kho dữ liệu — {kind, id}
     doneSet  bấm "Xong" thì ghi những gì vào dòng đó
     dueField trường nào đang giữ ngày hẹn, để nút "dời hạn" sửa đúng chỗ

   Nghĩa là PHP không cần biết một booking là gì hay "xong" nghĩa là gì —
   nó chỉ ghi đúng những ô mà chỗ này đã chỉ sẵn. Luật nghiệp vụ vẫn chỉ
   viết một lần, ở đây.

   feed: việc này thuộc luồng nào — mỗi luồng có giờ gửi và nhánh riêng.
   ============================================================ */
const TG_FEEDS = {
  booking: {label:'Booking',    icon:'🤝', hint:'KOC tới hẹn liên hệ lại'},
  clip:    {label:'Clip',       icon:'🎬', hint:'chờ lên clip, đã gửi hàng lâu chưa thấy'},
  ads:     {label:'Shopee Ads', icon:'📊', hint:'thử nghiệm quảng cáo tới hạn xem kết quả'},
  prod:    {label:'Sản phẩm',   icon:'🛍', hint:'hàng mới về chưa up, chưa chạy quảng cáo · cải thiện sản phẩm tới hạn đo lại · sản phẩm mới tới việc kế tiếp'},
  post:    {label:'Bài đăng',   icon:'📝', hint:'bài đăng rồi mà chưa reup · gần hết tháng còn thiếu bài'}
};
const TG_FEED_IDS = Object.keys(TG_FEEDS);

function reminderTasks(){
  const A = db.settings.alerts;
  const out = [];
  const add = t => { if (t.due) out.push(t); };

  kols().forEach(k => {
    if (!k.followUpAt || k.flag === 'blacklist') return;
    const st = statusOf(k.statusId);
    add({id:'fu_' + k.id, feed:'booking', due:k.followUpAt, icon:'📞',
         title:'Liên hệ lại ' + k.name,
         sub:(st ? st.name : 'chưa đặt tình trạng') + (k.followUpNote ? ' · ' + k.followUpNote : ''),
         ref:{kind:'kols', id:k.id},
         doneLabel:'✅ Đã liên hệ', doneSet:{followUpAt:''}, dueField:'followUpAt'});
  });

  bookings().forEach(b => {
    if (b.stage !== 'shipped') return;
    const who = kolName(b.kolId), what = bookingProduct(b) || 'chưa ghi sản phẩm';
    /* "Xong" = clip đã lên. Kéo thẻ sang chặng sau và ghi ngày, y như lúc
       bạn tự kéo trong bảng booking. */
    const doneSet = {stage:'posted', 'dates.posted':'$today'};
    if (b.dates.due)
      add({id:'due_' + b.id, feed:'clip', due:b.dates.due, icon:'⏰',
           title:who + ' tới hạn lên clip', sub:what, ref:{kind:'bookings', id:b.id},
           doneLabel:'✅ Đã lên clip', doneSet, dueField:'dates.due'});
    else if (b.dates.shipped)
      add({id:'ship_' + b.id, feed:'clip', due:addDays(b.dates.shipped, A.shipDays), icon:'📦',
           title:who + ' nhận hàng lâu rồi chưa lên clip', sub:what + ' · chưa hẹn ngày cụ thể',
           ref:{kind:'bookings', id:b.id},
           doneLabel:'✅ Đã lên clip', doneSet, dueField:'dates.due'});
  });

  openActions().forEach(a => {
    const p = productOf(a.productId);
    if (!p || p.archived) return;
    /* Ở đây "xong" không phải là đã đo — đo thì phải nhập số, làm trong app.
       Nút này chỉ để khép việc lại khi bạn quyết định thôi không đo nữa. */
    add({id:'rev_' + a.id, feed:'ads', due:a.reviewAt, icon:'📊',
         title:p.name + ': tới hạn xem kết quả',
         sub:ACTION_TYPES[a.type].label + ' · ' + (a.title || 'không ghi chi tiết') + ' · làm ngày ' + fmtDate(a.date),
         ref:{kind:'actions', id:a.id},
         doneLabel:'✅ Bỏ qua lần này', doneSet:{done:true}, dueField:'reviewAt'});
  });

  /* Cải thiện sản phẩm: tới hạn nạp lại số liệu để xem thay đổi có ăn không.
     Giống trên, "xong" chỉ là khép việc lại — muốn biết kết quả thì phải nạp
     số liệu tuần mới, việc đó cần mở app. */
  openImpacts().forEach(im => {
    const p = productOf(im.productId);
    if (!p || p.archived) return;
    const s = im.metric ? SP_STAGE[im.metric] : null;
    add({id:'imp_' + im.id, feed:'prod', due:im.reviewAt, icon:IMP_TYPES[im.type].icon,
         title:p.name + ': tới hạn nạp số liệu để đo',
         sub:IMP_TYPES[im.type].label + ' ngày ' + fmtDate(im.date) +
             (s ? ' · nhắm vào ' + s.label.toLowerCase() : ''),
         ref:{kind:'impacts', id:im.id},
         doneLabel:'✅ Bỏ qua lần này', doneSet:{done:true}, dueField:'reviewAt'});
  });

  /* Chiến dịch đã sửa, tới hạn đo lại. Vào luồng `ads` cùng với các thử
     nghiệm quảng cáo khác — cùng một người đọc, cùng một nhịp. */
  adFixOpenAll().forEach(f => {
    if (f.mute || !f.reviewAt) return;
    add({id:'adfix_' + f.id, feed:'ads', due:f.reviewAt, icon:AD_FIX_TYPES[f.type].icon,
         title:'Đo lại chiến dịch: ' + f.name,
         sub:(f.whoName ? 'phụ trách: ' + f.whoName + ' · ' : '') +
             AD_FIX_TYPES[f.type].label + ' ngày ' + fmtDate(f.date) +
             (f.detail ? ' · ' + f.detail : ''),
         ref:{kind:'adfixes', id:f.id},
         doneLabel:'✅ Bỏ qua lần này', doneSet:{done:true}, dueField:'reviewAt'});
  });

  /* Dự án từ khoá: việc kế tiếp bạn tự hẹn. Đi cùng luồng `ads` vì người đọc
     báo cáo quảng cáo cũng chính là người đi tra hạng. */
  kwLive().forEach(k => {
    if (!k.nextAt) return;
    add({id:'kw_' + k.id, feed:'ads', due:k.nextAt, icon:KW_STAGE[k.stage].icon,
         title:'Từ khoá "' + k.name + '": ' + (k.nextNote || 'chưa ghi việc gì'),
         sub:(k.whoName ? 'phụ trách: ' + k.whoName + ' · ' : '') + KW_STAGE[k.stage].label,
         ref:{kind:'keywords', id:k.id},
         doneLabel:'✅ Đã làm', doneSet:{nextAt:'', nextNote:''}, dueField:'nextAt'});
  });

  /* Nạp số liệu tuần mới. Không có nút "Xong": cách duy nhất khép việc này là
     thật sự nạp số liệu, và lúc đó hạn tự đẩy đi. Nút dời hạn thì có — ghi vào
     spSnoozeUntil, đúng ô mà spDueImport() đọc. */
  /* Chỉ đẩy 3 sản phẩm gấp nhất vào danh sách nhắc.
     Vì sao phải chặn: mỗi việc tới hạn là MỘT tin Telegram riêng, mà mọi sản
     phẩm thường được nạp từ cùng một tệp nên chúng tới hạn cùng một ngày.
     Không chặn thì sáng thứ Hai bạn nhận mười lăm tin nhắn để nói đúng một
     việc — và mười lăm tin nhắn cùng lúc thì bạn sẽ tắt luôn cái luồng này.
     Số còn lại ghi gộp vào dòng cuối; danh sách đầy đủ vẫn nằm trong app. */
  const canNap = spDueImport();
  canNap.slice(0, 3).forEach((x, i) => {
    const conLai = (i === 2 && canNap.length > 3) ? canNap.length - 3 : 0;
    add({id:'imp_load_' + x.product.id, feed:'prod', due:x.due, icon:'📥',
         title:'Nạp số liệu tuần cho ' + x.product.name,
         sub:'tuần cuối đã nạp: ' + fmtShort(x.lastWeek.from) + '–' + fmtShort(x.lastWeek.to) +
             ' · ' + x.since + ' ngày trước' +
             (conLai ? ' · còn ' + conLai + ' sản phẩm nữa cũng tới hạn, xem trong app' : ''),
         ref:{kind:'products', id:x.product.id}, dueField:'spSnoozeUntil'});
  });

  /* Sản phẩm mới: việc kế tiếp bạn tự hẹn cho mình. Không có cái này thì một
     ý tưởng nằm ở chặng "chờ mẫu" ba tháng mà chẳng ai nhắc. */
  liveIdeas().forEach(i => {
    if (!i.nextAt) return;
    add({id:'idea_' + i.id, feed:'prod', due:i.nextAt, icon:IDEA_STAGE[i.stage].icon,
         title:'Sản phẩm mới: ' + i.name,
         sub:IDEA_STAGE[i.stage].label + (i.nextNote ? ' · ' + i.nextNote : ' · chưa ghi việc gì'),
         ref:{kind:'ideas', id:i.id},
         doneLabel:'✅ Đã làm', doneSet:{nextAt:'', nextNote:''}, dueField:'nextAt'});
  });

  /* Bài đăng: khoản reup còn treo. Không có nút "Xong" — đóng việc này nghĩa
     là dán được cái link, mà dán link thì phải mở app. Một nút "Xong" ở đây
     chỉ cho phép tắt lời nhắc mà không làm gì, tức là hỏng đúng thứ nó canh.
     Chặn 3 bài như bên nạp số liệu: nhân viên nghỉ vài hôm là cả chục bài
     cùng treo, mà mười tin nhắn cùng lúc thì bạn tắt luồng này luôn. */
  const canReup = postsDueReup();
  canReup.slice(0, 3).forEach((p, i) => {
    const F = POST_FLOWS[p.flow], conLai = (i === 2 && canReup.length > 3) ? canReup.length - 3 : 0;
    add({id:'reup_' + p.id, feed:'post', due:addDays(p.date, A.reupDays), icon:'🔁',
         title:'Chưa đăng lại sang ' + F.reupShort + ': ' + (p.title || 'bài ' + fmtShort(p.date)),
         sub:F.short + (p.poster ? ' · ' + p.poster : '') + ' · đăng gốc ' + agoText(p.date) +
             (conLai ? ' · còn ' + conLai + ' bài nữa cũng đang treo' : ''),
         ref:{kind:'posts', id:p.id}});
  });

  /* Gần hết tháng mà còn thiếu bài. Nhắc lúc còn 5 ngày chứ không phải ngày
     cuối cùng — hết tháng rồi thì biết cũng chẳng làm gì được nữa. */
  const thang = today().slice(0, 7);
  postMonth(thang).forEach(m => {
    if (!m.target || !m.thieu) return;
    add({id:'quota_' + m.flow + '_' + thang, feed:'post', due:addDays(monthEnd(thang), -4), icon:'📅',
         title:'Còn thiếu ' + m.thieu + ' bài ' + POST_FLOWS[m.flow].short + ' tháng này',
         sub:'đã có ' + m.n + '/' + m.target + ' bài · còn ' + m.daysLeft + ' ngày' +
             (m.pace > 1 ? ' · cần ' + m.pace.toFixed(1).replace('.',',') + ' bài mỗi ngày' : ''),
         ref:{kind:'page', id:POST_FLOWS[m.flow].page}});
  });

  /* Hàng mới về: MỘT việc cho mỗi (đợt, bước), không phải mỗi sản phẩm — một
     brand 20 con mà nhắc từng con là 20 tin nhắn, và bạn sẽ tắt luôn luồng
     này. Không có nút "Xong": bước tự kiểm chỉ đóng bằng bằng chứng, bước tự
     đánh dấu thì phải mở app tick từng con. Dời hạn thì được — dueOv.<bước>
     là đường dẫn cả app lẫn api/tg.php đều ghi vào được. */
  const laChu = !window.Server || Server.isOwner();
  const toi = norm((window.Server && Server.name && Server.name()) || '');
  launches().filter(L => !L.closed).forEach(L => {
    launchBoard(L).stat.forEach(x => {
      if (!x.open) return;
      if (x.st.kind === 'roas' && !may('cost')) return;
      const w = x.who.whoName;
      /* Nhân viên chỉ thấy việc giao cho mình (và việc chưa giao cho ai) */
      if (!laChu && w && norm(w) !== toi) return;
      const ten = x.openPs.slice(0, 3).map(p => p.name).join(', ') +
                  (x.openPs.length > 3 ? ' +' + (x.openPs.length - 3) : '');
      add({id:'ln_' + L.id + '_' + x.st.id, feed:'prod', due:x.due, icon:x.st.icon,
           title: x.st.scope === 'brand'
             ? (L.brand || launchName(L)) + ': ' + x.st.label
             : launchName(L) + ' — ' + x.st.label + ': còn ' + x.open + '/' + x.n + ' sản phẩm',
           sub: (w ? 'phụ trách ' + w : 'chưa giao cho ai') + ' · hàng về ' + fmtDate(L.date) +
                (ten ? ' · ' + ten : ''),
           ref:{kind:'launches', id:L.id}, dueField:'dueOv.' + x.st.id});
    });
  });

  return out.sort((x,y) => x.due.localeCompare(y.due));
}

/* ---- áp công thức của một việc vào dữ liệu, ngay tại máy ----
   Cùng đọc doneSet / dueField mà api/tg.php đọc, nên nút trong app và nút
   dưới tin nhắn Telegram không thể lệch nhau: sửa luật ở reminderTasks()
   là cả hai đường đổi theo. */
function taskRecord(t){
  const ref = t && t.ref;
  if (!ref || !db[ref.kind]) return null;
  return db[ref.kind].find(x => x.id === ref.id && !x.deleted) || null;
}
function applyTaskSet(t, set){
  const rec = taskRecord(t);
  if (!rec) return false;
  Object.keys(set).forEach(path => {
    const v = set[path] === '$today' ? today() : set[path];
    const ks = path.split('.');
    let cur = rec;
    ks.slice(0,-1).forEach(k => { if (typeof cur[k] !== 'object' || cur[k] == null) cur[k] = {}; cur = cur[k]; });
    cur[ks[ks.length-1]] = v;
  });
  stamp(rec);
  return true;
}
/* Bấm "xong" */
const taskDone = t => t.doneSet ? applyTaskSet(t, t.doneSet) : false;
/* Dời hạn thêm n ngày, tính từ HÔM NAY chứ không phải từ hạn cũ — việc đã
   trễ 5 ngày mà cộng vào hạn cũ thì vẫn còn trễ, bấm xong chẳng thấy gì đổi. */
const taskPush = (t, n) => t.dueField ? applyTaskSet(t, {[t.dueField]: addDays(today(), n)}) : false;

/* Việc cần làm hôm nay, gom theo luồng. days = nhìn trước bao nhiêu ngày. */
/* Việc MÁY CHỦ tự dựng — hiện là gợi ý nâng ROAS mục tiêu (adTgTasks() ở
   api/lib.php). Máy chủ tính từ số quảng cáo tự động mà app không có (ROAS
   mục tiêu thật của từng chiến dịch), nên app hỏi máy chủ (ensureAdTg ở
   js/app.js) rồi giữ tạm ở đây. KHÔNG trộn vào reminderTasks(): danh sách đó
   là thứ app đẩy lên cho Telegram, còn máy chủ tự cộng việc của nó lúc gửi —
   trộn vào thì một việc đi Telegram hai lần. */
const adTg = {tasks:null, luc:0, busy:false};
/* ⏰ việc "Quét đối thủ" (rvNhac ở api/lib.php) — người có quyền Theo dõi đối thủ */
const rvNhacV = {tasks:null, luc:0, busy:false};
/* 🩺 Tình trạng những thứ tự chạy (ttDanhSach ở api/lib.php) — chỉ chủ, trang Hôm nay */
const ttv = {ds:null, luc:0, busy:false};
/* Số quảng cáo cộng theo gian hàng + ngày (adNgay ở api/lib.php) — Tổng quan, Tổng quan QC */
const adn = {data:null, luc:0, busy:false, err:''};
const serverTasks = () => ((may('adreport') || may('ads')) ? (adTg.tasks || []) : [])
  .concat(may('rival') ? (rvNhacV.tasks || []) : []).filter(t => t && t.id && t.due);
function todayTasks(days){
  const limit = addDays(today(), Math.max(0, days || 0));
  const out = {};
  TG_FEED_IDS.forEach(f => { out[f] = []; });
  reminderTasks().concat(serverTasks()).forEach(t => {
    if (t.due > limit || t.id.startsWith('imp_load_')) return;
    (out[t.feed] || out.booking).push(t);
  });
  /* Nạp số liệu tuần: cả danh sách là MỘT việc — ngồi nạp là nạp một lượt. (Telegram vẫn
     nhận ba dòng từng sản phẩm như reminderTasks() soạn.) */
  const nap = spDueImport().filter(x => x.due <= limit);
  if (nap.length){
    const t = {id:'nap_nhom', feed:'prod', due:nap[0].due, icon:'📥', nap,
      title: nap.length === 1 ? 'Nạp số liệu tuần cho ' + nap[0].product.name : 'Nạp số liệu tuần cho ' + nap.length + ' sản phẩm',
      sub: nap.slice(0, 4).map(x => x.product.name + ' (' + x.since + ' ngày)').join(' · ') + (nap.length > 4 ? ' · và ' + (nap.length - 4) + ' sản phẩm nữa' : '')};
    const i = out.prod.findIndex(x => x.due > t.due);
    out.prod.splice(i < 0 ? out.prod.length : i, 0, t);
  }
  return out;
}
const todayCount = () => { const g = todayTasks(0); return TG_FEED_IDS.reduce((s, f) => s + g[f].length, 0); };

/* ---- danh bạ sản phẩm cho bot Telegram ----
   Bot cần khớp chữ bạn nhắn ("sunya") với một sản phẩm. Máy chủ không đọc
   được bảng items nên app đẩy sẵn danh bạ này lên, giống cách đẩy danh sách
   nhắc: PHP chỉ so chuỗi, không phải hiểu dữ liệu là gì. */
function productDirectory(){
  return products().filter(p => !p.archived).map(p => ({
    id: p.id,
    name: p.name,
    /* Các cách gõ tắt có thể nhận ra: bỏ dấu, mã SKU, từng từ dài trong tên.
       Gõ đủ tên thì luôn khớp; gõ tắt thì khớp khi không lẫn với sản phẩm khác. */
    keys: Array.from(new Set([
      norm(p.name),
      p.sku ? norm(p.sku) : '',
      ...norm(p.name).split(/\s+/).filter(w => w.length >= 4)
    ].filter(Boolean)))
  }));
}

/* ============================================================
   KOL/KOC
   ============================================================ */
function followers(k){
  return (k.channels || []).reduce((s,c) => s + (c.followers || 0), 0);
}
/* Bậc lấy theo kênh LỚN NHẤT, không lấy tổng: một người 300k TikTok
   khác hẳn một người có 6 kênh mỗi kênh 50k. */
function tierOf(k){
  const top = Math.max(0, ...(k.channels || []).map(c => c.followers || 0));
  return TIERS.find(t => top >= t.min) || TIERS[TIERS.length-1];
}
const mainChannel = k =>
  (k.channels || []).slice().sort((a,b) => (b.followers||0) - (a.followers||0))[0] || null;

const bookingsOf = kolId => bookings().filter(b => b.kolId === kolId);
const clipsOf    = kolId => clips().filter(c => c.kolId === kolId);
const clipsOfBooking = bId => clips().filter(c => c.bookingId === bId);

/* ---- clip: số liệu mới nhất và mức tăng ---- */
function lastSnap(c){
  const s = c.snaps || [];
  return s.length ? s[s.length-1] : null;
}
const clipViews = c => (lastSnap(c) || {}).views || 0;
function clipEngage(c){
  const s = lastSnap(c);
  if (!s || !s.views) return null;
  return ((s.likes||0) + (s.comments||0) + (s.shares||0) + (s.saves||0)) / s.views * 100;
}
/* view tăng bao nhiêu kể từ lần ghi trước — cho thấy clip còn đang chạy hay đã nguội */
function clipDelta(c){
  const s = c.snaps || [];
  if (s.length < 2) return null;
  return (s[s.length-1].views || 0) - (s[s.length-2].views || 0);
}
const clipCost = c => {
  const b = bookingOf(c.bookingId);
  if (!b) return 0;
  const n = clipsOfBooking(b.id).length || 1;
  return bookingCost(b) / n;      // một deal có thể ra nhiều clip → chia đều
};

const bookingCost = b => (b.cost.fee||0) + (b.cost.product||0) + (b.cost.ship||0);

/* ============================================================
   BÀI ĐĂNG NỘI BỘ — đếm và soi khoản còn treo
   ============================================================ */
const posts       = () => alive(db.posts);
const postOf      = id => posts().find(p => p.id === id) || null;
const postsOfFlow = f  => posts().filter(p => p.flow === f);
const postsIn     = (from, to) => posts().filter(p => p.date >= from && p.date <= to);
const postsOfProduct = pid => posts().filter(p => (p.productIds || []).includes(pid))
                                     .sort((a,b) => b.date.localeCompare(a.date));
const postProducts = p => (p.productIds || []).map(productOf).filter(Boolean);
/* Kênh đã từng dùng của một luồng, kênh hay dùng nhất lên đầu — để ô chọn
   kênh gợi ý đúng thứ người đó vẫn bấm, và gõ "@waxshop.men" lần thứ hai
   không thành một kênh khác. */
function postChannels(flow){
  const dem = {}, ten = {};
  posts().filter(p => !flow || p.flow === flow).forEach(p => (p.channels || []).forEach(c => {
    const k = norm(c); dem[k] = (dem[k] || 0) + 1; if (!ten[k]) ten[k] = c;
  }));
  return Object.keys(dem).sort((a,b) => dem[b] - dem[a] || a.localeCompare(b, 'vi')).map(k => ten[k]);
}
/* Reup xong = đã có link. Không dùng ô ngày làm mốc: ngày có thể quên điền,
   còn link thì không — không có link nghĩa là chưa làm. */
const postReupped = p => !!p.reupUrl;

/* Tên những người đã từng ghi bài, để gợi ý trong biểu mẫu. Gõ tay mỗi lần
   một kiểu ("Linh", "linh", "Bạn Linh") là ba người khác nhau lúc đếm. */
function postPeople(){
  const seen = {};
  posts().forEach(p => { const t = String(p.poster||'').trim(); if (t) seen[norm(t)] = t; });
  return Object.values(seen).sort((a,b) => a.localeCompare(b, 'vi'));
}

/* Bài đã đăng gốc nhưng quá hạn mà chưa reup. Đây là danh sách việc thật,
   không phải thống kê — nên sắp bài cũ nhất lên trước. */
function postsDueReup(){
  const n = Math.max(0, +db.settings.alerts.reupDays || 0);
  return posts().filter(p => p.url && !p.reupUrl && dayDiff(addDays(p.date, n)) <= 0)
                .sort((a,b) => a.date.localeCompare(b.date));
}

/* Số ngày từ lúc đăng gốc tới lúc reup — cho biết bước reup đang chậm bao lâu */
function postReupLag(p){
  if (!p.reupUrl || !p.reupAt || !p.date) return null;
  return Math.max(0, Math.round(
    (new Date(p.reupAt + 'T00:00:00') - new Date(p.date + 'T00:00:00')) / 86400000));
}

/* Tổng kết một tháng theo từng luồng: đủ chỉ tiêu chưa, còn treo mấy bài,
   và ai đăng bao nhiêu. */
function postMonth(ym){
  const from = monthStart(ym), to = monthEnd(ym);
  /* Ngày còn lại kể cả hôm nay. Tháng đã qua thì bằng 0 — lúc đó "còn thiếu"
     là kết luận, không phải lời nhắc. */
  const conNgay = to < today() ? 0 : Math.max(0, dayDiff(to) + 1);
  return myFlows().map(f => {
    const list = postsIn(from, to).filter(p => p.flow === f)
                                 .sort((a,b) => b.date.localeCompare(a.date) ||
                                                (b.updatedAt||'').localeCompare(a.updatedAt||''));
    const reup   = list.filter(postReupped).length;
    const target = Math.max(0, +((db.settings.postTargets || {})[f]) || 0);
    const thieu  = Math.max(0, target - list.length);
    const dem = {};
    list.forEach(p => { const t = String(p.poster||'').trim() || '(chưa ghi tên)'; dem[t] = (dem[t]||0) + 1; });
    /* Theo kênh: một bài lên ba kênh thì mỗi kênh được tính một bài, nên
       cộng cột này lại sẽ LỚN HƠN tổng số bài — đó là đúng, không phải lỗi. */
    const kenh = {};
    list.forEach(p => (p.channels || []).forEach(c => { kenh[c] = (kenh[c]||0) + 1; }));
    const lags = list.map(postReupLag).filter(x => x != null);
    return {
      flow:f, list, n:list.length, reup, chuaReup:list.length - reup,
      target, thieu, daysLeft:conNgay,
      /* Còn phải ra bao nhiêu bài mỗi ngày mới kịp. Số này nói thẳng "kịp hay
         không kịp" theo cách mà "còn thiếu 7 bài" không nói được. */
      pace: (conNgay && thieu) ? thieu / conNgay : 0,
      lagTB: lags.length ? median(lags) : null,
      nguoi: Object.entries(dem).sort((a,b) => b[1] - a[1]),
      kenh:  Object.entries(kenh).sort((a,b) => b[1] - a[1])
    };
  });
}

/* ---- tổng hợp một KOL ---- */
function kolStats(kolId){
  const bs = bookingsOf(kolId);
  const cs = clipsOf(kolId);
  /* Chỉ tính tiền của những deal đã thật sự tiêu — gồm cả deal bị bom
     hàng, vì tiền sản phẩm đó cũng là tiền mất thật. */
  const spent = bs.filter(b => ['shipped','posted','done','ghost'].includes(b.stage));
  const cost  = spent.reduce((s,b) => s + bookingCost(b), 0);
  const views = cs.reduce((s,c) => s + clipViews(c), 0);
  const gmv   = bs.reduce((s,b) => s + (b.codeGmv||0), 0) + cs.reduce((s,c) => s + (c.gmv||0), 0);
  const orders= bs.reduce((s,b) => s + (b.codeOrders||0), 0) + cs.reduce((s,c) => s + (c.orders||0), 0);

  const ers = cs.map(clipEngage).filter(x => x != null);
  const judged = bs.filter(b => b.dates.due && b.dates.posted);
  const onTime = judged.filter(b => b.dates.posted <= b.dates.due);

  return {
    bookings: bs, clips: cs,
    total: bs.length,
    won:   bs.filter(b => ['deal','shipped','posted','done'].includes(b.stage)).length,
    lost:  bs.filter(b => b.stage === 'lost').length,
    ghost: bs.filter(b => b.stage === 'ghost').length,
    cost, views, gmv, orders,
    clipN: cs.length,
    avgViews: cs.length ? views / cs.length : null,
    cpm:  views ? cost / views * 1000 : null,
    cpo:  orders ? cost / orders : null,
    roas: cost ? gmv / cost : null,
    er:   ers.length ? ers.reduce((s,x) => s+x, 0) / ers.length : null,
    onTimePct: judged.length ? onTime.length / judged.length * 100 : null,
    judgedN: judged.length,
    lastWork: bs.map(b => b.dates.posted || b.dates.shipped || b.dates.deal || b.dates.contact)
                .filter(Boolean).sort().pop() || ''
  };
}

/* ---- chấm điểm ----
   Mỗi trục cho điểm 0-100. Trục nào chưa có dữ liệu thì bị bỏ ra và
   trọng số của nó chia lại cho các trục còn lại — nếu không, một KOC
   mới toanh sẽ bị 0 điểm oan chỉ vì chưa có gì để chấm.               */
function scoreAll(){
  const list = kols().map(k => ({k, s: kolStats(k.id)}));
  const pool = {
    cpm:   list.map(x => x.s.cpm),
    views: list.map(x => x.s.avgViews),
    er:    list.map(x => x.s.er),
    roas:  list.map(x => x.s.roas)
  };
  const w = db.settings.weights;

  return list.map(({k, s}) => {
    const parts = {
      cpm:      percentile(s.cpm,      pool.cpm,   -1),   // rẻ hơn thì tốt hơn
      views:    percentile(s.avgViews, pool.views, +1),
      er:       percentile(s.er,       pool.er,    +1),
      roas:     percentile(s.roas,     pool.roas,  +1),
      ontime:   s.onTimePct,
      attitude: rateScore(k)
    };
    /* bom hàng là lỗi nặng nhất: trừ thẳng, không núp sau trung bình */
    const penalty = s.ghost * 12;

    let sum = 0, wsum = 0;
    Object.keys(parts).forEach(key => {
      if (parts[key] == null) return;
      sum  += parts[key] * (w[key] || 0);
      wsum += (w[key] || 0);
    });
    const score = wsum ? clamp(Math.round(sum/wsum - penalty), 0, 100) : null;
    return {kol:k, stats:s, parts, penalty, score, rank: rankOf(score), weightUsed: wsum};
  });
}
function rateScore(k){
  const v = [k.rate.attitude, k.rate.quality, k.rate.speed].filter(x => x > 0);
  return v.length ? v.reduce((s,x) => s+x, 0) / v.length / 5 * 100 : null;
}
function rankOf(score){
  if (score == null) return null;
  return RANKS.find(r => score >= r.min) || RANKS[RANKS.length-1];
}
/* bản đồ id → kết quả chấm điểm, để các trang khác tra nhanh */
function scoreMap(){
  const m = {};
  scoreAll().forEach(r => { m[r.kol.id] = r; });
  return m;
}

/* ============================================================
   SHOPEE ADS
   Chỉ lưu số gốc; mọi chỉ số phái sinh tính ở đây.
   ============================================================ */
function adMetrics(w){
  const imp = w.impressions || 0, clk = w.clicks || 0;
  const ord = w.orders || 0, cost = w.cost || 0, gmv = w.gmv || 0;
  return {
    impressions: imp, clicks: clk, orders: ord, cost, gmv,
    ctr:  imp  ? clk/imp*100  : null,
    cvr:  clk  ? ord/clk*100  : null,
    roas: cost ? gmv/cost     : null,
    cpc:  clk  ? cost/clk     : null,
    cpm:  imp  ? cost/imp*1000: null,
    cpo:  ord  ? cost/ord     : null,
    aov:  ord  ? gmv/ord      : null
  };
}
/* cộng nhiều kỳ lại rồi mới tính tỉ lệ — cộng trung bình các tỉ lệ là sai */
function adSum(list){
  const t = {impressions:0, clicks:0, orders:0, cost:0, gmv:0};
  list.forEach(w => { t.impressions += w.impressions||0; t.clicks += w.clicks||0;
                      t.orders += w.orders||0; t.cost += w.cost||0; t.gmv += w.gmv||0; });
  return adMetrics(t);
}
/* Kỳ đo: khoảng ngày bất kỳ, xếp theo ngày bắt đầu. Trước đây khoá cứng theo
   tuần, nhưng một thay đổi quảng cáo cần đo đúng 7/14/30 ngày kể từ lúc đổi,
   hiếm khi trùng khít với thứ Hai. */
const periodsOf = productId => adperiods().filter(w => w.productId === productId)
                                          .sort((a,b) => a.from.localeCompare(b.from));
const periodDays = w => Math.max(1, Math.round(
  (new Date(w.to + 'T00:00:00') - new Date(w.from + 'T00:00:00')) / 86400000) + 1);

/* ============================================================
   CHIẾN DỊCH QUẢNG CÁO THEO THÁNG (adcamps)

   Đây là bản lưu ĐẦY ĐỦ file Shopee xuất ra: mỗi bản ghi là một chiến dịch
   trong một tháng, giữ cả những con không nối được vào sản phẩm nào. Cố ý
   để riêng, không cộng vào adperiods — adperiods là số bạn tự ghi cho từng
   đợt thử nghiệm, trộn hai nguồn vào một chỗ thì mọi biểu đồ sẽ cộng trùng
   mà nhìn vẫn rất bình thường.
   ============================================================ */
/* Shop là cấp trên của chiến dịch: một người bán nhiều gian hàng thì số của
   hai shop không được cộng chung, và cùng một mã chiến dịch ở hai shop là hai
   thứ khác nhau. Shop nhận diện bằng Mã Người bán trong file — tên gian hàng
   đổi được, mã thì không. */
const shops    = () => alive(db.shops).sort((a,b) => a.name.localeCompare(b.name, 'vi'));
const shopOf   = id => (id ? alive(db.shops).find(s => s.id === id) : null) || null;
const shopName = id => { const s = shopOf(id); return s ? s.name : 'chưa rõ shop'; };
const shopByCode = code => {
  const k = norm(code);
  return k ? alive(db.shops).find(s => norm(s.code) === k) || null : null;
};

const adcamps      = () => alive(db.adcamps);
const adcampsOfShop = shopId => shopId ? adcamps().filter(c => c.shopId === shopId) : adcamps();
const adcampMonths = shopId => Array.from(new Set(adcampsOfShop(shopId).map(c => c.ym)))
                                    .sort().reverse();
/* Shop nào đã từng có số, xếp theo tổng chi giảm dần — shop chính lên trước. */
function adcampShopIds(){
  const t = {};
  adcamps().forEach(c => t[c.shopId || ''] = (t[c.shopId || ''] || 0) + (c.cost || 0));
  return Object.keys(t).sort((a,b) => t[b] - t[a]);
}
const adcampsIn = (ym, shopId) => adcampsOfShop(shopId).filter(c => c.ym === ym)
                                                      .sort((a,b) => (b.cost||0) - (a.cost||0));
/* Danh tính của một chiến dịch xuyên tháng.

   Có kèm shop vì hai gian hàng có thể đặt trùng tên chiến dịch mà chúng không
   liên quan gì.

   Và có kèm CẢ TÊN, không chỉ mã sản phẩm. Bản đầu chỉ lấy mã, vì tưởng mỗi
   sản phẩm chỉ có một chiến dịch. Sai: một sản phẩm chạy được nhiều chiến
   dịch cùng lúc — thường là một con đang chạy tốt và một con thử nghiệm gần
   như đứng im. Hai con đó cùng mã nên bị coi là một, và lần nạp đầu tiên của
   một gian hàng mới (lúc chưa có gì để đối chiếu) đẩy cả hai vào kho. Kết
   quả: biểu đồ của chiến dịch đó hiện HAI cột cùng một tháng, một cột số
   thật một cột gần như trống — đúng lỗi đã gặp.

   Cái giá phải trả: đổi tên chiến dịch trên Shopee thì app coi như một chiến
   dịch mới, chuỗi tháng bắt đầu lại. Đổi lại thì không bao giờ trộn hai
   chiến dịch khác nhau vào một đường — và cái sau mới là thứ làm sai kết
   luận mà không ai nhìn ra. */
const adcampKey = c => (c.shopId || '') + '|' +
  (c.sku ? 's:' + norm(c.sku) + '|' : '') + 'n:' + norm(c.name);
const adcampRunning = c => !norm(c.status).includes('da dung');

/* Nối vào sản phẩm bằng mã Shopee, tra lại mỗi lần đọc chứ không lưu sẵn.
   Nhờ vậy hôm nay thêm một sản phẩm là chiến dịch cũ của nó tự nối vào. */
function adcampProduct(c){
  const sku = norm(c.sku);
  if (sku){
    const p = products().find(x => norm(x.shopeeSku || x.sku) === sku);
    if (p) return p;
  }
  const nm = norm(c.name);
  return products().find(x => x.shopeeName && norm(x.shopeeName) === nm) || null;
}
function adcampPrev(c){
  const prev = shiftMonth(c.ym, -1), k = adcampKey(c);
  return adcamps().find(x => x.ym === prev && adcampKey(x) === k) || null;
}
/* Mọi tháng của MỘT chiến dịch, xếp theo thời gian tăng dần — dữ liệu để vẽ
   biểu đồ trên trang chi tiết.

   Chốt chặn: mỗi tháng chỉ trả về MỘT bản ghi, bản mới nhất. Dữ liệu lẽ ra
   không bao giờ có hai bản cho cùng một tháng, nhưng nếu có thì biểu đồ phải
   hiện sai một cách lộ liễu chứ không được vẽ ra hai cột cùng tên tháng —
   người xem sẽ tưởng đó là hai tháng khác nhau. */
function adcampSeries(c){
  const k = adcampKey(c);
  const theoThang = {};
  adcamps().filter(x => adcampKey(x) === k).forEach(x => {
    const cu = theoThang[x.ym];
    if (!cu || (x.updatedAt || '') > (cu.updatedAt || '')) theoThang[x.ym] = x;
  });
  return Object.keys(theoThang).sort().map(ym => theoThang[ym]);
}
/* Mọi NGÀY của cùng chiến dịch đó. adcampKey và adDayKey tính giống hệt nhau
   nên một bản ghi ngày và một bản ghi tháng của cùng chiến dịch cho ra cùng
   một khoá — đó chính là thứ nối hai kho lại với nhau. */
function adDaySeries(c){
  const k = adcampKey(c);
  return addays().filter(x => adDayKey(x) === k).sort((a,b) => a.date.localeCompare(b.date));
}
/* Tìm một chiến dịch theo id ở CẢ HAI kho.
   Trang chi tiết trước đây chỉ tìm trong kho tháng, nên bấm vào một dòng ở
   báo cáo ngày là ra "không tìm thấy chiến dịch này" — dòng đó nằm ở kho
   ngày, mang id khác. Cùng một chiến dịch, hai bản ghi, hai id. */
const adcampFind = id => adcamps().find(x => x.id === id) ||
                         addays().find(x => x.id === id) || null;

/* ---- việc đang làm trên từng chiến dịch ---- */
const adfixes    = () => alive(db.adfixes);
const adFixesOf  = key => adfixes().filter(f => f.campKey === key)
                                   .sort((a,b) => (b.date || '').localeCompare(a.date || ''));
/* Việc còn mở của một chiến dịch. Cùng lúc chỉ nên có một — ghi việc mới thì
   việc cũ được khép lại, vì hai thay đổi chồng lên nhau thì tới ngày đo
   không tách được cái nào có tác dụng. */
const adFixOpen  = key => adFixesOf(key).find(f => !f.done) || null;
/* Bảng tra một lượt: báo cáo ngày chạy qua trăm rưỡi dòng, gọi adFixOpen cho
   từng dòng là quét cả kho trăm rưỡi lần. */
function adFixMap(){
  const m = {};
  adfixes().forEach(f => {
    if (f.done) return;
    const cu = m[f.campKey];
    if (!cu || (f.date || '') > (cu.date || '')) m[f.campKey] = f;
  });
  return m;
}
const adFixOpenAll = () => Object.values(adFixMap())
  .sort((a,b) => (a.reviewAt || '9999').localeCompare(b.reviewAt || '9999'));
/* Một việc đã tới hạn chấm chưa. Việc đánh dấu "cố ý để vậy" không có hạn
   nên không bao giờ tới hạn. */
const adFixDued = f => !!f && !f.mute && !!f.reviewAt && f.reviewAt <= today();
const adFixDue  = () => adFixOpenAll().filter(adFixDued);
/* Chiến dịch mang một mã định danh, tìm ở CẢ HAI kho — dùng để mở trang chi
   tiết từ cảnh báo, để lấy số hiện tại lúc chấm kết quả, và để nối một ô
   trong dự án từ khoá vào đúng con đang chạy. */
function campOfKey(key){
  if (!key) return null;
  const m = adcamps().filter(c => adcampKey(c) === key)
                     .sort((a,b) => a.ym.localeCompare(b.ym));
  if (m.length) return m[m.length - 1];
  const d = addays().filter(c => adDayKey(c) === key)
                    .sort((a,b) => a.date.localeCompare(b.date));
  return d.length ? d[d.length - 1] : null;
}
const adFixCamp = f => campOfKey(f && f.campKey);

/* Danh sách chiến dịch cho ô chọn "nối vào chiến dịch nào".
   Gộp theo mã định danh — một chiến dịch chạy ba tháng chỉ hiện MỘT dòng —
   rồi xếp theo tổng chi giảm dần: con đang tiêu nhiều là con đang được đánh,
   và đó gần như luôn là con người ta đi tìm. Tên lấy của tháng mới nhất vì
   tên trên Shopee có thể đã sửa. */
function campKeyOptions(){
  const nhieuShop = adcampShopIds().length > 1;
  const m = {};
  adcamps().forEach(c => {
    const key = adcampKey(c), cu = m[key];
    if (!cu) m[key] = {key, name:c.name, shopId:c.shopId, ym:c.ym, cost:c.cost || 0};
    else {
      cu.cost += c.cost || 0;
      if (c.ym > cu.ym){ cu.ym = c.ym; cu.name = c.name; }
    }
  });
  return Object.values(m).sort((a,b) => b.cost - a.cost)
    .map(x => [x.key, (nhieuShop ? shopName(x.shopId) + ' · ' : '') + x.name]);
}

/* ---- dự án đánh từ khoá ---- */
const keywords  = () => alive(db.keywords);
const keywordOf = id => keywords().find(x => x.id === id) || null;
const kwLive    = () => keywords().filter(k => KW_LIVE.includes(k.stage));
const kwDue     = () => kwLive().filter(k => k.nextAt && dayDiff(k.nextAt) <= 0)
                                .sort((a,b) => a.nextAt.localeCompare(b.nextAt));
const kwSlotOf  = (k, sid) => (k.mine || []).find(m => m.sid === sid) || null;

const kwranks   = () => alive(db.kwranks);
/* Hạng đã ghi của một ô, mới nhất đứng đầu. */
const kwRanksOf = (kwId, sid) => kwranks()
  .filter(r => r.kwId === kwId && (!sid || r.sid === sid))
  .sort((a,b) => (b.date || '').localeCompare(a.date || ''));
const kwRankNow = (kwId, sid) => kwRanksOf(kwId, sid)[0] || null;

/* Số quảng cáo của một ô, lấy THÁNG GẦN NHẤT đã nạp.
   Trả về m = null khi ô đã nối chiến dịch nhưng chiến dịch đó mới chỉ có số
   ngày chứ chưa có tháng nào — lúc ấy không có gì để đặt cạnh đối thủ, vì
   bảng top của Metric tính theo tháng. */
function kwSlotStat(m){
  if (!m || !m.campKey) return null;
  const c = campOfKey(m.campKey);
  if (!c) return null;
  const chuoi = adcampSeries(c);
  if (!chuoi.length) return {camp:c, ym:'', m:null, truoc:null, dangChay:false};
  const nay = chuoi[chuoi.length - 1];
  return {camp:c, ym:nay.ym, m:adMetrics(nay),
          truoc: chuoi.length > 1 ? adMetrics(chuoi[chuoi.length - 2]) : null,
          dangChay: nay.ym === today().slice(0,7)};
}

/* Ngưỡng chen vào top: con BÁN ÍT NHẤT trong bảng top đang bán bao nhiêu đơn
   một tháng. Vượt được nó là đẩy được nó ra.
   Lấy min chứ không lấy trung bình — trung bình của ba con là một mốc không
   con nào đứng ở đó cả, đuổi theo nó là đuổi theo một chỗ không có thật. */
function kwBar(k){
  const o = (k.tops || []).map(t => +t.orders || 0).filter(x => x > 0);
  return o.length ? Math.min(...o) : 0;
}
/* Số đơn một tháng của một ô. Ưu tiên số GÕ TAY.
   Vì sao không lấy thẳng số của quảng cáo: bảng top của Metric đếm TỔNG đơn
   của đối thủ, còn quảng cáo chỉ đếm phần đơn do quảng cáo mang về. Đặt hai
   con số đó cạnh nhau là tự dìm mình — con mình bán 800 đơn/tháng mà quảng
   cáo chỉ nhận 300 sẽ hiện ra như đang thua xa trong khi thật ra không.
   Không gõ thì đành lấy số quảng cáo, và mọi chỗ vẽ đều phải nói rõ. */
function kwSlotOrders(m){
  const tay = parseCount(m && m.orders);
  if (tay) return {orders: tay, tay: true};
  const st = kwSlotStat(m);
  return st && st.m ? {orders: st.m.orders || 0, tay: false} : null;
}
/* Con mạnh nhất trong ba ô của mình, tính theo số đơn một tháng. */
function kwBest(k){
  let best = null;
  (k.mine || []).forEach(m => {
    const o = kwSlotOrders(m);
    if (!o) return;
    if (!best || o.orders > best.o.orders) best = {slot:m, o, st:kwSlotStat(m)};
  });
  return best;
}
/* Còn thiếu bao nhiêu đơn, và tốn khoảng bao nhiêu tiền quảng cáo nếu bù
   HOÀN TOÀN bằng quảng cáo với giá mỗi đơn đang có.
   Con số tiền là mức TRẦN chứ không phải dự toán: KOC, giá, khuyến mãi,
   đánh giá cũng đẩy đơn lên mà không tốn thêm đồng quảng cáo nào. Nói rõ
   chỗ này vì một con số tiền để trần trụi sẽ bị đọc thành "phải chi ngần
   này", rồi từ khoá nào cũng thành quá đắt để đánh. */
function kwGap(k){
  const bar = kwBar(k), best = kwBest(k);
  if (!bar || !best) return null;
  const ours = best.o.orders;
  const thieu = Math.max(0, bar - ours);
  const cpo = best.st && best.st.m ? (best.st.m.cpo || 0) : 0;
  return {bar, ours, tay: best.o.tay, thieu, cpo, tien: cpo ? thieu * cpo : 0,
          trong: ours >= bar, best};
}
/* Khe hở — từ khoá to mà ngưỡng vào top thấp thì đáng đánh trước.
   Cố ý KHÔNG xếp theo lượt tìm: từ khoá 100K mà top ba đang bán mấy nghìn
   đơn một tháng thì to thật, nhưng chen vào không nổi. Vào được rồi thì
   trả null — nó không còn là cơ hội để so với những con chưa đánh. */
function kwScore(k){
  const bar = kwBar(k);
  if (!k.volume || !bar) return null;
  const g = kwGap(k);
  if (g && g.trong) return null;
  return Math.round(k.volume / Math.max(1, g ? g.thieu : bar));
}

/* ---- tính chi phí: từ giá niêm yết ra ngưỡng ROAS ---- */
const costs   = () => alive(db.costs);
const costOf  = pid => costs().find(c => c.productId === pid) || null;
const shopFees = sh => Object.assign({}, DEFAULT_FEES, (sh && sh.fees) || {});
/* Tỉ lệ viết gọn: 17% chứ không phải 17,0% — nhưng 5,5% thì giữ nguyên. */
const ratePct = v => pctText(v, (+v % 1) ? 1 : 0);

/* Bảng tính của MỘT sản phẩm.

   Trả về từng dòng phí rời chứ không chỉ trả về con số cuối, để trang chi
   tiết bày ra đúng thứ tự Shopee ghi trên đơn — nhìn hai bên cạnh nhau là
   đối chiếu được ngay, không phải tin vào một con số từ trên trời rơi xuống. */
/* Lõi tính, THUẦN SỐ — không đọc db.
   Tách ra để ô xem trước trong biểu mẫu dùng lại được với những con số người
   ta vừa gõ mà chưa bấm lưu: đổi giá vốn một cái là thấy ROAS min nhảy theo,
   đó mới là cách người ta dò giá. */
function costFrom(o){
  const gia = Math.max(0, Math.round(o.gia || 0));
  if (!gia) return null;
  const F = o.F || DEFAULT_FEES;

  const vPct = Math.max(0, +o.vPct || 0);
  const vou  = Math.round(gia * vPct / 100);
  const gbt  = gia - vou;                       // giá bán thực — mốc của mọi phí %

  const feePct = +o.feePct > 0 ? +o.feePct : F.feePct;
  const pack   = +o.pack   > 0 ? +o.pack   : F.packCost;
  /* Ba khoản vốn đứng riêng để bảng bóc phí nói được từng thứ ăn mất bao
     nhiêu: hàng chính, hàng kèm trong combo, và quà tặng. */
  const von    = Math.max(0, Math.round(o.von || 0));
  const vonThem = Math.max(0, Math.round(o.vonThem || 0));
  const gift    = Math.max(0, Math.round(o.gift || 0));

  const lines = [
    {k:'fee',   l:'Phí cố định ngành hàng', sub: ratePct(feePct),      v: gbt * feePct / 100},
    {k:'pi',    l:'Phí dịch vụ PiShip',     sub: 'cố định mỗi đơn',    v: F.piship},
    {k:'infra', l:'Phí hạ tầng',            sub: 'cố định mỗi đơn',    v: F.infra},
    {k:'xtra',  l:'Gói voucher extra',      sub: ratePct(F.xtraPct) + ', tối đa ' + moneyShort(F.xtraCap),
                                            v: Math.min(gbt * F.xtraPct / 100, F.xtraCap)},
    {k:'pay',   l:'Phí xử lý giao dịch',    sub: ratePct(F.payPct),    v: gbt * F.payPct / 100},
    {k:'tax',   l:'Thuế',                   sub: ratePct(F.taxPct) + ' — GTGT và TNCN', v: gbt * F.taxPct / 100}
  ].map(x => Object.assign(x, {v: Math.round(x.v)}));

  const tongPhi  = lines.reduce((t, x) => t + x.v, 0);
  const thucNhan = gbt - tongPhi;               // đúng dòng "Doanh Thu Đơn Hàng" của Shopee
  const tongVon  = von + vonThem + gift;
  const lai      = thucNhan - tongVon - pack;   // lãi mỗi đơn khi chưa tốn đồng quảng cáo nào

  /* ACOS max: phần trăm giá bán thực được phép đổ vào quảng cáo mà vẫn hoà
     vốn. ROAS min là nghịch đảo của nó — cùng một con số nhìn từ hai phía.
     Lỗ sẵn thì không có ngưỡng nào cả: chạy bao nhiêu cũng lỗ, nên trả null
     chứ không trả một số to cho có. */
  const acos = lai > 0 && gbt ? lai / gbt * 100 : null;
  const roas = lai > 0 ? gbt / lai : null;
  return {F, gia, vPct, vou, gbt, feePct, von, vonThem, gift, tongVon, pack,
          lines, tongPhi, thucNhan, lai, acos, roas, lo: lai <= 0,
          thieuVon: !von};
}
/* Giá phải treo trên Shopee để khách dùng voucher shop xong trả ĐÚNG giá hãng.

   giá treo × (1 − voucher%) = giá hãng  →  giá treo = giá hãng ÷ (1 − voucher%)

   Làm tròn LÊN tới nghìn: giá kiểu 216.304₫ trông như gõ nhầm, và làm tròn
   xuống là khách trả thấp hơn giá hãng vài trăm đồng — đúng cái lỗi phá giá
   mà tính năng này sinh ra để tránh. Vòng while bắt nốt trường hợp voucher
   làm tròn lên một đồng mà kéo giá sau voucher xuống dưới giá hãng. */
function giaShopee(giaHang, vPct){
  const g = Math.max(0, Math.round(+giaHang || 0));
  const v = Math.max(0, Math.min(90, +vPct || 0));
  if (!g) return 0;
  if (!v) return g;
  let p = Math.ceil(g / (1 - v / 100) / 1000) * 1000;
  while (p - Math.round(p * v / 100) < g) p += 1000;
  return p;
}

/* Bảng tính của một sản phẩm đã lưu, hoặc của MỘT COMBO dựng từ nó.

   Combo dùng lại y nguyên bảng phí và phí đóng gói của sản phẩm chính — cùng
   ngành hàng, cùng cái hộp. Chỉ ba thứ là của riêng nó: giá bán, voucher, và
   phần hàng kèm thêm. Giá vốn phần chính KHÔNG chép lại, nó đọc thẳng từ sản
   phẩm mẹ, nên sửa giá nhập một lần là mọi combo tính lại theo. */
function costCalc(p, sel){
  if (!p) return null;
  const c  = costOf(p.id);
  const sh = shopOf(c ? c.shopId : '');
  const szs = c ? (c.sizes || []) : [];

  const cb = sel && sel.cid && c ? (c.combos || []).find(x => x.cid === sel.cid) : null;
  if (sel && sel.cid && !cb) return null;
  /* Size lấy từ đâu: combo mang sẵn size nó ghép từ, còn lại là size bạn
     đang chọn xem. Giá vốn phần chính KHÔNG BAO GIỜ được chép sang combo —
     đọc thẳng từ size ở đây, để ba tháng nữa đổi giá nhập một chỗ là mọi
     combo của size đó đổi theo, không phải đi sửa từng cái. */
  const wid = cb ? cb.sid : (sel && sel.sid ? sel.sid : '');
  const sz  = wid ? szs.find(x => x.sid === wid) || null : null;
  if (sel && sel.sid && !sz) return null;

  /* Giữ giá hãng: giá treo tính lại từ giá hãng và voucher ĐANG đặt, chứ
     không đọc giá đã lưu — đổi voucher ở một chỗ là giá treo phải đổi theo,
     không thì khách trả dưới giá hãng mà bảng vẫn hiện số cũ. Combo không
     theo luật này: combo là gói mình tự ghép, hãng không niêm yết giá nó. */
  const hang = !cb && c && c.giuGia ? (sz ? sz.giaHang : c.giaHang) : 0;
  const x = costFrom({
    gia:     cb ? cb.price : hang ? giaShopee(hang, c.voucherPct)
                           : sz ? sz.price : parseMoney(p.price),
    F:       shopFees(sh),
    vPct:    cb ? cb.voucherPct : (c ? c.voucherPct : 0),
    feePct:  c ? c.feePct   : 0,
    pack:    c ? c.packCost : 0,
    von:     sz ? sz.cost : (c ? c.cost : 0),
    vonThem: cb ? cb.addCost : 0,
    gift:    cb ? cb.gift : (c ? c.gift : 0)
  });
  return x ? Object.assign(x, {p, c, sh, cb, sz,
    /* giuGia mà chưa điền giá hãng thì vẫn đánh dấu, để bảng nhắc điền */
    giuGia: !cb && !!(c && c.giuGia), giaHang: hang}) : null;
}
const combosOf = p => { const c = costOf(p.id); return c ? (c.combos || []) : []; };
const sizesOf  = p => { const c = costOf(p.id); return c ? (c.sizes  || []) : []; };
/* Combo treo dưới size nào. sid rỗng = treo thẳng dưới sản phẩm gốc. */
const combosUnder = (p, sid) => combosOf(p).filter(cb => (cb.sid || '') === (sid || ''));

/* Mọi thứ BÁN ĐƯỢC của một sản phẩm, xếp đúng thứ tự hiện trên màn hình:
   sản phẩm gốc (nếu chưa có size) hoặc từng size, và combo nằm ngay dưới cái
   nó ghép từ. Gom vào một chỗ vì ba nơi cần đúng danh sách này — bảng danh
   sách, dải ROAS min của thẻ thương hiệu, và cảnh báo dưới ngưỡng — mà ba nơi
   tự đi lấy thì sớm muộn cũng lệch nhau. */
function costUnits(p){
  const szs = sizesOf(p), out = [];
  const them = (sel, cap, nhan) => {
    const x = costCalc(p, sel);
    if (x) out.push({x, cap, nhan, sel});
  };
  if (szs.length) szs.forEach(sz => {
    them({sid: sz.sid}, 1, sz.name || 'Size chưa đặt tên');
    combosUnder(p, sz.sid).forEach(cb => them({cid: cb.cid}, 2, cb.name || 'Combo chưa đặt tên'));
  });
  else them(null, 0, p.name);
  /* Combo treo thẳng dưới sản phẩm gốc. Con không có size thì đây là chỗ mọi
     combo của nó nằm. Con CÓ size thì đây là combo mồ côi — chưa gắn size,
     hoặc size của nó vừa bị xoá — vẫn phải bày ra, nếu không nó biến mất khỏi
     mọi bảng trong khi vẫn nằm trong dữ liệu. */
  combosUnder(p, '').forEach(cb => them({cid: cb.cid}, 1, cb.name || 'Combo chưa đặt tên'));
  return out;
}

/* Chiến dịch của một sản phẩm — chiều ngược của adcampProduct(), khớp theo
   đúng hai khoá ấy để hai bên không bao giờ nối khác nhau. */
function campsOfProduct(p){
  const sku = norm(p.shopeeSku || p.sku), nm = norm(p.shopeeName);
  if (!sku && !nm) return [];
  return adcamps().filter(c => (sku && norm(c.sku) === sku) || (nm && norm(c.name) === nm));
}
/* ROAS đang chạy thật của sản phẩm, lấy tháng gần nhất có số. Đây là thứ
   đem so với ROAS min — không có nó thì cả bảng tính chỉ là lý thuyết. */
function costRoasNow(p){
  const cs = campsOfProduct(p);
  if (!cs.length) return null;
  const ym = cs.map(c => c.ym).sort().pop();
  const m  = adSum(cs.filter(c => c.ym === ym));
  return m.roas == null ? null : {ym, m, n: cs.filter(c => c.ym === ym).length};
}

/* ============================================================
   SỔ GIÁ VỐN — giá nhập đổi lúc nào, đổi bao nhiêu

   Giá vốn ĐANG DÙNG vẫn nằm đúng một chỗ như cũ: c.cost, hoặc sz.cost nếu con
   đó có size. Sổ chỉ là lịch sử đứng cạnh, không phải bảng giá vốn thứ hai —
   hai bảng cùng giữ "giá hiện tại" thì sớm muộn lệch nhau, và bảng tính ROAS
   min sẽ chạy bằng con số mà sổ nói là đã cũ.

   Một "đơn vị" trong sổ là thứ có giá vốn của riêng nó: sản phẩm không có
   size, hoặc từng size. Combo không có dòng riêng: giá vốn phần chính của nó
   đọc từ sản phẩm/size mẹ, nên đổi giá mẹ là combo đổi theo.
   ============================================================ */
const COST_STALE_DAYS = 90;
const costlogs = () => alive(db.costlogs);
/* Lịch sử của một đơn vị, CŨ → MỚI. Cùng ngày thì dòng ghi sau đứng sau. */
function costLogsOf(pid, sid){
  const k = sid || '';
  return costlogs().filter(l => l.productId === pid && (l.sid || '') === k)
    .sort((a,b) => a.date.localeCompare(b.date) || (a.updatedAt || '').localeCompare(b.updatedAt || ''));
}
/* Giá vốn đang dùng của một đơn vị — đọc đúng chỗ bảng tính đọc. */
function costUnitNow(pid, sid){
  const c = costOf(pid);
  if (!c) return 0;
  if (!sid) return c.cost || 0;
  const sz = (c.sizes || []).find(x => x.sid === sid);
  return sz ? (sz.cost || 0) : 0;
}
/* Ghi giá đang dùng vào bản ghi giá vốn. Chỉ gọi khi dòng sổ vừa ghi là dòng
   MỚI NHẤT — ghi bù một mốc cũ không được kéo giá hiện tại lùi về quá khứ. */
function costUnitSet(pid, sid, cost){
  const c = costOf(pid);
  const rec = c ? db.costs.find(x => x.id === c.id) : null;
  if (!rec) return false;
  if (sid){
    const sz = (rec.sizes || []).find(x => x.sid === sid);
    if (!sz) return false;
    if (sz.cost === cost) return false;
    sz.cost = cost;
  } else {
    if (rec.cost === cost) return false;
    rec.cost = cost;
  }
  stamp(rec);
  return true;
}
/* Thêm một dòng vào sổ. Cùng đơn vị, cùng ngày, đã có dòng thì SỬA dòng đó
   thay vì thêm: gõ 90k, lưu, thấy sai, gõ lại 95k trong cùng buổi là một lần
   đổi giá, không phải hai. */
function costLogAdd(pid, sid, cost, date, note){
  cost = parseMoney(cost);
  if (!pid || !cost) return null;
  date = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : today();
  const cung = costLogsOf(pid, sid).filter(l => l.date === date).pop();
  const rec = cung ? db.costlogs.find(x => x.id === cung.id) : {productId: pid, sid: sid || '', note: ''};
  rec.cost = cost; rec.date = date;
  if (note != null && (note || !cung)) rec.note = String(note);
  stamp(rec);
  if (!cung) db.costlogs.push(rec);
  return rec;
}
/* Biểu mẫu giá vốn / size vừa lưu: nếu con số đổi thì tự ghi sổ, ngày hôm
   nay. Người ta sửa giá ở đâu thì sổ vẫn biết, không phải nhớ vào tab Sổ. */
function costLogAuto(pid, sid, cu, moi, note){
  cu = parseMoney(cu); moi = parseMoney(moi);
  if (!moi || cu === moi) return null;
  return costLogAdd(pid, sid, moi, today(), note);
}

/* ================= 🏷 BẢNG GIÁ SỈ =================
   Một chỗ tra nhanh ba mức giá của mọi mã (mọi gian hàng): giá vốn, sỉ cấp 1
   (giá đưa nhân viên bán sỉ), sỉ thường. Giá vốn vẫn là MỘT con số dùng chung
   với bảng tính Shopee và Sổ giá vốn — sửa ở đây là ghi sổ như sửa ở kia.
   Hãng đổi giá thì giá vốn đổi trước; mã nào vốn đã đổi SAU lần chỉnh giá sỉ
   cuối thì bị đánh dấu "chưa chỉnh giá sỉ", kèm gợi ý giữ nguyên % lãi. */
const SI_LV = [['si1', 'Sỉ cấp 1 / NV'], ['si2', 'Sỉ thường']];
const siLai = (gia, von) => gia && von ? (gia - von) / von * 100 : null;
/* Giữ % lãi cũ khi vốn đổi: giá mới = giá cũ × vốn mới / vốn cũ, tròn nghìn */
const siGoiY = (gia, vonCu, vonMoi) => gia && vonCu && vonMoi ? Math.round(gia * vonMoi / vonCu / 1000) * 1000 : 0;
const giasis  = () => alive(db.giasi);
const giasiOf = pid => giasis().find(g => g.productId === pid) || null;
/* Đơn vị cho trang của chủ (cần bộ costs): giá vốn + giá sỉ (bộ giasi) */
function siUnits(){
  const out = [];
  costAllRows().forEach(r => {
    const c = r.c;
    /* Tin đăng Shopee phụ (vd "PJ - Butterfly") trỏ về sản phẩm gốc qua p.goc:
       cùng một món hàng nên giá sỉ chỉ điền ở sản phẩm gốc, không hiện 2–3 dòng. */
    if (!c || r.p.goc) return;
    const gs = giasiOf(r.p.id);
    const them = (sid, nhan, o, le) => {
      const ls = costLogsOf(r.p.id, sid), lc = ls[ls.length - 1] || null;
      const row = gs ? gs.rows.find(x => x.sid === sid) : null;
      const sl = gs ? gs.log.filter(l => l.sid === sid) : [], lsi = sl[sl.length - 1] || null;
      const si1 = row ? row.si1 : 0, si2 = row ? row.si2 : 0, ban = row ? row.ban || 0 : 0;
      const vonAt = lc && lc.cost === (o.cost || 0) ? lc.date : '';
      const siAt = lsi ? lsi.date : '';
      out.push({p: r.p, c, sid, nhan, von: o.cost || 0, si1, si2, le, ban,
                vonAt, siAt, siLogs: sl, brand: r.p.brand || '',
                /* vốn đổi sau lần chỉnh giá sỉ cuối → giá sỉ có thể đã lỗi thời */
                lech: !!((si1 || si2) && vonAt && siAt && vonAt > siAt),
                duoiVon: !!(o.cost && ((si1 && si1 <= o.cost) || (si2 && si2 <= o.cost)))});
    };
    if ((c.sizes || []).length) c.sizes.forEach(sz => them(sz.sid, sz.name || 'Size chưa đặt tên', sz, sz.giaHang || sz.price || 0));
    else them('', '', c, c.giaHang || r.p.price || 0);
  });
  return out.sort(siXep);
}
/* ROAS hoà vốn của một mã giá sỉ khi bán lẻ ở TỪNG gian hàng — để lúc điền giá
   sỉ thấy luôn bán lẻ Shopee (sau phí + quảng cáo) lời hơn hay bán sỉ lời hơn.
   Giá treo: giữ giá hãng thì tính lại theo voucher của gian hàng đó, không thì
   giá đã lưu (size hoặc sản phẩm). Gian hàng của bảng giá vốn dùng % phí ngành,
   phí đóng gói, voucher riêng của sản phẩm; gian hàng khác dùng bảng phí của nó.
   `thuc` = ROAS chung mọi chiến dịch tháng gần nhất của gian hàng đó. */
const shopTenNgan = sh => String(sh ? sh.name : '').replace(/^waxshop\s*-\s*/i, '') || 'shop';
function siRoasShops(u, von, ban){
  const c = u.c, sz = u.sid ? (c.sizes || []).find(x => x.sid === u.sid) : null;
  von = von === undefined ? u.von : von;
  ban = parseMoney(ban === undefined ? u.ban : ban);
  /* Có GIÁ BÁN (khách trả sau voucher shop) → tính đủ mọi gian hàng: giá treo
     ở mỗi shop = giá bán ÷ (1 − voucher của shop đó), KHÔNG làm tròn — để giá bán
     thực sau voucher đúng bằng con số đã gõ (100k, voucher 10% → treo 111.111).
     Chưa có thì chỉ những gian hàng con này thật sự bán: gian hàng ghi trong giá
     vốn, các gian hàng Waxshop (bán đa thương hiệu), và gian hàng mang tên chính
     thương hiệu đó (vd "Cinplus Store" cho Cinplus). Shop của hãng khác thì bỏ. */
  const hieu = norm(u.brand || '').split(' ')[0];
  const loc = sh => (c.shopId || '') === sh.id || /waxshop/i.test(sh.name) || (hieu.length > 2 && norm(sh.name).includes(hieu));
  const ds = ban ? [] : shops().filter(loc);
  return (ds.length ? ds : shops()).map(sh => {
    const minh = (c.shopId || '') === sh.id, F = shopFees(sh);
    const vPct = minh ? (c.voucherPct || 0) : (+F.voucherPct || 0);
    const hang = c.giuGia ? (sz ? sz.giaHang : c.giaHang) : 0;
    const gia = ban ? Math.round(ban / (1 - Math.min(vPct, 90) / 100))
              : hang ? giaShopee(hang, vPct) : (sz ? sz.price : parseMoney(u.p.price)) || u.le || 0;
    const x = von > 0 ? costFrom({gia, F, vPct, feePct: minh ? c.feePct : 0, pack: minh ? c.packCost : 0, von, gift: c.gift || 0}) : null;
    const t = bRoasShop(sh.id);
    const sau = x && t ? bSauQc(x, t.m.roas) : null;
    return {sh, ten: shopTenNgan(sh), gia, vPct, theoBan: !!ban, x, roas: x && !x.lo ? x.roas : null, lo: !!(x && x.lo),
            thuc: t ? t.m.roas : null, ym: t ? t.ym : '', sau};
  });
}
const siXep = (a, b) => (a.brand ? 0 : 1) - (b.brand ? 0 : 1) || norm(a.brand).localeCompare(norm(b.brand), 'vi') ||
                        norm(a.p.name).localeCompare(norm(b.p.name), 'vi');
/* Đơn vị cho nhân viên: chỉ từ bộ giasi + products — không đụng tới giá vốn */
function giasiUnits(){
  const out = [];
  giasis().forEach(g => {
    const p = productOf(g.productId);
    if (!p || p.archived || p.goc) return;
    g.rows.forEach(r => {
      if (!r.si1 && !r.si2) return;
      const ls = g.log.filter(l => l.sid === r.sid), l = ls[ls.length - 1] || null;
      /* lần đổi gần nhất: dòng lịch sử cuối khác giá với dòng trước nó */
      let truoc = null;
      if (l) for (let i = ls.length - 2; i >= 0; i--) if (ls[i].si1 !== l.si1 || ls[i].si2 !== l.si2){ truoc = ls[i]; break; }
      out.push({p, sid: r.sid, nhan: r.nhan, si1: r.si1, si2: r.si2, le: r.le || (r.sid ? 0 : p.price || 0),
                brand: p.brand || '', at: l ? l.date : '', truoc});
    });
  });
  return out.sort(siXep);
}
/* Ghi giá sỉ cho một mã + một dòng lịch sử. Cùng mã cùng ngày thì sửa dòng đó. */
function siSet(pid, sid, si1, si2, date, note, nhan, le){
  if (!pid) return false;
  sid = sid || '';
  si1 = parseMoney(si1); si2 = parseMoney(si2);
  let rec = db.giasi.find(x => x.id === 'gs' + pid);
  const moi = !rec;
  if (moi) rec = {id: 'gs' + pid, productId: pid, rows: [], log: []};
  date = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : today();
  let row = rec.rows.find(x => x.sid === sid);
  /* Ghi bù một mốc CŨ hơn mốc mới nhất chỉ thêm vào lịch sử — không kéo giá
     đang dùng lùi về quá khứ (giống Sổ giá vốn). */
  const moiNhat = rec.log.filter(l => l.sid === sid && l.date > date).length === 0;
  if (moiNhat && !rec.deleted && row && row.si1 === si1 && row.si2 === si2) return false;
  if (!si1 && !si2 && !row) return false;
  if (!row){ row = {sid, nhan: '', si1: 0, si2: 0, le: 0}; rec.rows.push(row); }
  if (moiNhat) Object.assign(row, {si1, si2});
  if (nhan != null) row.nhan = String(nhan);
  if (le != null) row.le = parseMoney(le);
  const cung = rec.log.find(l => l.sid === sid && l.date === date);
  const by = typeof whoAmI === 'function' ? whoAmI() : '';
  if (cung) Object.assign(cung, {si1, si2, note: note ? String(note) : cung.note, by});
  else rec.log.push({sid, date, si1, si2, note: String(note || ''), by});
  rec.log.sort((a, b) => a.date.localeCompare(b.date));
  rec.deleted = false;
  stamp(rec);
  if (moi) db.giasi.push(rec);
  return true;
}
/* Giá bán lẻ mục tiêu (khách trả sau voucher shop) của một mã — chỉ để tính
   ROAS theo từng gian hàng ở bảng giá sỉ. Không phải giá sỉ nên không ghi lịch sử. */
function siBanSet(pid, sid, ban, nhan, le){
  if (!pid) return false;
  sid = sid || ''; ban = parseMoney(ban);
  let rec = db.giasi.find(x => x.id === 'gs' + pid);
  let row = rec ? rec.rows.find(x => x.sid === sid) : null;
  if ((row ? row.ban || 0 : 0) === ban && !(rec && rec.deleted)) return false;
  if (!ban && !row) return false;
  const moi = !rec;
  if (moi) rec = {id: 'gs' + pid, productId: pid, rows: [], log: []};
  if (!row){ row = {sid, nhan: String(nhan || ''), si1: 0, si2: 0, le: parseMoney(le)}; rec.rows.push(row); }
  row.ban = ban;
  rec.deleted = false;
  stamp(rec);
  if (moi) db.giasi.push(rec);
  return true;
}
/* Chạy khi người có quyền Tính chi phí mở trang Giá sỉ — ĐÓNG DẤU nên tới
   được máy chủ (ensure() thì không):
   1. chuyển giá sỉ cũ (17/11 còn để trong bộ costs) sang bộ giasi rồi xoá ở costs;
   2. cập nhật tên size + giá lẻ chụp trong giasi cho nhân viên thấy đúng;
   3. bỏ dòng của size đã xoá. Chỉ ghi khi thật sự có gì khác. */
function giasiDongBo(){
  if (!may('cost')) return 0;
  let n = 0;
  costAllRows().forEach(r => {
    const c = r.c;
    if (!c) return;
    const rec = db.costs.find(x => x.id === c.id);
    const szs = c.sizes || [];
    /* 1. dữ liệu cũ trong costs */
    const cuCo = c.si1 || c.si2 || (c.siLog || []).length || szs.some(z => z.si1 || z.si2);
    if (cuCo && rec){
      if (!db.giasi.some(x => x.id === 'gs' + r.p.id)){
        const units = szs.length ? szs.map(z => ({sid: z.sid, nhan: z.name || '', si1: z.si1, si2: z.si2, le: z.giaHang || z.price || 0}))
                                 : [{sid: '', nhan: '', si1: c.si1, si2: c.si2, le: c.giaHang || r.p.price || 0}];
        const g = {id: 'gs' + r.p.id, productId: r.p.id, rows: units.filter(u => u.si1 || u.si2),
                   log: (c.siLog || []).map(l => Object.assign({}, l))};
        if (g.rows.length || g.log.length){ stamp(g); db.giasi.push(g); }
      }
      delete rec.si1; delete rec.si2; delete rec.siLog;
      (rec.sizes || []).forEach(z => { delete z.si1; delete z.si2; });
      stamp(rec); n++;
    }
    /* 2 + 3. ảnh chụp tên size / giá lẻ */
    const g = db.giasi.find(x => x.id === 'gs' + r.p.id && !x.deleted);
    if (!g) return;
    const can = szs.length ? szs.map(z => ({sid: z.sid, nhan: z.name || 'Size chưa đặt tên', le: z.giaHang || z.price || 0}))
                           : [{sid: '', nhan: '', le: c.giaHang || r.p.price || 0}];
    let doi = false;
    const giu = g.rows.filter(x => can.some(k => k.sid === x.sid));
    if (giu.length !== g.rows.length){ g.rows = giu; doi = true; }
    g.rows.forEach(x => { const k = can.find(y => y.sid === x.sid); if (k && (x.nhan !== k.nhan || x.le !== k.le)){ x.nhan = k.nhan; x.le = k.le; doi = true; } });
    if (doi){ touch(g); n++; }
  });
  if (n) save();
  return n;
}
/* Chữ để dán Zalo cho nhân viên / khách sỉ — KHÔNG kèm giá vốn. */
function siText(us, lv){
  const ten = (SI_LV.find(x => x[0] === lv) || SI_LV[0])[1];
  const nhom = new Map();
  us.filter(u => u[lv]).forEach(u => { const b = u.brand || 'Khác'; if (!nhom.has(b)) nhom.set(b, []); nhom.get(b).push(u); });
  if (!nhom.size) return '';
  let t = 'BẢNG GIÁ ' + ten.toUpperCase() + ' — ' + fmtDate(today()) + '\n';
  nhom.forEach((ds, b) => {
    t += '\n' + b.toUpperCase() + '\n';
    ds.forEach(u => { t += '• ' + u.p.name + (u.sid ? ' — ' + u.nhan : '') + ': ' + money(u[lv]) + '\n'; });
  });
  return t.trim();
}

/* Toàn bộ đơn vị trong sổ của một gian hàng (shopId rỗng = chưa xếp). */
function costBook(shopId){
  const out = [];
  costRows(shopId).forEach(r => {
    const p = r.p, c = r.c;
    if (!c) return;
    const szs = c.sizes || [];
    const them = (sid, nhan, sz) => {
      const cost = sid ? (sz.cost || 0) : (c.cost || 0);
      const logs = costLogsOf(p.id, sid);
      const last = logs[logs.length - 1] || null;
      /* Lần trước = dòng gần nhất có giá KHÁC dòng cuối. Ghi mốc hai lần cùng
         một giá (ví dụ lô mới nhưng giá không đổi) không phải là một lần đổi. */
      let prev = null;
      if (last) for (let i = logs.length - 2; i >= 0; i--) if (logs[i].cost !== last.cost){ prev = logs[i]; break; }
      /* Giá đang dùng khác dòng cuối của sổ: có người sửa từ một máy chưa có
         sổ, hoặc dữ liệu có từ trước khi có sổ. Nói ra chứ đừng đoán ngày. */
      const lech = !!(last && cost && last.cost !== cost);
      const tuoi = last && !lech ? -dayDiff(last.date) : null;
      out.push({p, c, sid, sz, nhan, cost, logs, last, prev, lech,
                at: last && !lech ? last.date : '', tuoi,
                cu: !!(tuoi != null && tuoi > COST_STALE_DAYS),
                delta: last && prev && !lech ? last.cost - prev.cost : null,
                calc: costCalc(p, sid ? {sid} : null)});
    };
    if (szs.length) szs.forEach(sz => them(sz.sid, sz.name || 'Size chưa đặt tên', sz));
    else them('', '', null);
  });
  return out;
}
/* Mọi lần đổi giá của một gian hàng, MỚI → CŨ, kèm giá ngay trước nó. */
function costJournal(shopId){
  const out = [];
  costBook(shopId).forEach(u => u.logs.forEach((l, i) => {
    const truoc = i ? u.logs[i - 1] : null;
    out.push({u, l, truoc, delta: truoc ? l.cost - truoc.cost : null});
  }));
  return out.sort((a,b) => b.l.date.localeCompare(a.l.date) ||
                           (b.l.updatedAt || '').localeCompare(a.l.updatedAt || ''));
}

/* Sản phẩm của một gian hàng, kèm bảng tính. shopId rỗng = nhóm "chưa xếp",
   gồm cả sản phẩm chưa có dòng giá vốn nào — nếu không, thêm một sản phẩm
   xong sẽ không thấy nó ở đâu cả và người dùng tưởng bấm lưu bị trôi. */
function costAllRows(){
  return products().filter(p => !p.archived).map(p => {
    const c = costOf(p.id);
    /* units = mọi thứ bán được của con này (size, combo). Tính sẵn ở đây vì
       cả bảng, thẻ thương hiệu lẫn cảnh báo đều cần, mà costCalc quét lại
       toàn bộ danh sách giá vốn mỗi lần gọi. */
    return {p, c, calc: costCalc(p), units: costUnits(p), shopId: c ? c.shopId : ''};
  });
}
function costRows(shopId){
  return costAllRows().filter(r => r.shopId === shopId)
    .sort((a,b) => norm(a.p.name).localeCompare(norm(b.p.name), 'vi'));
}

/* ---- ô tìm của tab Tính chi phí ----

   Tìm cả trong tên size và tên combo, không chỉ tên sản phẩm. Gõ "320ml" mà
   không ra gì trong khi đúng cái size ấy đang nằm trong bảng là kiểu hụt
   khiến người ta thôi dùng ô tìm hẳn.

   Và tìm trên TOÀN BỘ gian hàng chứ không riêng gian hàng đang mở. Sản phẩm
   nằm ở tab khác thì vẫn nói ra là có, kèm nút nhảy sang — thay vì trả về
   "không thấy" trong khi nó vẫn nằm trong app. */
function costMatch(r, k){
  const co = v => norm(v || '').includes(k);
  const p = r.p, c = r.c;
  return co(p.name) || co(p.brand) || co(p.sku) || co(p.shopeeSku) || co(p.shopeeName) ||
         !!(c && (c.sizes  || []).some(x => co(x.name))) ||
         !!(c && (c.combos || []).some(x => co(x.name)));
}
function costSearch(q, shopId){
  const k = norm(q || '');
  if (!k) return null;
  const khop = costAllRows().filter(r => costMatch(r, k))
    .sort((a,b) => norm(a.p.name).localeCompare(norm(b.p.name), 'vi'));
  const sid = shopId || '';
  /* Không đặt tên biến này là dem — dem() là hàm định dạng số dùng khắp app,
     che nó đi trong một hàm là kiểu lỗi chỉ lộ ra khi có người thêm dòng mới. */
  const soKhac = {};
  khop.filter(r => r.shopId !== sid).forEach(r => soKhac[r.shopId] = (soKhac[r.shopId] || 0) + 1);
  return {q, k, trong: khop.filter(r => r.shopId === sid), n: khop.length,
          khac: Object.keys(soKhac).map(id => ({shopId:id, n:soKhac[id]}))
                      .sort((a,b) => b.n - a.n)};
}
/* Gom theo thương hiệu trong một gian hàng. */
function costByBrand(shopId){
  const nhom = {};
  costRows(shopId).forEach(r => {
    const b = r.p.brand || '';
    (nhom[b] = nhom[b] || []).push(r);
  });
  return Object.keys(nhom).sort((a,b) => (a ? 0 : 1) - (b ? 0 : 1) ||
                                         a.localeCompare(b, 'vi'))
                          .map(b => ({brand:b, rows:nhom[b]}));
}
/* Thẻ thương hiệu cho màn ngoài — chỉ đủ số để quyết định có cần mở ra xem
   không. Combo đếm chung vào phần "lỗ sẵn" vì một combo lỗ cũng là tiền thật
   chảy đi, dù nó chỉ là một dòng con. */
function costBrandCards(shopId){
  return costByBrand(shopId).map(g => Object.assign(costGroupStats(g.rows), {brand: g.brand}));
}

/* Sản phẩm đang đặt ngưỡng ROAS THẤP HƠN điểm hoà vốn — mỗi đơn quảng cáo
   mang về là một đơn lỗ, mà bảng báo cáo vẫn xanh vì nó chỉ so với ngưỡng
   tự đặt. Đây là thứ đáng tiền nhất cả trang này tìm ra. */
function costUnderMin(){
  return products().filter(p => !p.archived && p.roasTarget).map(p => {
    /* Lấy đơn vị bán có ROAS min CAO NHẤT, không phải sản phẩm gốc. Một
       ngưỡng đặt chung cho cả con hàng phải đỡ được cả size khó nhằn nhất —
       so với size dễ thở nhất thì mọi thứ đều xanh, đúng lúc size kia đang
       lỗ từng đơn. */
    let x = null;
    costUnits(p).forEach(u => { if (u.x.roas && (!x || u.x.roas > x.roas)) x = u.x; });
    return x && x.roas && p.roasTarget < x.roas ? {p, calc:x} : null;
  }).filter(Boolean).sort((a,b) => (b.calc.roas - b.p.roasTarget) - (a.calc.roas - a.p.roasTarget));
}


/* Khoá một chiều của "đang xem thứ gì": rỗng = sản phẩm gốc, s:… = một size,
   c:… = một combo. Một chuỗi thay vì hai biến vì nó còn phải sống trong
   data-id của nút bấm và trong ui — hai biến thì sớm muộn cũng có chỗ đặt
   cái này mà quên cái kia. */
const selKey   = sel => !sel ? '' : sel.sid ? 's:' + sel.sid : sel.cid ? 'c:' + sel.cid : '';
const selParse = k => !k ? null : k.slice(0,2) === 's:' ? {sid: k.slice(2)}
                    : k.slice(0,2) === 'c:' ? {cid: k.slice(2)} : null;

/* ============================================================
   ★ KEY SKU / HERO — theo giá đối thủ

   Con hero là con gánh doanh số. Câu hỏi của mục này không còn là "bán bao
   nhiêu thì sống" (bảng giá vốn đã trả lời) mà là **"đối thủ đang ép mình ở
   mức nào, và đuổi theo giá nó thì có sống nổi không"**.

   Mọi so sánh đều lấy mốc là GIÁ BÁN THỰC của mình — giá niêm yết trừ
   voucher, đúng con số khách thật sự trả. So bằng giá niêm yết là so hai thứ
   khác nhau: giá treo của mình với giá thật của nó, và lúc nào cũng thấy
   mình đắt hơn thực tế.
   ============================================================ */
const RIVAL_SLOTS = 5;
const RIVAL_IDS   = Array.from({length: RIVAL_SLOTS}, (_, i) => 'r' + (i + 1));
/* Bao nhiêu ngày thì coi là giá đối thủ đã cũ. Shopee đổi giá theo tuần, nên
   hai tuần là đã đủ để một bảng trông vẫn đầy đủ mà thật ra đã sai hết. */
const RIVAL_STALE = 14;

const rivalsOf   = p => { const c = costOf(p.id); return c ? (c.rivals || []) : []; };
const rivalFill  = p => rivalsOf(p).filter(r => r.name || r.price);
const isHero     = p => { const c = costOf(p.id); return !!(c && c.hero); };

/* Đối thủ rẻ nhất trong những ô đã điền giá. */
function rivalLow(p){
  const ds = rivalFill(p).filter(r => r.price > 0);
  if (!ds.length) return null;
  return ds.reduce((a, b) => b.price < a.price ? b : a);
}
/* Tình trạng kiểm giá của cả bảng.

   Đếm TỪNG DÒNG cũ chứ không chỉ nhìn dòng mới nhất: kiểm lại một con hôm
   nay không làm bốn con kia mới ra, mà "lần kiểm gần nhất: hôm nay" thì nghe
   như cả bảng vừa được rà. Dòng chưa ghi ngày cũng tính là cũ — không biết
   kiểm lúc nào thì phải coi như chưa kiểm. */
function rivalFresh(p){
  const ds = rivalFill(p);
  if (!ds.length) return null;
  const co = ds.map(r => r.at).filter(Boolean).sort();
  const at = co.length ? co[co.length - 1] : '';
  const cuRoi = ds.filter(r => !r.at || -dayDiff(r.at) > RIVAL_STALE).length;
  return {at, n: ds.length, nCu: cuRoi, cu: cuRoi > 0,
          ngay: at ? -dayDiff(at) : null};
}

/* Bảng so giá cho MỘT đơn vị bán (sản phẩm gốc, một size, hay một combo).

   `x` là kết quả costCalc của đúng đơn vị đang xem. Nhờ thế bấm qua lại
   50gr / 100gr là cả cột so sánh nhảy theo, mà không thêm một ô nào phải
   điền: con 199k của đối thủ đang đánh vào size nào là tự nó lộ ra. */
function rivalRows(p, x){
  if (!x) return [];
  return rivalsOf(p).map(r => {
    const co  = !!(r.name || r.price);
    const gap = r.price > 0 && x.gbt ? x.gbt - r.price : null;   // >0 = mình đắt hơn
    /* Hạ về đúng giá nó thì còn gì. Giá của đối thủ là giá KHÁCH TRẢ, nên
       đem vào làm giá bán thực luôn (vPct 0) — không phải giá niêm yết rồi
       trừ voucher lần nữa. Mọi khoản khác giữ nguyên của đơn vị đang xem. */
    const duoi = r.price > 0 ? costFrom({
      gia: r.price, F: x.F, vPct: 0, feePct: x.feePct, pack: x.pack,
      von: x.von, vonThem: x.vonThem, gift: x.gift
    }) : null;
    return {r, co, gap,
            gapPct: gap != null && r.price ? gap / r.price * 100 : null,
            duoi,
            cu: r.at ? -dayDiff(r.at) > RIVAL_STALE : !!co};
  });
}

/* Con hero của một gian hàng, kèm đủ số để vẽ thẻ ngoài. */
function heroCards(shopId){
  return costRows(shopId).filter(r => r.c && r.c.hero).map(r => {
    const low = rivalLow(r.p), fresh = rivalFresh(r.p);
    const ros = r.units.map(u => u.x.roas).filter(Boolean);
    /* Mốc đem so ở màn ngoài là đơn vị RẺ NHẤT của mình — đó là con đối thủ
       thật sự phải nhìn khi khách đứng giữa hai gian hàng. So bằng đơn vị
       đắt nhất thì lúc nào cũng thấy mình bị ép giá. */
    let re = null;
    r.units.forEach(u => { if (u.x.gbt && (!re || u.x.gbt < re.x.gbt)) re = u; });
    const gap = low && re ? re.x.gbt - low.price : null;
    return {r, p: r.p, low, fresh, re, gap,
            gapPct: gap != null && low.price ? gap / low.price * 100 : null,
            nRival: rivalFill(r.p).length,
            lo: r.units.some(u => u.x.lo),
            roasMin: ros.length ? Math.min.apply(null, ros) : null,
            roasMax: ros.length ? Math.max.apply(null, ros) : null};
  }).sort((a,b) => (b.gap == null ? -1e12 : b.gap) - (a.gap == null ? -1e12 : a.gap));
}

/* ============================================================
   DỰ ÁN — SẢN PHẨM TỔNG

   Cùng một bảng giá vốn, chỉ sâu hơn đúng một cấp:

     Bảng giá vốn:  Sản phẩm  →  Size  →  Combo
     Dự án:         SP TỔNG   →  Sản phẩm A, B, C  →  Size  →  Combo

   SP tổng là một con hàng ghép để đi cạnh tranh giá: bên trong nó là vài sản
   phẩm thật, mỗi con vẫn giữ nguyên size và combo của mình.

   Dự án **trỏ tới** sản phẩm, không **chứa** sản phẩm — nó chỉ giữ một danh
   sách id. Sáp A thuộc thương hiệu Akuma vĩnh viễn và vẫn nằm trong bảng giá
   vốn như cũ; nằm thêm trong một dự án không nhân bản nó ra. Nếu dự án giữ
   bản sao giá vốn thì hai bản sẽ trôi khỏi nhau, và không ai phát hiện ra cho
   tới lúc tính sai tiền thật.
   ============================================================ */
const PJ_STAGES = [
  {id:'draft', label:'Đang dựng',  cls:''},
  {id:'run',   label:'Đang bán',   cls:'ok'},
  {id:'drop',  label:'Bỏ',         cls:'dim'}
];
const PJ_STAGE = id => PJ_STAGES.find(x => x.id === id) || PJ_STAGES[0];

const projects    = () => alive(db.projects);
const projOf      = id => projects().find(p => p.id === id) || null;
const projsOfShop = shopId => projects().filter(p => (p.shopId || '') === (shopId || ''));
/* Dự án nào đang chứa con này — để trang chi tiết sản phẩm chỉ đường ngược lại. */
const projsOfProduct = pid => projects().filter(p => (p.productIds || []).includes(pid));

/* Sản phẩm trong một dự án, đúng hình dạng mà costRow() cần vẽ. */
function projRows(pj){
  if (!pj) return [];
  return (pj.productIds || []).map(id => {
    const p = products().find(x => x.id === id && !x.archived);
    if (!p) return null;
    const c = costOf(p.id);
    return {p, c, calc: costCalc(p), units: costUnits(p), shopId: c ? c.shopId : ''};
  }).filter(Boolean)
    .sort((a,b) => norm(a.p.name).localeCompare(norm(b.p.name), 'vi'));
}

/* Số tóm tắt của một nhóm sản phẩm. Dùng chung cho thẻ thương hiệu và thẻ dự
   án: hai chỗ đếm cùng một thứ, mà đếm ở hai nơi thì sớm muộn cũng lệch. */
function costGroupStats(rows){
  let nCombo = 0, nSize = 0, nLo = 0, nThieu = 0;
  const roas = [];
  rows.forEach(r => {
    nCombo += r.c ? (r.c.combos || []).length : 0;
    nSize  += r.c ? (r.c.sizes  || []).length : 0;
    /* "Thiếu số" đọc từ chính danh sách đơn vị bán: con có size mà chưa điền
       vốn cho size nào thì cũng là thiếu, dù ô giá vốn gốc có số. */
    if (!r.units.length || r.units.some(u => u.x.thieuVon)) nThieu++;
    r.units.forEach(u => { if (u.x.lo) nLo++; else if (u.x.roas) roas.push(u.x.roas); });
  });
  return {rows, n: rows.length, nCombo, nSize, nLo, nThieu,
          roasMin: roas.length ? Math.min.apply(null, roas) : null,
          roasMax: roas.length ? Math.max.apply(null, roas) : null};
}

/* Thẻ ngoài của một dự án. */
function projCard(pj){
  return Object.assign(costGroupStats(projRows(pj)), {pj});
}

/* Bốn dấu hiệu cần soi. Trả về mảng mã, có thể nhiều cái cùng lúc. */
/* Chạy dưới ROAS hoà vốn: lấy ngưỡng từ Sổ giá vốn (size khắt nhất, như ô
   ROAS ở Hàng mới về). Sản phẩm bán đang lỗ cả khi chưa tính quảng cáo thì
   đồng nào chi cho quảng cáo cũng là lỗ thêm. Không có giá vốn → không kết luận. */
function adBelowBE(p, m){
  const hv = launchRoas(p);
  if (!hv) return false;
  if (hv.lo) return true;
  return !!(hv.roas && m.gmv && m.roas != null && m.roas < hv.roas);
}

function adcampIssues(c){
  const R = db.settings.adRules || DEFAULT_AD_RULES;
  const m = adMetrics(c), out = [];
  const chay = adcampRunning(c);
  const prev = adcampPrev(c), pm = prev ? adMetrics(prev) : null;
  const duLon = m.cost >= (+R.minCost || 0);

  /* Đốt tiền không ra doanh số: xét cả camp đã dừng — tiền đã mất rồi, và biết
     con nào từng đốt vô ích thì lần sau không mở lại kiểu đó. */
  if (m.cost >= (+R.wasteCost || 0) && !m.gmv) out.push('waste');
  if (!chay) return out;

  const p = adcampProduct(c);
  if (p && duLon && adBelowBE(p, m)) out.push('loss');
  if (p && p.roasTarget && duLon && m.roas != null &&
      m.roas < p.roasTarget * (1 - (+R.underTol || 0) / 100)) out.push('under');

  /* Đứng im: so với chính nó tháng trước. Không có tháng trước thì không
     kết luận được — camp mới mở tháng này chi ít là chuyện bình thường. */
  if (pm && pm.cost >= (+R.minCost || 0) &&
      m.cost <= pm.cost * (1 - (+R.quietDrop || 0) / 100)) out.push('quiet');

  if (pm && pm.roas && duLon && m.roas != null &&
      m.roas <= pm.roas * (1 - (+R.roasDrop || 0) / 100)) out.push('drop');
  return out;
}

/* Toàn cảnh một tháng. Tính một lần rồi truyền xuống, vì adcampPrev() quét
   cả bộ nên gọi lại cho từng dòng trong lúc vẽ là quét bình phương. */
function adcampReport(ym, shopId){
  const list = adcampsIn(ym, shopId);
  const fixes = adFixMap();
  const rows = list.map(c => {
    const prev = adcampPrev(c);
    return {c, m: adMetrics(c), prev, pm: prev ? adMetrics(prev) : null,
            p: adcampProduct(c), issues: adcampIssues(c), fix: fixes[adcampKey(c)] || null};
  });
  const sum = adSum(list);
  /* Con nào đã có người nhận xử lý thì rời khỏi "cần xem lại" — nó vẫn nằm
     trong bảng và vẫn đeo cờ, chỉ là không đếm vào con số bắt người ta hành
     động nữa. Đếm cả những con đang chờ tới ngày đo thì con số ấy không bao
     giờ về 0, và một con số không bao giờ về 0 thì không ai nhìn. */
  const bad = rows.filter(r => r.issues.length && !r.fix);
  const dangXuLy = rows.filter(r => r.fix && (r.issues.length || adFixDued(r.fix)));
  const waste = rows.filter(r => r.issues.includes('waste'))
                    .reduce((t, r) => t + r.m.cost, 0);
  /* Bao nhiêu chiến dịch gánh 80% chi phí — con số này quyết định bạn nên
     ngồi soi mấy dòng đầu hay phải xem cả bảng. */
  let cum = 0, core = 0;
  rows.forEach(r => { if (cum < sum.cost * 0.8){ cum += r.m.cost; core++; } });
  const byIssue = {};
  AD_ISSUE_IDS.forEach(k => byIssue[k] = rows.filter(r => r.issues.includes(k) && !r.fix));
  return {ym, shopId: shopId || '', rows, sum, bad, dangXuLy, byIssue, waste, core,
          prevYm: shiftMonth(ym, -1)};
}

/* Tháng gần nhất ĐÃ KẾT THÚC mà chưa có dữ liệu. Chờ qua ngày mùng 3 mới
   hỏi: Shopee cần thời gian chốt số, hỏi ngày mùng 1 là hỏi vào chỗ trống. */
function adcampMissingMonth(shopId){
  const truoc = shiftMonth(thisMonth(), -1);
  if (+today().slice(8,10) < 3) return '';
  const list = adcampsOfShop(shopId);
  if (!list.length) return '';          // shop chưa từng nạp gì thì không nhắc
  return list.some(c => c.ym === truoc) ? '' : truoc;
}
/* Shop nào đang thiếu file tháng trước. Nhắc theo từng shop, vì nạp đủ shop
   này không có nghĩa là shop kia đã nạp. */
const adcampMissingShops = () =>
  adcampShopIds().filter(id => adcampMissingMonth(id)).map(id => ({shopId:id, ym: adcampMissingMonth(id)}));

/* ============================================================
   SỐ LIỆU QUẢNG CÁO THEO NGÀY (addays)
   ============================================================ */
const addays        = () => alive(db.addays);
const addaysOfShop  = shopId => shopId ? addays().filter(c => c.shopId === shopId) : addays();
const adDayDates    = shopId => Array.from(new Set(addaysOfShop(shopId).map(c => c.date)))
                                     .sort().reverse();
const adDaysIn      = (date, shopId) => addaysOfShop(shopId).filter(c => c.date === date)
                                                            .sort((a,b) => (b.cost||0) - (a.cost||0));
/* Cùng cách đặt danh tính với bản ghi tháng, để một chiến dịch nối được từ
   dòng ngày sang dòng tháng của chính nó. */
const adDayKey = adcampKey;

/* ---- mốc so sánh: trung bình MỘT NGÀY của những tháng đã nạp ----
   Nhận `date` chứ không mặc định tháng trước của hôm nay: nạp bù file của
   một ngày cách đây hai tuần thì mốc phải là tháng trước của NGÀY ĐÓ, không
   phải tháng trước của hôm nay.

   `che` chọn lấy bao nhiêu tháng làm mốc — hai màn hình hỏi hai câu khác nhau
   nên không dùng chung được một mốc:

   · 'gan' — CHỈ tháng gần nhất. Báo cáo một ngày dùng kiểu này. Câu hỏi ở đó
     là "hôm qua con này chạy khác thường không", mà "thường" của một chiến
     dịch là nhịp gần đây nhất của chính nó. Gộp cả tháng cũ vào thì một
     tháng tốt hồi xưa sẽ kéo mốc lên mãi, và ngày nào cũng thấy đỏ vì một
     lý do đã hết thời sự.

   · 'moi' (mặc định) — trung bình mọi tháng đã nạp. Trang Hôm nay dùng kiểu
     này: giữa ngày số còn ít và nhiễu, mốc rộng thì đỡ bị một tháng bất
     thường làm lệch.

   · một MẢNG tháng, ví dụ ['2026-07','2026-08'] — bạn tự chọn. Có khi tháng
     gần nhất chính là tháng bất thường (chạy sale, hay đứt hàng giữa tháng),
     lúc đó lấy nó làm "mức thường" là sai ngay từ đầu. Tháng nào bạn chọn mà
     chưa nạp file thì lặng lẽ bỏ qua, chọn trượt hết thì quay về mặc định —
     một báo cáo trống trơn không nói được gì hơn một báo cáo lệch mốc. */
function adBaseline(shopId, date, tyLe, che){
  const ym = String(date || today()).slice(0,7);
  let co = adcampMonths(shopId).filter(m => m < ym).sort();   // mọi tháng đã nạp trước đó
  if (!co.length) return null;
  if (Array.isArray(che)){
    const chon = co.filter(m => che.includes(m));
    if (chon.length) co = chon;
  }
  else if (che === 'gan') co = [co[co.length - 1]];

  /* tyLe < 1 khi so với một tệp chụp giữa ngày: mốc phải co lại theo đúng
     phần ngày đã trôi qua. Nhân đều mọi chỉ số nên các TỈ LỆ (ROAS, CTR, CVR)
     không đổi — đúng như bản chất của chúng: chúng không phụ thuộc vào việc
     ngày đã qua được bao nhiêu. */
  const co_ = tyLe == null ? 1 : Math.max(0.01, tyLe);
  const soNgay = m => +monthEnd(m).slice(8,10);
  const tongNgay = co.reduce((n, m) => n + soNgay(m), 0);

  /* Mỗi chiến dịch chia cho số ngày của ĐÚNG những tháng nó có mặt, không
     chia cho tổng ngày của mọi tháng. Con mới mở tháng rồi mà đem chia cho
     ba tháng thì mức trung bình của nó thấp đi ba lần, và hôm nay nó sẽ luôn
     trông như đang tiêu vọt. */
  const gom = {};
  co.forEach(m => {
    const n = soNgay(m);
    adcampsIn(m, shopId).forEach(c => {
      const k = adcampKey(c);
      if (!gom[k]) gom[k] = {impressions:0, clicks:0, orders:0, cost:0, gmv:0, ngay:0, thang:c};
      const g = gom[k];
      ['impressions','clicks','orders','cost','gmv'].forEach(f => g[f] += c[f] || 0);
      g.ngay += n;
      /* giữ bản ghi của tháng gần nhất làm đại diện (tên, mã, trạng thái) */
      if (c.ym >= g.thang.ym) g.thang = c;
    });
  });
  const byKey = {};
  Object.keys(gom).forEach(k => {
    const g = gom[k], h = co_ / (g.ngay || 1);
    byKey[k] = {impressions: g.impressions*h, clicks: g.clicks*h, orders: g.orders*h,
                cost: g.cost*h, gmv: g.gmv*h, thang: g.thang};
  });

  const t = adSum(co.reduce((a, m) => a.concat(adcampsIn(m, shopId)), []));
  const h = co_ / (tongNgay || 1);
  return {
    ym: co[co.length-1], thangs: co, ngay: tongNgay, byKey, tyLe: co_,
    che: Array.isArray(che) ? 'chon' : che === 'gan' ? 'gan' : 'moi',
    nhan: co.length === 1 ? monthLabel(co[0])
          : co.map(m => monthLabel(m).replace('Tháng ','T')).join(' · '),
    /* Cho qua adMetrics để có luôn cpc, cpo, aov — nhân đều mọi số tuyệt đối
       thì mọi tỉ lệ giữ nguyên, nên không cần chép tay từng cái. */
    total: adMetrics({impressions: t.impressions*h, clicks: t.clicks*h, orders: t.orders*h,
                      cost: t.cost*h, gmv: t.gmv*h})
  };
}

/* Tới giờ này thì thường đã đi được bao nhiêu phần của một ngày?

   Không chia đều 24 giờ, vì nhịp mua hàng không đều: từ nửa đêm tới 6h sáng
   gần như không có gì, còn 21–23h thì dồn dập. Chia đều thì 10h sáng app sẽ
   tưởng đã qua 42% ngày trong khi thực tế mới khoảng 30% lượng mua — và mọi
   chiến dịch sẽ bị chấm là "tiêu chậm" một cách oan uổng.

   Lấy nhịp từ chính dữ liệu đơn hàng của shop. Chưa nạp tệp đơn hàng nào thì
   đành chia đều, và chỗ nào dùng số này phải nói rõ là đang chia đều. */
function ostatDayShare(shopId, hour){
  const h = Math.min(23, Math.max(0, Math.round(+hour || 0)));
  const ym = ostatMonths(shopId)[0];
  const o = ym ? ostatSum(ostatOf(ym, shopId)) : null;
  const tong = o ? o.gio.reduce((a, g) => a + g.orders, 0) : 0;
  if (!tong) return {tyLe: (h + 1) / 24, deu: true};
  let cum = 0;
  for (let i = 0; i <= h; i++) cum += o.gio[i].orders;
  return {tyLe: Math.max(0.01, cum / tong), deu: false, ym: o.ym};
}

/* ---- báo cáo của một ngày ---- */
function adDayReport(shopId, date, tyLe, che){
  const R  = db.settings.adRules || DEFAULT_AD_RULES;
  const nen = adBaseline(shopId, date, tyLe, che);
  const list = adDaysIn(date, shopId);
  const sum = adSum(list);
  const fixes = adFixMap();

  const rows = list.map(c => {
    const m = adMetrics(c);
    const b = nen ? nen.byKey[adDayKey(c)] : null;
    const bm = b ? adMetrics(b) : null;
    const flags = [];
    const duLon = m.cost >= (+R.dayMinCost || 0);
    /* Đủ sáu chỉ số, không chỉ chi phí và ROAS. ROAS tụt thì biết là có
       chuyện, nhưng không biết chuyện gì: hết hiển thị, hết người bấm, hay
       bấm rồi không mua — ba cái đó chữa bằng ba cách khác hẳn nhau. */
    const dd = (cur, tr) => tr && cur != null ? (cur - tr) / tr * 100 : null;
    const dCost = dd(m.cost, b && b.cost);
    const dRoas = dd(m.roas, bm && bm.roas);
    const dImp  = dd(m.impressions, b && b.impressions);
    const dClicks = dd(m.clicks, b && b.clicks);
    const dCpc  = dd(m.cpc, bm && bm.cpc);
    const dCtr  = dd(m.ctr, bm && bm.ctr);
    const dCvr  = dd(m.cvr, bm && bm.cvr);
    const dGmv  = dd(m.gmv, b && b.gmv);
    const dOrders = dd(m.orders, b && b.orders);

    if (duLon && !m.gmv) flags.push('nosale');
    const sp = duLon && m.gmv ? adcampProduct(c) : null;
    if (sp && adBelowBE(sp, m)) flags.push('loss');
    if (duLon && dCost != null && dCost >= (+R.dayCostUp || 0) &&
        (!m.gmv || (dRoas != null && dRoas <= -(+R.dayRoasDrop || 0)))) flags.push('burn');
    if (duLon && m.gmv && dRoas != null && dRoas <= -(+R.dayRoasDrop || 0)) flags.push('down');
    /* Đứng im: mốc phải đủ lớn thì mới kết luận được. Chiến dịch tháng trước
       mỗi ngày tiêu vài nghìn thì hôm qua tiêu 0 chẳng nói lên điều gì. */
    if (b && b.cost >= (+R.dayMinCost || 0) &&
        m.cost <= b.cost * (1 - (+R.dayQuiet || 0) / 100)) flags.push('quiet');
    if (duLon && dRoas != null && dRoas >= (+R.dayRoasDrop || 0)) flags.push('up');

    /* Một câu "gãy ở khúc nào" cho riêng chiến dịch này, tính sẵn ở đây để
       chỗ nào cần cũng dùng được cùng một kết luận. */
    const dx = bm && duLon ? adDiagnose(bm, m) : null;
    return {c, m, b, bm, dCost, dRoas, dImp, dCtr, dCvr, dGmv, dOrders, dClicks, dCpc,
            dx: dx && dx.tag !== 'Đứng yên' ? dx : null, flags,
            fix: fixes[adDayKey(c)] || null};
  });

  const byFlag = {};
  AD_DAY_FLAG_IDS.forEach(k => byFlag[k] = rows.filter(r => r.flags.includes(k) && !r.fix)
                                               .sort((a,b) => b.m.cost - a.m.cost));
  /* Chiến dịch tháng trước chạy đều mà hôm qua KHÔNG có dòng nào trong file:
     đó cũng là đứng im, chỉ khác là im tới mức không xuất hiện. Không bắt
     riêng thì loại này biến mất khỏi báo cáo đúng lúc nó đáng chú ý nhất. */
  if (nen){
    const co = new Set(list.map(adDayKey));
    Object.keys(nen.byKey).forEach(k => {
      const b = nen.byKey[k];
      if (co.has(k) || b.cost < (+R.dayMinCost || 0) || fixes[k]) return;
      byFlag.quiet.push({c: Object.assign({}, b.thang, {date, impressions:0, clicks:0,
                                                        orders:0, cost:0, gmv:0}),
                         m: adMetrics({}), b, bm: adMetrics(b), dCost: -100, dRoas: null,
                         flags:['quiet'], vang: true, fix: fixes[k] || null});
    });
    byFlag.quiet.sort((a,b) => b.b.cost - a.b.cost);
  }

  /* Cùng lý do với báo cáo tháng: con đã có người nhận thì ra khỏi danh sách
     phải động tay, chuyển sang danh sách đang chờ tới ngày đo. */
  const coCo = r => r.flags.some(f => f !== 'up');
  const bad = rows.filter(r => coCo(r) && !r.fix)
                  .concat(byFlag.quiet.filter(r => r.vang));
  /* Chỉ bày con còn đang có chuyện, hoặc đã tới ngày phải chấm. Một chiến
     dịch đánh dấu "cố ý để vậy" mà giờ chạy ngon lành thì không có lý do gì
     chiếm chỗ trong báo cáo mỗi sáng — nó vẫn nằm trong bảng đầy đủ. */
  const dangXuLy = rows.filter(r => r.fix && (coCo(r) || adFixDued(r.fix)))
                       .sort((a,b) => (a.fix.reviewAt || '9999').localeCompare(b.fix.reviewAt || '9999'));
  const d = (cur, tr) => tr && cur != null ? (cur - tr) / tr * 100 : null;
  return {
    date, shopId: shopId || '', rows, sum, nen, byFlag, bad, dangXuLy,
    dImp:  nen ? d(sum.impressions, nen.total.impressions) : null,
    dClicks: nen ? d(sum.clicks, nen.total.clicks) : null,
    dCpc:  nen ? d(sum.cpc,  nen.total.cpc)  : null,
    dCost: nen ? d(sum.cost, nen.total.cost) : null,
    dGmv:  nen ? d(sum.gmv,  nen.total.gmv)  : null,
    dRoas: nen ? d(sum.roas, nen.total.roas) : null,
    dCtr:  nen ? d(sum.ctr,  nen.total.ctr)  : null,
    dCvr:  nen ? d(sum.cvr,  nen.total.cvr)  : null,
    dOrders: nen ? d(sum.orders, nen.total.orders) : null
  };
}

/* Một câu kết luận bằng lời, để người xem ảnh chụp không phải tự đọc số. */
function adDayVerdict(rp){
  if (!rp.nen) return 'Chưa nạp file tháng nào trước ngày này nên chưa có mốc để so. ' +
                      'Nạp file tháng vào tab Theo tháng là báo cáo ngày có mốc ngay, ' +
                      'không phải chờ gom đủ ba mươi ngày.';
  const t = [];
  const noi = (v, tang, giam) => v == null ? '' : v >= 8 ? tang : v <= -8 ? giam : 'ngang mức thường';
  t.push('Hôm đó tiêu ' + moneyShort(rp.sum.cost) + ' — ' +
         noi(rp.dCost, 'nhiều hơn thường lệ', 'ít hơn thường lệ') + '.');
  t.push('ROAS ' + xText(rp.sum.roas) + ' so với ' + xText(rp.nen.total.roas) +
         ' của ' + rp.nen.nhan + ' — ' +
         noi(rp.dRoas, 'tốt hơn', 'kém hơn') + '.');
  const n = rp.bad.length;
  t.push(n ? n + ' chiến dịch cần xem lại.' : 'Không chiến dịch nào bất thường.');
  return t.join(' ');
}

/* ---- ngày này so với TỪNG tháng đã nạp, mỗi tháng một dòng ----

   Khác với mốc ở đầu báo cáo (gộp các tháng thành một con số): ở đây mỗi
   tháng đứng riêng. Vì sao cần cả hai — gộp lại chỉ trả lời "hôm nay có
   khác thường không", còn tách ra trả lời được câu đắt hơn nhiều: chỉ số
   này tụt từ bao giờ. CTR hôm nay thua tháng 8 nhưng bằng tháng 7 là một
   chuyện (tháng 8 mới là tháng lạ); thua đều cả hai tháng lại là chuyện
   khác hẳn (đang trôi dốc từ lâu). Một con số gộp không phân biệt nổi hai
   trường hợp đó, mà cách xử lý thì ngược nhau.

   Mỗi tháng chia cho SỐ NGÀY CỦA CHÍNH NÓ để ra mức trung bình một ngày —
   tháng 2 có 28 ngày, tháng 7 có 31, đem tổng tháng ra so với một ngày thì
   tháng nào cũng thắng. */
function adDayVsMonths(shopId, date, tyLe){
  const ym = String(date || today()).slice(0,7);
  const co = adcampMonths(shopId).filter(m => m < ym).sort();
  const cur = adSum(adDaysIn(date, shopId));
  const h0  = tyLe == null ? 1 : Math.max(0.01, tyLe);
  const rows = co.map(m => {
    const t = adSum(adcampsIn(m, shopId));
    const h = h0 / (+monthEnd(m).slice(8,10));
    const b = adMetrics({impressions: t.impressions*h, clicks: t.clicks*h,
                         orders: t.orders*h, cost: t.cost*h, gmv: t.gmv*h});
    return {ym: m, b, ngay: +monthEnd(m).slice(8,10)};
  });
  return {date, cur, rows, thangs: co};
}

/* ---- cùng phép so ấy nhưng cho MỘT chiến dịch ----

   Bảng trên trang báo cáo ngày trả lời câu hỏi của cả gian hàng. Câu hỏi của
   trang chiến dịch hẹp hơn nhiều và cũng đắt hơn nhiều: CHÍNH con này hôm đó
   chạy khác gì với nhịp thường của nó. Gian hàng đứng yên mà một con tụt
   phân nửa là chuyện hoàn toàn bình thường — số của nó bị mấy chục con khác
   pha loãng tới mức không còn nhìn thấy trong bảng tổng.

   Mỗi tháng vẫn chia cho số ngày của chính nó, đúng như bảng của gian hàng,
   để hai bảng không bao giờ nói hai điều khác nhau về cùng một con số.

   Chỉ lấy tháng nằm TRƯỚC ngày đang xem. Tháng đang chạy dở thì trung bình
   một ngày của nó tính trên số ngày đầy đủ của tháng, nên lúc nào cũng thấp
   giả — đem làm mốc thì hôm nào cũng hoá ra ngày đẹp. */
/* Ngày của một SẢN PHẨM — cộng mọi chiến dịch của nó lại.

   Khác với bảng của một chiến dịch ở đúng một điểm, nhưng là điểm quyết
   định: một sản phẩm thường chạy vài chiến dịch cùng lúc, và tắt bớt một con
   rồi bơm con kia thì từng chiến dịch nhìn như vừa sập vừa bùng nổ, trong
   khi sản phẩm không đổi gì cả. Chỉ số cộng lại mới trả lời được câu "con
   hàng này hôm qua có sao không".

   Nối vào chiến dịch bằng đúng hai khoá của adcampProduct() — mã Shopee rồi
   tới tên — để hai chiều không bao giờ nối khác nhau. */
function dayRowsOfProduct(p){
  const sku = norm(p.shopeeSku || p.sku), nm = norm(p.shopeeName);
  if (!sku && !nm) return [];
  return addays().filter(c => (sku && norm(c.sku) === sku) || (nm && norm(c.name) === nm));
}
/* Bỏ bản trùng: cùng một chiến dịch trong cùng một mốc thì chỉ giữ bản mới
   nhất. Nạp đè một file hai lần mà cộng cả hai là nhân đôi mọi con số, và
   con số nhân đôi vẫn trông rất bình thường. */
function adDedup(list, moc){
  const t = {};
  list.forEach(x => {
    const k = adcampKey(x) + '|' + x[moc];
    const cu = t[k];
    if (!cu || (x.updatedAt || '') > (cu.updatedAt || '')) t[k] = x;
  });
  return Object.keys(t).map(k => t[k]);
}
function adProductDayVsMonths(p, date, date2){
  const ds = adDedup(dayRowsOfProduct(p), 'date');
  if (!ds.length) return null;
  const dates = Array.from(new Set(ds.map(x => x.date))).sort();
  const d = date && dates.includes(date) ? date : dates[dates.length - 1];
  const ban = ds.filter(x => x.date === d);
  const ym = d.slice(0, 7);
  const cs = adDedup(campsOfProduct(p), 'ym');
  const rows = Array.from(new Set(cs.map(c => c.ym))).filter(m => m < ym).sort().map(m => {
    const n = +monthEnd(m).slice(8, 10);
    const t = adSum(cs.filter(c => c.ym === m));
    const b = adMetrics({impressions: t.impressions/n, clicks: t.clicks/n, orders: t.orders/n,
                         cost: t.cost/n, gmv: t.gmv/n});
    return {ym: m, b, ngay: n, nCamp: cs.filter(c => c.ym === m).length};
  });
  const nua = ban.filter(x => x.partial);
  const ban2 = date2 && date2 !== d ? ds.filter(x => x.date === date2) : [];
  return {date: d, dates, cur: adSum(ban), rows, nCamp: ban.length,
          date2: ban2.length ? date2 : '', cur2: ban2.length ? adSum(ban2) : null,
          partial2: ban2.some(x => x.partial),
          partial: nua.length > 0,
          atHour: nua.length ? Math.max.apply(null, nua.map(x => x.atHour || 0)) : null};
}

function adcampDayVsMonths(c, date, date2){
  /* Mỗi ngày chỉ giữ MỘT bản ghi, bản mới nhất — cùng lý do với adcampSeries:
     nạp đè cùng một ngày hai lần thì cộng cả hai là nhân đôi mọi con số. */
  const ngay = adDedup(adDaySeries(c), 'date');
  if (!ngay.length) return null;
  const theoNgay = {};
  ngay.forEach(x => theoNgay[x.date] = x);
  const dates = Object.keys(theoNgay).sort();
  const d = date && theoNgay[date] ? date : dates[dates.length - 1];
  const ban = theoNgay[d];
  const ym = d.slice(0, 7);
  const rows = adcampSeries(c).filter(x => x.ym < ym).map(x => {
    const n = +monthEnd(x.ym).slice(8, 10);
    const b = adMetrics({impressions:(x.impressions||0)/n, clicks:(x.clicks||0)/n,
                         orders:(x.orders||0)/n, cost:(x.cost||0)/n, gmv:(x.gmv||0)/n});
    return {ym: x.ym, b, ngay: n};
  });
  /* Ngày thứ hai để so ngày với ngày — chỉ nhận khi nó có thật và khác ngày
     đang xem. So một ngày với chính nó thì mọi ô ra 0% và trông như "ổn". */
  const ban2 = date2 && date2 !== d ? theoNgay[date2] || null : null;
  return {date: d, dates, cur: adMetrics(ban), ban, rows,
          partial: !!ban.partial, atHour: ban.atHour || null,
          date2: ban2 ? date2 : '', cur2: ban2 ? adMetrics(ban2) : null,
          partial2: !!(ban2 && ban2.partial)};
}

/* ============================================================
   CHẨN ĐOÁN: VÌ SAO DOANH SỐ ĐỔI

   Chuyển từ file phân tích rời mà bạn dùng trước đây sang. Ý tưởng của nó:
   doanh số là kết quả cuối của một cái phễu — hiển thị → bấm vào → mua. Đổi
   ở khúc nào thì cách chữa khác hẳn nhau, mà nhìn mỗi con số doanh số thì
   không biết khúc nào gãy.

   Đây là GỢI Ý dựa trên số, không phải kết luận. Thứ tự xét là thứ tự ưu
   tiên: nguyên nhân nào nằm sớm hơn trong phễu thì xét trước, vì nó kéo theo
   mọi thứ phía sau.
   ============================================================ */
const AD_DX_SIG = 15;          // đổi từ 15% trở lên mới coi là có chuyển động

function adDiagnose(truoc, nay){
  if (!truoc || !nay) return null;
  /* Nhận cả bản ghi thô lẫn object đã tính tỉ lệ.
     Bản ghi thô chỉ có chi phí, doanh số, click… chứ KHÔNG có roas/ctr/cvr —
     đưa thẳng vào đây thì mọi phép so tỉ lệ ra 0 và hàm luôn kết luận "đứng
     yên", kể cả khi ROAS vừa tăng 40%. Lỗi đó không kêu tiếng nào: câu chữ
     vẫn trôi chảy, chỉ là sai. Nên chuẩn hoá ngay tại cửa vào. */
  const M = o => (o && o.roas !== undefined) ? o : adMetrics(o || {});
  truoc = M(truoc); nay = M(nay);
  const d = (a, b) => a ? (b - a) / a * 100 : (b > 0 ? 100 : 0);
  const p = v => Math.abs(v).toFixed(0) + '%';
  const gmv = d(truoc.gmv, nay.gmv), roas = d(truoc.roas, nay.roas);
  const imp = d(truoc.impressions, nay.impressions), clk = d(truoc.clicks, nay.clicks);
  const ctr = d(truoc.ctr, nay.ctr), cpc = d(truoc.cpc, nay.cpc);
  const cvr = d(truoc.cvr, nay.cvr), cost = d(truoc.cost, nay.cost);
  const S = AD_DX_SIG;

  if (Math.abs(gmv) < S){
    if (Math.abs(roas) >= S)
      /* Doanh số đứng yên mà ROAS đổi thì chi phí là thứ đã đổi — suy ra được
         từ chính định nghĩa ROAS, không phải phỏng đoán. Chỉ nhắc tới giá mỗi
         click khi nó thật sự có chuyển động; câu "thường do CPC tăng 0%" vừa
         thừa vừa mâu thuẫn với chính vế trước. */
      return {cls: roas > 0 ? 'ok' : 'warn',
              tag: roas > 0 ? 'Tiêu hiệu quả hơn' : 'Tiêu kém hiệu quả hơn',
              text: 'Doanh số gần như không đổi nhưng ROAS ' + (roas > 0 ? 'tăng ' : 'giảm ') + p(roas) +
                    ' — vẫn ra ngần ấy hàng mà tiêu ' + (roas > 0 ? 'ít' : 'nhiều') + ' tiền hơn.' +
                    (Math.abs(cpc) >= S
                      ? ' Giá mỗi click ' + (cpc > 0 ? 'tăng ' : 'giảm ') + p(cpc) + '.'
                      : '')};
    return {cls:'', tag:'Đứng yên', text:'Doanh số và ROAS đều gần như không đổi.'};
  }

  if (gmv >= S){
    if (roas >= S)
      return {cls:'ok', tag:'Lên nhờ hiệu quả',
              text:'Doanh số tăng ' + p(gmv) + ' mà ROAS cũng tăng ' + p(roas) +
                   ' — tiền bỏ ra đang sinh lời hơn trước. Đây là con đáng bơm thêm ngân sách.'};
    if (cost >= S)
      return {cls:'', tag:'Lên nhờ tiêu nhiều hơn',
              text:'Doanh số tăng ' + p(gmv) + ' chủ yếu vì chi phí tăng ' + p(cost) +
                   ' (ROAS đổi ' + p(roas) + '). Lên nhờ quy mô, không phải nhờ hiệu quả — ' +
                   'bơm tiếp thì doanh số lên tiếp nhưng lãi thì chưa chắc.'};
    return {cls:'ok', tag:'Lên', text:'Doanh số tăng ' + p(gmv) + ', các khúc trong phễu không đổi mấy.'};
  }

  /* Doanh số giảm — dò xem gãy ở khúc nào, xét từ đầu phễu xuống. */
  if (imp <= -S && cost <= -S)
    return {cls:'warn', tag:'Do giảm tiền hoặc hạ giá thầu',
            text:'Lượt hiển thị giảm ' + p(imp) + ' cùng lúc chi phí giảm ' + p(cost) +
                 ' — quảng cáo ra ít hơn nên doanh số giảm ' + p(gmv) +
                 '. Xem lại ngân sách và ROAS mục tiêu, khả năng cao là bị hạ.'};
  if (imp > -S && ctr <= -S)
    return {cls:'warn', tag:'Gãy ở ảnh bìa và tiêu đề',
            text:'Vẫn hiển thị bình thường nhưng tỉ lệ bấm vào giảm ' + p(ctr) +
                 ' — người ta lướt qua mà không buồn bấm. Ảnh bìa, tiêu đề, giá hiển thị ' +
                 'hoặc khuyến mãi đang kém hấp dẫn hơn đối thủ.'};
  if (cvr <= -S)
    return {cls:'warn', tag:'Gãy ở trang sản phẩm',
            text:'Vẫn có người bấm vào nhưng tỉ lệ mua giảm ' + p(cvr) +
                 ' — vào rồi mới bỏ đi. Thường là giá, hết hàng, hoặc đánh giá sản phẩm.'};
  if (cpc >= S && clk <= -S)
    return {cls:'warn', tag:'Đấu giá đắt lên',
            text:'Giá mỗi click tăng ' + p(cpc) + ' trong khi số click giảm ' + p(clk) +
                 ' — đang phải trả đắt hơn cho cùng một chỗ hiển thị. Cùng số tiền mua được ít khách hơn.'};
  if (cost <= -S)
    return {cls:'warn', tag:'Chi phí tụt',
            text:'Chi phí giảm ' + p(cost) + ' — kiểm tra chiến dịch có bị tắt, hết ngân sách, ' +
                 'hoặc hạ giá thầu không.'};
  return {cls:'', tag:'Chưa rõ nguyên nhân',
          text:'Doanh số giảm ' + p(gmv) + ' nhưng hiển thị, tỉ lệ bấm, tỉ lệ mua và chi phí ' +
               'đều không đổi rõ rệt — khả năng nằm ngoài quảng cáo: hết hàng, đổi giá, hoặc mùa vụ.'};
}

/* ============================================================
   KHUNG GIỜ MUA HÀNG (orderstats)

   Một bản ghi cho mỗi gian hàng mỗi tháng, và nó là bản ĐÃ CỘNG SẴN chứ
   không phải dữ liệu thô. Tệp đơn hàng tháng 5 có 17.050 dòng cho một
   tháng một shop — giữ nguyên thì vài tháng là đầy chỗ chứa của trình
   duyệt, mà cũng chẳng để làm gì: câu hỏi cần trả lời chỉ là "giờ nào
   đông", không phải "đơn số 2605017SJCW7YM đặt lúc mấy giờ".
   ============================================================ */
const orderstats   = () => alive(db.orderstats);
const ostatsOfShop = shopId => shopId ? orderstats().filter(o => o.shopId === shopId) : orderstats();
const ostatMonths  = shopId => Array.from(new Set(ostatsOfShop(shopId).map(o => o.ym)))
                                    .sort().reverse();
const ostatOf = (ym, shopId) => ostatsOfShop(shopId).filter(o => o.ym === ym);

/* Gộp nhiều shop lại thành một bản để vẽ. Cộng theo từng giờ, từng thứ; phần
   sản phẩm gộp theo tên rồi lấy lại top. */
function ostatSum(list){
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const t = {ym:list[0].ym, shopId:'', from:'', to:'', orders:0, units:0, gmv:0,
             huyOrders:0, huyGmv:0, spTong:0,
             gio: Array.from({length:24}, () => ({orders:0, units:0, gmv:0, huy:0})),
             thu: Array.from({length:7},  () => ({orders:0, gmv:0})), sp: []};
  const sp = {};
  list.forEach(o => {
    ['orders','units','gmv','huyOrders','huyGmv','spTong'].forEach(f => t[f] += o[f] || 0);
    if (!t.from || (o.from && o.from < t.from)) t.from = o.from;
    if (!t.to   || (o.to   && o.to   > t.to))   t.to   = o.to;
    o.gio.forEach((g, h) => { t.gio[h].orders += g.orders; t.gio[h].units += g.units;
                              t.gio[h].gmv += g.gmv; t.gio[h].huy += g.huy; });
    o.thu.forEach((d, i) => { t.thu[i].orders += d.orders; t.thu[i].gmv += d.gmv; });
    o.sp.forEach(x => {
      if (!sp[x.name]) sp[x.name] = {name:x.name, sku:x.sku, units:0, gmv:0, gio:new Array(24).fill(0)};
      sp[x.name].units += x.units; sp[x.name].gmv += x.gmv;
      x.gio.forEach((v, h) => sp[x.name].gio[h] += v);
    });
  });
  t.sp = Object.values(sp).sort((a,b) => b.gmv - a.gmv).slice(0, 25);
  return t;
}

/* Khung giờ vàng: gom các giờ nhiều đơn nhất cho tới khi đủ `phan` phần trăm
   tổng đơn. Trả về mảng giờ đã xếp lại theo thứ tự trong ngày, vì "21h, 22h,
   0h" đọc dễ hơn "0h, 21h, 22h" khi ba giờ đó dính liền nhau qua nửa đêm. */
function ostatPeak(o, phan){
  const tong = o.gio.reduce((s, g) => s + g.orders, 0);
  if (!tong) return {gio:[], phan:0, tong:0};
  const xep = o.gio.map((g, h) => ({h, n:g.orders})).sort((a,b) => b.n - a.n);
  const lay = [];
  let cum = 0;
  for (const x of xep){
    if (cum >= tong * (phan || 0.3) && lay.length >= 3) break;
    lay.push(x); cum += x.n;
  }
  return {gio: lay.map(x => x.h).sort((a,b) => a - b), phan: cum / tong * 100, tong};
}
const gioLabel = h => String(h).padStart(2,'0') + 'h';
const THU_VI = ['Chủ nhật','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'];
const THU_NGAN = ['CN','T2','T3','T4','T5','T6','T7'];

/* Tháng đơn hàng gần nhất chưa nạp. Chỉ nhắc shop đã từng nạp. */
function ostatMissingShops(){
  const truoc = shiftMonth(thisMonth(), -1);
  if (+today().slice(8,10) < 3) return [];
  return adcampShopIds().filter(id => {
    const co = ostatMonths(id);
    return co.length && !co.includes(truoc);
  }).map(id => ({shopId:id, ym:truoc}));
}

/* Dọn dữ liệu ngày quá cũ. Giữ tất thì 157 chiến dịch × 365 ngày × mấy shop
   sẽ vượt sức chứa của trình duyệt — và nó vượt một cách im lặng, đúng lúc
   bạn đang nạp file chứ không phải lúc đang rảnh. Bản ghi tháng vẫn giữ mãi,
   nên bỏ chi tiết ngày cũ không mất phần lịch sử. */
/* Bản ghi "hôm nay, chụp giữa ngày" của một shop — nếu có. */
function adNowOf(shopId){
  const hom = today();
  const list = adDaysIn(hom, shopId);
  if (!list.length) return null;
  /* Giờ chụp: lấy mốc muộn nhất trong các dòng của hôm nay. Nạp lại lúc 16h
     thì mọi dòng đều mang atHour 16, nên lấy max là đúng mốc gần nhất. */
  const gio = Math.max(...list.map(x => x.atHour));
  return {date: hom, list, atHour: gio, partial: list.some(x => x.partial)};
}

/* Shop nào chưa nạp file của hôm qua. Chỉ nhắc shop ĐÃ từng nạp file ngày —
   shop chưa dùng tới nếp làm việc này thì nhắc mỗi sáng là phiền vô ích. */
function adDayMissingShops(){
  const hom = addDays(today(), -1);
  return adcampShopIds().filter(id => {
    const co = adDayDates(id);
    return co.length && !co.includes(hom);
  }).map(id => ({shopId: id, date: hom, cuoi: adDayDates(id)[0]}));
}

function pruneAdDays(){
  const R = db.settings.adRules || DEFAULT_AD_RULES;
  const giu = Math.max(7, +R.dayKeep || 45);
  const moc = addDays(today(), -giu);
  let n = 0;
  db.addays.forEach(c => {
    if (!c.deleted && c.date < moc){ c.deleted = true; stamp(c); n++; }
  });
  return n;
}
function periodLabel(w){
  if (w.label) return w.label;
  const d = periodDays(w);
  if (d === 7 && mondayOf(w.from) === w.from) return weekLabel(w.from);
  return d + ' ngày';
}
const periodRange = w => fmtShort(w.from) + '–' + fmtShort(w.to);

/* mọi kỳ đã có số liệu, mới nhất trước */
function allPeriodStarts(){
  return Array.from(new Set(adperiods().map(w => w.from))).sort().reverse();
}
/* Gộp mọi sản phẩm theo tuần để vẽ biểu đồ tổng ở Tổng quan.
   Một kỳ dài hơn 7 ngày được chia đều ra từng tuần nó phủ, nếu không thì
   một kỳ 30 ngày sẽ dựng lên một cột khổng lồ cạnh các cột tuần. */
function weeklyRollup(){
  const map = {};
  adperiods().forEach(w => {
    const days = periodDays(w);
    for (let i = 0; i < days; i++){
      const wk = mondayOf(addDays(w.from, i));
      const t = map[wk] = map[wk] || {impressions:0, clicks:0, orders:0, cost:0, gmv:0};
      t.impressions += (w.impressions||0)/days; t.clicks += (w.clicks||0)/days;
      t.orders += (w.orders||0)/days; t.cost += (w.cost||0)/days; t.gmv += (w.gmv||0)/days;
    }
  });
  return Object.keys(map).sort().map(wk => Object.assign({week:wk}, adMetrics(map[wk])));
}

const chgPct = (a, b) => (a == null || b == null || !b) ? null : (a - b) / b * 100;

/* Hai kỳ đo phủ lên nhau thì mọi phép cộng đếm hai lần cùng một đồng tiền.
   Rất dễ xảy ra khi vừa nhập đều theo tuần vừa đo theo mốc 7/14/30 ngày kể
   từ lúc đổi quảng cáo. App không tự sửa — chỉ chỉ ra để bạn quyết. */
const overlaps = (a, b) => a.from <= b.to && b.from <= a.to;
function overlappingPeriods(pid){
  const ws = periodsOf(pid);
  const out = [];
  for (let i = 0; i < ws.length; i++)
    for (let j = i+1; j < ws.length; j++)
      if (overlaps(ws[i], ws[j])) out.push([ws[i], ws[j]]);
  return out;
}
/* các kỳ đang phủ lên một khoảng ngày — dùng khi thêm kỳ mới */
function periodsCovering(pid, from, to, exceptId){
  return periodsOf(pid).filter(w => w.id !== exceptId && overlaps(w, {from, to}));
}

/* xu hướng của một sản phẩm: kỳ gần nhất so với kỳ liền trước */
function adTrend(productId){
  const ws = periodsOf(productId);
  if (!ws.length) return null;
  const last = ws[ws.length-1], before = ws.length > 1 ? ws[ws.length-2] : null;
  const cur = adMetrics(last), prev = before ? adMetrics(before) : null;
  return {
    period: last, prevPeriod: before, cur, prev,
    d: prev ? {
      roas: chgPct(cur.roas, prev.roas), ctr: chgPct(cur.ctr, prev.ctr),
      cvr: chgPct(cur.cvr, prev.cvr), cost: chgPct(cur.cost, prev.cost),
      gmv: chgPct(cur.gmv, prev.gmv), cpo: chgPct(cur.cpo, prev.cpo)
    } : null
  };
}

/* ============================================================
   VÒNG LẶP TỐI ƯU QUẢNG CÁO
   Ghi hành động → hẹn ngày xem lại → đo → đánh giá → hành động tiếp.
   ============================================================ */
const actionsOf = pid => actions().filter(a => a.productId === pid)
                                  .sort((a,b) => b.date.localeCompare(a.date));
/* hành động đang chờ tới hạn đánh giá */
const openActions = () => actions().filter(a => !a.done && a.reviewAt);

/* Mọi hành động của một sản phẩm còn đang chờ đo kết quả, đến hạn sớm nhất lên trước.
   Chạy nhiều thử nghiệm song song là chuyện bình thường, nên chỗ nào cũng phải
   xem được cả danh sách chứ không chỉ mỗi cái gần nhất. */
const openActionsOf = pid => actionsOf(pid).filter(a => !a.done && a.reviewAt)
                                           .sort((a,b) => a.reviewAt.localeCompare(b.reviewAt));

/* Một hành động đang chờ thì đang ở khúc nào: còn sớm · tới hạn · quá hạn */
function actionState(a){
  const d = dayDiff(a.reviewAt);
  const key = d < -3 ? 'overdue' : d <= 0 ? 'due' : 'waiting';
  return {...TRACK[key], key, action: a, days: d};
}

/* Tình trạng theo dõi của một sản phẩm — suy ra, không phải tự khai.
   Lấy hành động gấp nhất làm đại diện cho cả sản phẩm. */
function trackState(pid){
  const p = productOf(pid);
  if (!p || p.archived) return {...TRACK.none, key:'none'};
  const open = openActionsOf(pid);
  if (!open.length){
    return periodsOf(pid).length ? {...TRACK.idle, key:'idle'} : {...TRACK.none, key:'none'};
  }
  return {...actionState(open[0]), open};
}

/* So sánh một kỳ với kỳ ngay trước nó, và tự đưa ra nhận xét.
   Nhận xét chỉ là gợi ý — người dùng vẫn có ô tự chấm, vì con số không
   biết tuần đó có sale sàn hay hết hàng giữa chừng. */
function judgePeriod(w){
  const list = periodsOf(w.productId);
  const i = list.findIndex(x => x.id === w.id);
  const prev = i > 0 ? list[i-1] : null;
  const cur = adMetrics(w);
  if (!prev) return {cur, prev:null, d:null, suggest:'', text:'Kỳ đầu tiên — chưa có gì để so.'};

  const pm = adMetrics(prev);
  const d = {
    roas: chgPct(cur.roas, pm.roas), ctr: chgPct(cur.ctr, pm.ctr),
    cvr: chgPct(cur.cvr, pm.cvr), cost: chgPct(cur.cost, pm.cost),
    gmv: chgPct(cur.gmv, pm.gmv), cpo: chgPct(cur.cpo, pm.cpo)
  };
  /* ROAS là thước đo cuối cùng: tiền bỏ ra đổi được bao nhiêu doanh thu */
  const r = d.roas;
  const suggest = r == null ? '' : r >= 10 ? 'better' : r <= -10 ? 'worse' : 'same';

  /* Chỉ ra chỗ hỏng nằm ở đâu trong phễu: không ai bấm, hay bấm mà không mua */
  const why = [];
  /* "CTR giảm 20%: 5,00% → 4,00%" — % là so với mức cũ, hai mốc để thấy đó là 1 điểm phần trăm */
  const moc = (k, nhan) => nhan + ' ' + Math.round(Math.abs(d[k])) + '%: ' + pctText(pm[k], 2) + ' → ' + pctText(cur[k], 2);
  if (d.ctr != null && d.ctr <= -10) why.push('ít người bấm vào hơn (' + moc('ctr', 'CTR giảm') + ')');
  if (d.ctr != null && d.ctr >= 10)  why.push('nhiều người bấm hơn (' + moc('ctr', 'CTR tăng') + ')');
  if (d.cvr != null && d.cvr <= -10) why.push('bấm vào nhưng ít mua hơn (' + moc('cvr', 'CVR giảm') + ')');
  if (d.cvr != null && d.cvr >= 10)  why.push('tỉ lệ chốt đơn tốt hơn (' + moc('cvr', 'CVR tăng') + ')');

  const head = suggest === 'better' ? 'Tốt lên: ROAS tăng ' + Math.round(r) + '%'
             : suggest === 'worse'  ? 'Xấu đi: ROAS giảm ' + Math.round(-r) + '%'
             : r == null            ? 'Chưa đủ số để so ROAS'
             : 'Gần như không đổi (ROAS lệch ' + Math.round(Math.abs(r)) + '%)';
  return {cur, prev: pm, prevPeriod: prev, d, suggest,
          text: head + (why.length ? ' — ' + why.join(', ') + '.' : '.')};
}

/* ============================================================
   CẢI THIỆN SẢN PHẨM — phễu, chẩn đoán, nguồn doanh thu
   ============================================================ */

/* Mọi tỉ lệ tính lại từ số gốc. Mẫu số của từng tỉ lệ đã đối chiếu với
   file "Hiệu suất sản phẩm" Shopee xuất ra, khớp tới hai chữ số thập phân —
   để bạn mở bảng của sàn ra so được, không phải tin app suông. */
function spMetrics(w){
  const g = f => w[f] || 0;
  const imp = g('imp'), clk = g('clicks'), uimp = g('uimp'), uclk = g('uclicks');
  const visits = g('visits'), carts = g('carts'), buyers = g('buyers');
  const orders = g('orders'), gmv = w.gmv || 0;
  const cBuyers = g('cBuyers'), cGmv = w.cGmv || 0, cOrders = g('cOrders');
  /* Vào trang gần bằng lượt-nhấp-duy-nhất. Chưa nhập số vào trang thì dùng
     lượt nhấp duy nhất thay, còn hơn để cả phễu trống. */
  const vis = visits || uclk;
  return {
    imp, clicks: clk, uimp, uclicks: uclk, visits, views: g('views'),
    carts, buyers, orders, items: g('items'), gmv,
    cBuyers, cOrders, cGmv, likes: g('likes'),

    /* Lượt hiển thị: cột "Lượt hiển thị sản phẩm". Lùi về số duy nhất chỉ khi
       tuần đó không có số thô (nhập tay thiếu), để phễu không trống hẳn. */
    impV: imp || uimp,
    /* CTR: đúng con số Shopee in ra — lượt nhấp / lượt hiển thị. */
    ctr: (imp || uimp) ? (clk || uclk) / (imp || uimp) * 100 : null,
    /* Bản tính theo lượt duy nhất, giữ lại để đối chiếu khi cần. */
    uctr: uimp ? uclk / uimp * 100 : null,

    cartCr:  vis ? carts / vis * 100 : null,
    orderCr: vis ? buyers / vis * 100 : null,
    cartToOrder: carts ? buyers / carts * 100 : null,
    confirmR: buyers ? cBuyers / buyers * 100 : null,
    bounceR: vis ? g('bounce') / vis * 100 : null,
    aov:  orders ? gmv / orders : null,

    /* CVR — tỉ lệ chuyển đổi THẬT: người mua có đơn ĐÃ XÁC NHẬN trên lượt truy
       cập. Cố ý không dùng đơn "đã đặt": đơn đặt rồi huỷ không phải doanh thu,
       và tỉ lệ tính trên đơn đã đặt luôn đẹp hơn thực tế khoảng một phần mười. */
    cvr: vis ? cBuyers / vis * 100 : null,

    /* gộp cả phễu vào một số: 1000 lần được nhìn thấy ra mấy đồng */
    rpm:  (imp || uimp) ? gmv / (imp || uimp) * 1000 : null
  };
}
/* Cộng nhiều tuần rồi mới tính tỉ lệ. Cộng trung bình các tỉ lệ là sai —
   một tuần 56 lượt hiển thị sẽ có trọng số bằng một tuần 3.338 lượt. */
function spSum(list){
  const t = {gmv:0, cGmv:0};
  SP_COUNTS.forEach(f => t[f] = 0);
  const ch = {card:0, live:0, video:0, affiliate:0};
  const src = {search:0, rec:0, shop:0, cart:0, promo:0, other:0};
  list.forEach(w => {
    SP_COUNTS.forEach(f => t[f] += w[f] || 0);
    t.gmv += w.gmv || 0; t.cGmv += w.cGmv || 0;
    Object.keys(ch).forEach(k => ch[k] += (w.ch || {})[k] || 0);
    Object.keys(src).forEach(k => src[k] += (w.src || {})[k] || 0);
  });
  const m = spMetrics(t);
  m.ch = ch; m.src = src; m.n = list.length;
  return m;
}

const spWeeks     = () => alive(db.spweeks);
const spWeeksOf   = pid => spWeeks().filter(w => w.productId === pid)
                                   .sort((a,b) => a.from.localeCompare(b.from));
const spLastWeek  = pid => { const l = spWeeksOf(pid); return l.length ? l[l.length-1] : null; };
/* Sản phẩm đã nạp số liệu Shopee ít nhất một tuần, còn đang bán */
const spProducts  = () => products().filter(p => !p.archived && spWeeksOf(p.id).length);

/* ---- Hai tuần có thật sự liền nhau không ----
   Bỏ lỡ một tuần nạp số liệu là chuyện sẽ xảy ra: bận, nghỉ lễ, quên. Vấn đề
   là khi đó tuần 03/08 và tuần 24/08 nằm cạnh nhau trong danh sách, và mọi
   phép so đều ngầm coi chúng là liền kề — "tụt 23% so với tuần trước" trong
   khi thật ra là tụt sau ba tuần, có thể vì bất cứ chuyện gì trong hai tuần
   không ai nhìn. Trả về số ngày trống ở giữa; 0 nghĩa là liền nhau thật. */
function weekGap(a, b){
  if (!a || !b) return null;
  return Math.max(0, Math.round(
    (new Date(b.from + 'T00:00:00') - new Date(a.to + 'T00:00:00')) / 86400000) - 1);
}
/* Những khoảng bị hụt trong cả chuỗi tuần của một sản phẩm */
function spGaps(pid){
  const ws = spWeeksOf(pid);
  const out = [];
  for (let i = 1; i < ws.length; i++){
    const g = weekGap(ws[i-1], ws[i]);
    if (g > 0) out.push({from: ws[i-1], to: ws[i], days: g, weeks: Math.round(g / 7)});
  }
  return out;
}

/* Tuần gần nhất so với tuần liền trước — "tôi đang tốt lên hay xấu đi" */
function spTrend(pid){
  const ws = spWeeksOf(pid);
  if (!ws.length) return null;
  const last = ws[ws.length-1], before = ws.length > 1 ? ws[ws.length-2] : null;
  const cur = spMetrics(last), prev = before ? spMetrics(before) : null;
  const keys = ['impV','ctr','cartCr','cartToOrder','confirmR','cvr','gmv','rpm','aov','orderCr'];
  const d = {};
  if (prev) keys.forEach(k => d[k] = chgPct(cur[k], prev[k]));
  return {week:last, prevWeek:before, cur, prev, d: prev ? d : null,
          gap: weekGap(before, last)};
}

/* ---- nguồn doanh thu ----
   Câu hỏi thật đằng sau: sửa cái gì thì ăn vào đâu. Đổi tiêu đề chỉ ăn vào
   Tìm kiếm; book KOC chỉ ăn vào Tiếp thị liên kết. Không biết doanh thu đang
   nằm ở kênh nào thì mọi hành động đều là đoán. */
function spChannelMix(w){
  const ch = w.ch || {};
  const tot = SP_CHANNELS.reduce((s,c) => s + (ch[c.id] || 0), 0);
  return {
    total: tot,
    list: SP_CHANNELS.map(c => ({...c, gmv: ch[c.id] || 0,
                                 share: tot ? (ch[c.id] || 0) / tot * 100 : null}))
                     .sort((a,b) => b.gmv - a.gmv)
  };
}
function spSourceMix(w){
  const src = w.src || {};
  const tot = SP_SOURCES.reduce((s,c) => s + (src[c.id] || 0), 0);
  return {
    total: tot,
    list: SP_SOURCES.map(c => ({...c, gmv: src[c.id] || 0,
                                share: tot ? (src[c.id] || 0) / tot * 100 : null}))
                    .filter(c => c.gmv > 0).sort((a,b) => b.gmv - a.gmv)
  };
}
/* Nguồn doanh thu lớn nhất, tính xuyên qua cả hai tầng: nếu tiền vào chủ yếu
   qua Thẻ sản phẩm thì đi tiếp vào trong xem là Tìm kiếm hay Đề xuất. */
function spMainSource(w){
  const cm = spChannelMix(w);
  const top = cm.list[0];
  if (!top || !top.gmv) return null;
  if (top.id !== 'card') return {label: top.label, gmv: top.gmv, share: top.share, deep: false};
  const sm = spSourceMix(w);
  const s = sm.list[0];
  if (!s || !s.gmv) return {label: top.label, gmv: top.gmv, share: top.share, deep: false};
  return {label: top.label + ' → ' + s.label, gmv: s.gmv,
          share: cm.total ? s.gmv / cm.total * 100 : null, deep: true, hint: s.hint};
}

/* ---- Khoá một sản phẩm với đúng một sản phẩm trên Shopee ----
   Nạp nhầm số liệu của sản phẩm A vào sản phẩm B là kiểu hỏng tệ nhất có thể
   xảy ra ở đây: không có gì báo, biểu đồ vẫn liền mạch, và mọi kết luận rút ra
   sau đó đều sai. Nên lần nạp đầu app ghi lại tên + mã sản phẩm trên Shopee,
   rồi những lần sau đối chiếu lại cả hai.

   Mã sản phẩm là thứ Shopee không đổi, nên nó là bằng chứng chính. Tên thì bạn
   sửa lúc nào cũng được, nên tên lệch chỉ là cảnh báo — kèm lời mời cập nhật
   lại tên đã ghi, chứ không chặn. */
function spMatch(p, row){
  const sku  = String((row && row.sku)  || '').trim();
  const name = String((row && row.name) || '').trim();
  const gSku = String(p.shopeeSku || p.sku || '').trim();
  const gName = String(p.shopeeName || p.name || '').trim();

  if (!gSku && !p.shopeeName)
    return {ok:true, level:'new', text:'lần đầu — sẽ khoá theo tên và mã này'};

  if (gSku && sku && gSku !== sku)
    return {ok:false, level:'block',
            text:'mã khác nhau: đã khoá ' + gSku + ', file là ' + sku};

  if (!sku && gSku)
    return {ok:false, level:'block', text:'file không có mã sản phẩm để đối chiếu'};

  const tenKhop = norm(gName) === norm(name);
  if (gSku && sku && gSku === sku)
    return tenKhop
      ? {ok:true, level:'ok', text:'khớp cả tên và mã ' + sku}
      : {ok:true, level:'warn', rename:name,
         text:'mã khớp (' + sku + ') nhưng tên trên Shopee đã đổi'};

  return tenKhop
    ? {ok:true, level:'ok', text:'khớp tên (chưa có mã để đối chiếu)'}
    : {ok:false, level:'block', text:'tên khác nhau và không có mã để đối chiếu'};
}

/* ---- Đến hẹn nạp số liệu tuần mới ----
   Cả vòng lặp cải thiện đứng trên một giả định: bạn nạp số liệu đều đặn. Mà
   không có gì nhắc thì việc đó sẽ trôi — và nó trôi lặng lẽ, vì màn hình vẫn
   đầy số liệu cũ trông rất bình thường. Đây là thứ duy nhất trong app nhắc
   bạn làm một việc mà app không tự làm được.

   Hạn = ngày cuối tuần gần nhất + spStale (mặc định 10 ngày, tức là tuần kế
   tiếp đã kết thúc được ba ngày). Nạp xong thì hạn tự đẩy đi, không cần bấm
   gì cả. Không nhắc sản phẩm đang tạm dừng hoặc cân nhắc bỏ — bạn đã quyết
   không theo dõi nó nữa thì nhắc chỉ là làm phiền.

   🔕 Thôi nhắc: spThoiNhac giữ ngày cuối của tuần đã nạp lúc bấm. Nạp thêm tuần mới
   hơn thì tự nhắc lại — đã quay lại nạp tức là đang theo dõi tiếp. */
const spDaThoi = p => { const ws = spWeeksOf(p.id); return !!(p.spThoiNhac && ws.length && ws[ws.length - 1].to <= p.spThoiNhac); };
function spDueImport(){
  const A = db.settings.alerts;
  const n = Math.max(1, +A.spStale || 10);
  return products().filter(p => {
    if (p.archived || ['paused','drop'].includes(p.spStatus) || spDaThoi(p)) return false;
    return spWeeksOf(p.id).length > 0;
  }).map(p => {
    const ws = spWeeksOf(p.id);
    const cuoi = ws[ws.length - 1];
    /* Hoãn tay được: có tuần bạn thật sự không định nạp. */
    const han = (p.spSnoozeUntil && p.spSnoozeUntil > addDays(cuoi.to, n))
      ? p.spSnoozeUntil : addDays(cuoi.to, n);
    return {product: p, lastWeek: cuoi, due: han, days: dayDiff(han),
            since: -dayDiff(cuoi.to)};
  }).sort((a,b) => a.due.localeCompare(b.due));
}

/* Việc kế tiếp của một sản phẩm — dùng để đếm ngược trên thẻ */
function nextImpact(pid){
  return openImpactsOf(pid)[0] || null;
}

/* Tuần gần nhất CÓ số liệu kênh. Không phải tuần nào cũng có: Shopee chỉ
   tách kênh khi bạn xuất riêng một sản phẩm, nên tuần nào bạn xuất cả shop
   là tuần đó trống phần kênh. Lấy tuần gần nhất có số còn hơn là để cả khối
   "doanh thu đến từ đâu" biến mất rồi tuần sau lại hiện ra. */
function spChannelWeek(pid){
  const ws = spWeeksOf(pid);
  for (let i = ws.length - 1; i >= 0; i--){
    const ch = ws[i].ch || {};
    if (SP_CHANNELS.some(c => (ch[c.id] || 0) > 0)) return ws[i];
  }
  return null;
}

/* ---- mốc so sánh: chính các sản phẩm khác CỦA BẠN ----
   Cố ý không dùng "chuẩn ngành". Tôi không biết ngành hàng của bạn, và một
   con số bịa ra sẽ khiến bạn đi sửa thứ không cần sửa. Trung vị chính kho
   sản phẩm của bạn thì luôn đúng ngữ cảnh — cùng shop, cùng tệp khách.

   So CÙNG MỘT TUẦN nếu sản phẩm kia cũng có tuần đó. Lấy tuần gần nhất của
   mỗi bên rồi so với nhau là so tuần 33 của cái này với tuần 31 của cái kia:
   sàn có sale, mùa vụ, đối thủ hạ giá — tuần nào cũng khác tuần nào, nên
   chênh lệch đo được sẽ phần lớn là chênh lệch của thời gian, không phải của
   sản phẩm. Bên nào không có tuần đó thì mới lùi về tuần gần nhất của nó. */
function spBenchmark(exceptId, from){
  let sameWeek = 0, boQua = 0;
  const rows = spProducts().filter(p => p.id !== exceptId).map(p => {
    /* Tuần bất thường không được làm mốc cho ai cả: một tuần sale của sản
       phẩm khác mà thành trung vị thì mọi sản phẩm còn lại đều "yếu". */
    const ws = spWeeksOf(p.id).filter(w => !spOdd(w));
    if (!ws.length){ boQua++; return null; }
    const hit = from ? ws.find(w => w.from === from) : null;
    if (hit) sameWeek++;
    return spMetrics(hit || ws[ws.length - 1]);
  }).filter(Boolean);
  const med = {};
  SP_STAGES.forEach(s => {
    const key = s.key === 'imp' ? 'impV' : s.key;
    med[s.id] = median(rows.map(r => r[key]));
  });
  return {n: rows.length, sameWeek, boQua, med, enough: rows.length >= 2};
}

/* ---- chẩn đoán một sản phẩm ----
   Trả về từng khúc phễu kèm hai câu trả lời khác nhau, vì chúng dùng cho
   hai việc khác nhau:

     yếu   — so với các sản phẩm khác của bạn (cần ≥3 sản phẩm mới có nghĩa)
     tụt   — so với chính nó tuần trước (chỉ cần 2 tuần là dùng được)

   Có cả hai vì lúc mới bắt đầu bạn chỉ có một sản phẩm, mốc so sánh chưa
   tồn tại — nhưng "tuần này tụt so với tuần trước" thì luôn dùng được ngay.

   `gain` là ước lượng thô: nếu khúc này lên tới mức trung vị thì tuần này
   thêm bao nhiêu doanh thu. Giả định các khúc sau không đổi — không đúng
   tuyệt đối, nhưng đủ để xếp thứ tự nên sửa cái nào trước, mà đó mới là
   việc cần. Chỗ nào số bé quá thì bỏ ra chứ không tính, vì 56 lượt hiển
   thị thì mọi tỉ lệ đều là nhiễu. */
const SP_MIN_IMP = 300;      // dưới mức này thì tỉ lệ chưa đáng tin
const SP_MIN_VISIT = 20;

function spDiagnose(pid){
  const w = spLastWeek(pid);
  if (!w) return null;
  const cur = spMetrics(w);
  const tr = spTrend(pid);
  const bm = spBenchmark(pid, w.from);
  const thoImp = (cur.impV || 0) < SP_MIN_IMP;
  const thoVisit = (cur.visits || cur.uclicks || 0) < SP_MIN_VISIT;

  const stages = SP_STAGES.map(s => {
    const key = s.key === 'imp' ? 'impV' : s.key;
    const v = cur[key];
    const med = bm.med[s.id];
    /* khúc hiển thị chỉ cần đủ tuần để so; các khúc tỉ lệ cần đủ mẫu */
    const dungDuoc = v != null && isFinite(v) && v > 0 &&
      (s.id === 'imp' ? true : (!thoImp && !thoVisit));
    const soVoiMoc = (dungDuoc && bm.enough && med != null && med > 0) ? v / med : null;
    const doiTuanTruoc = tr && tr.d ? tr.d[key] : null;
    /* doanh thu tăng thêm nếu khúc này lên tới trung vị */
    let gain = null;
    if (soVoiMoc != null && soVoiMoc < 1 && cur.gmv > 0)
      gain = cur.gmv * (Math.min(med / v, 3) - 1);
    return {
      stage: s, value: v, med, ratio: soVoiMoc, delta: doiTuanTruoc, gain,
      /* mức tuần trước — để chip ghi được cả số điểm phần trăm (rateChip) */
      prev: tr && tr.prev ? tr.prev[key] : null,
      usable: dungDuoc,
      /* Dưới trung vị 15% mới gọi là yếu. Với 4 sản phẩm thì hai cái nằm dưới
         trung vị là chuyện đương nhiên, nên gắn cờ ngay khi dưới mốc sẽ tô đỏ
         nửa kho mỗi tuần — tô đỏ mọi thứ là không tô gì cả. Thứ tự nên sửa
         cái nào trước vẫn do `gain` quyết, cờ này chỉ để đập vào mắt. */
      weak: soVoiMoc != null && soVoiMoc < 0.85,
      dropped: doiTuanTruoc != null && doiTuanTruoc <= -10
    };
  });

  /* Khúc đáng sửa nhất: dưới mốc nhiều nhất, ưu tiên chỗ hứa nhiều tiền nhất.
     Dưới mốc 3% trở xuống thì không tính là "khúc thấp nhất". Chênh 24,97% với
     25,00% là nhiễu, nhưng in ra thành một dòng chẩn đoán thì đọc y như một
     phát hiện — rồi bạn đi sửa một thứ vốn không hỏng. */
  const duoiMoc = stages.filter(x => x.ratio != null && x.ratio < 0.97);
  const yeu = duoiMoc.filter(x => x.weak).sort((a,b) => (b.gain || 0) - (a.gain || 0));
  /* "Tụt so với tuần trước" mất hết ý nghĩa khi một trong hai tuần bất
     thường — tụt 40% sau một tuần sale sàn không phải là một phát hiện. */
  const batThuong = spOdd(w) || (tr && tr.prevWeek && spOdd(tr.prevWeek));
  const tut = batThuong ? [] : stages.filter(x => x.dropped && x.usable)
                    .sort((a,b) => (a.delta || 0) - (b.delta || 0));

  /* Tổng tiền đang rơi: NHÂN các khúc lại, không cộng.
     Phễu là phép nhân — CTR thấp 20% và tỉ lệ thêm giỏ thấp 20% thì doanh thu
     mất 36%, không phải 40%. Cộng lại là kê khống, và kê khống ở đúng con số
     người ta dùng để quyết định làm gì trước. Chặn ở 5 lần cho khỏi ra những
     con số hoang đường khi một khúc gần bằng 0. */
  let heSo = 1;
  duoiMoc.forEach(x => { if (x.med > 0 && x.value > 0) heSo *= Math.min(x.med / x.value, 3); });
  const gain = cur.gmv > 0 && heSo > 1 ? cur.gmv * (Math.min(heSo, 5) - 1) : 0;

  return {
    week: w, cur, trend: tr, bm, stages,
    weakest: yeu[0] || duoiMoc.sort((a,b) => (b.gain || 0) - (a.gain || 0))[0] || null,
    flagged: !!yeu.length,
    dropping: tut[0] || null,
    gain,
    thin: thoImp || thoVisit,
    /* >0 nghĩa là "tuần trước" thật ra cách xa mấy tuần — mọi kết luận về
       xu hướng phải nói kèm điều đó, không thì nó là lời nói dối gọn gàng. */
    gap: tr ? tr.gap : null,
    gaps: spGaps(pid),
    odd: spOdd(w) ? w : null,
    oddPrev: tr && tr.prevWeek && spOdd(tr.prevWeek) ? tr.prevWeek : null,
    /* Nguồn doanh thu lấy từ tuần gần nhất CÓ số liệu kênh, không nhất thiết
       là tuần gần nhất — xem spChannelWeek(). */
    chWeek: spChannelWeek(pid),
    main: (() => { const cw = spChannelWeek(pid); return cw ? spMainSource(cw) : null; })()
  };
}

/* Xếp mọi sản phẩm theo "sửa cái này thì được nhiều nhất".
   Đây là câu trả lời cho "tìm sản phẩm yếu cần tối ưu": không phải sản phẩm
   có tỉ lệ tệ nhất — mà sản phẩm có nhiều tiền đang rơi ra nhất. Một sản
   phẩm CTR 2% với 200 lượt hiển thị không đáng một buổi chiều của bạn. */
function spRanking(){
  return spProducts().map(p => {
    const d = spDiagnose(p.id);
    return {product: p, d};
  }).filter(x => x.d)
    .sort((a,b) => {
      /* có tiền để giành thì xếp theo tiền; không thì đẩy chỗ đang tụt lên */
      const ga = a.d.gain || 0, gb = b.d.gain || 0;
      if (gb !== ga) return gb - ga;
      const da = a.d.dropping ? a.d.dropping.delta : 0;
      const db_ = b.d.dropping ? b.d.dropping.delta : 0;
      return (da || 0) - (db_ || 0);
    });
}

/* ============================================================
   NHẬT KÝ CẢI THIỆN — ghi hành động, 7 ngày sau đo lại

   Điểm khác biệt với một cuốn sổ tay: mỗi hành động khai sẵn nó nhắm vào
   khúc phễu nào. Nên lúc đo, app không nói "doanh thu tăng 12%" (câu đó
   không cho bạn biết gì) mà nói "bạn đổi ảnh bìa để kéo CTR; CTR đi từ
   6,55% lên 8,10%" — rồi mới nói doanh thu.
   ============================================================ */
const impacts       = () => alive(db.impacts);
const impactsOf     = pid => impacts().filter(x => x.productId === pid)
                                      .sort((a,b) => b.date.localeCompare(a.date));
const openImpacts   = () => impacts().filter(x => !x.done && x.reviewAt);
const openImpactsOf = pid => impactsOf(pid).filter(x => !x.done && x.reviewAt)
                                           .sort((a,b) => a.reviewAt.localeCompare(b.reviewAt));
const impactOf      = id => impacts().find(x => x.id === id) || null;

/* Ghép tuần TRƯỚC và tuần SAU một hành động.
   Luật: tuần mốc là tuần cuối cùng kết thúc TRƯỚC ngày làm; tuần kết quả là
   tuần đầu tiên bắt đầu TỪ ngày làm trở đi. Một tuần đang chạy dở mà hành
   động rơi vào giữa thì bị bỏ qua cả hai bên — nửa tuần cũ nửa tuần mới
   trộn vào nhau thì so cái gì cũng vô nghĩa. */
function impactWeeks(im){
  const ws = spWeeksOf(im.productId);
  const base = ws.filter(w => w.to < im.date).pop() || null;
  const after = ws.find(w => w.from >= im.date) || null;
  const cach = n => n == null ? null : Math.max(0, n);
  return {
    base, after,
    straddling: ws.find(w => w.from < im.date && w.to >= im.date) || null,
    /* Bao nhiêu ngày trống giữa tuần mốc và ngày làm, giữa ngày làm và tuần đo.
       Đo một thay đổi bằng một tuần cách nó hai tuần thì con số đo được là của
       hai tuần đó, không phải của thay đổi. */
    hutTruoc: base ? cach(Math.round(
      (new Date(im.date + 'T00:00:00') - new Date(base.to + 'T00:00:00')) / 86400000) - 1) : null,
    hutSau: after ? cach(Math.round(
      (new Date(after.from + 'T00:00:00') - new Date(im.date + 'T00:00:00')) / 86400000)) : null
  };
}
/* Kết quả thật của một hành động. null nghĩa là chưa đủ tuần để nói gì. */
function impactResult(im){
  const {base, after, straddling, hutTruoc, hutSau} = impactWeeks(im);
  if (!base || !after) return {base, after, straddling, hutTruoc, hutSau, ready:false};
  const b = spMetrics(base), a = spMetrics(after);
  const st0 = im.metric ? SP_STAGE[im.metric] : null;
  const key = st0 ? (st0.key === 'imp' ? 'impV' : st0.key) : '';
  const dMetric = im.metric ? chgPct(a[key], b[key]) : null;
  const dGmv = chgPct(a.gmv, b.gmv);
  const s = im.metric ? SP_STAGE[im.metric] : null;

  /* Chấm theo chỉ số ĐƯỢC NHẮM, không theo doanh thu. Doanh thu tuần có sale
     sàn thì tăng dù bạn chẳng làm gì — lấy nó chấm thì hành động nào cũng
     hoá ra thành công. */
  const moc = dMetric != null ? dMetric : dGmv;
  const suggest = moc == null ? '' : moc >= 10 ? 'better' : moc <= -10 ? 'worse' : 'same';

  const cau = [];
  if (s && dMetric != null){
    const v = x => s.unit === 'n' ? num(x) : pctText(x, 2);
    cau.push(s.label + ': ' + v(b[key]) + ' → ' + v(a[key]) +
             ' (' + (dMetric >= 0 ? '+' : '') + Math.round(dMetric) + '%)');
  }
  if (dGmv != null)
    cau.push('doanh thu ' + moneyShort(b.gmv) + ' → ' + moneyShort(a.gmv) +
             ' (' + (dGmv >= 0 ? '+' : '') + Math.round(dGmv) + '%)');
  /* Hai con số đá nhau thì phải nói ra, đừng gộp thành một kết luận đẹp */
  let luuY = '';
  if (dMetric != null && dGmv != null){
    if (dMetric >= 10 && dGmv <= -10)
      luuY = 'Chỉ số nhắm tới tốt lên nhưng doanh thu lại giảm — khúc sau đang chặn, xem tiếp phễu.';
    else if (dMetric <= -10 && dGmv >= 10)
      luuY = 'Doanh thu tăng nhưng không phải nhờ việc này — có thể do sale sàn hoặc kênh khác.';
    else if (Math.abs(dMetric) < 10 && Math.abs(dGmv) < 10)
      luuY = 'Gần như không đổi. Thay đổi quá nhẹ, hoặc chưa đủ lượng để thấy.';
  }
  /* Khoảng trống lấn át mọi lời bàn về nguyên nhân, nên nó được nói TRƯỚC.
     Ngưỡng là MỘT TUẦN TRÒN, không phải vài ngày: đổi ảnh bìa vào thứ Năm thì
     tuần đo bắt đầu sau đó 4 ngày — đó là nhịp bình thường của việc đo theo
     tuần, không phải dữ liệu bị thiếu. Đặt ngưỡng 3 ngày thì gần như lần đo
     nào cũng bị gắn cảnh báo, và một cảnh báo lúc nào cũng bật thì không còn
     là cảnh báo nữa. */
  /* Tuần bất thường ở một trong hai đầu thì phép so này không đo cái bạn
     tưởng nó đang đo. Nói trước cả chuyện tuần hụt, vì nó rõ ràng hơn. */
  if (spOdd(base) || spOdd(after))
    luuY = 'Có tuần bất thường trong phép so' +
      (spOdd(base) ? ' — tuần mốc: ' + spOddLabel(base) : '') +
      (spOdd(after) ? ' — tuần đo: ' + spOddLabel(after) : '') +
      '. Chênh lệch dưới đây phần lớn là của chuyện đó, không phải của thay đổi này.' +
      (luuY ? ' ' + luuY : '');

  const xa = (hutTruoc > 7 || hutSau > 7);
  if (xa)
    luuY = 'Thiếu tuần số liệu quanh ngày làm' +
      (hutTruoc > 7 ? ' (tuần mốc kết thúc trước đó ' + hutTruoc + ' ngày)' : '') +
      (hutSau > 7 ? ' (tuần đo mãi ' + hutSau + ' ngày sau mới bắt đầu)' : '') +
      ' — con số đo được là của cả khoảng đó, không riêng của thay đổi này.' +
      (luuY ? ' ' + luuY : '');

  return {base, after, straddling, hutTruoc, hutSau, gapped: xa,
          oddWeek: spOdd(base) || spOdd(after),
          ready:true, b, a, dMetric, dGmv, suggest,
          text: cau.join(' · '), note: luuY, stage: s};
}

/* ============================================================
   XÂY DỰNG SẢN PHẨM MỚI
   ============================================================ */
/* ============================================================
   BẢNG XÂY DỰNG SẢN PHẨM
   Dựa vào sản phẩm bán chạy của đối thủ để cùng nhân viên dựng sản phẩm của
   mình — sản phẩm mới (gắn ý tưởng) hoặc sản phẩm đang bán cần làm lại.

   Tách thành năm bộ, mỗi thứ một bản ghi riêng: đồng bộ theo kiểu "ai sửa sau
   thắng" từng bản ghi, nên nhét việc, bình luận, ảnh vào chung bản ghi của
   bảng là hai người cùng thao tác thì một người mất phần của mình.
     builds  bảng: tên, gắn ý tưởng / sản phẩm, đối thủ ghim (ảnh chụp lại lúc
             ghim), phân loại & giá dự kiến, chính sách
     btasks  việc: thuộc mục nào, ai làm, hạn, trạng thái
     bnotes  nhật ký: bình luận (cmt) và lịch sử thay đổi (hist) — chỉ thêm, không sửa
     bimgs   ảnh mình tải lên (chính cái ảnh nằm ở máy chủ, api/img.php)
     bcosts  giá vốn từng phân loại dự kiến — quyền `cost`, như bộ `costs`
   ============================================================ */
const BUILD_SECS = {
  img:   {icon:'🖼', label:'Hình ảnh'},
  price: {icon:'💰', label:'Giá & phân loại'},
  pol:   {icon:'📜', label:'Chính sách'},
  other: {icon:'📌', label:'Việc khác'}
};
const BUILD_ST  = {dang:'Đang làm', xong:'Đã xong', dung:'Tạm dừng'};
const BUILD_MODE = {new:'Sản phẩm mới', live:'Sản phẩm đang bán'};
const BTASK_ST  = {todo:'Cần làm', doing:'Đang làm', review:'Chờ duyệt', done:'Xong'};
const BIMG_SLOTS = {bia:'Ảnh bìa', phu:'Ảnh phụ', mota:'Ảnh mô tả', khac:'Khác'};
const BIMG_ST   = {nhap:'Nháp', sua:'Cần sửa', ok:'Đã duyệt'};
const BUILD_POL = [
  {k:'voucher',  l:'Voucher shop',                 ph:'giảm 10% đơn từ 199k tối đa 30k · voucher theo dõi shop 5k'},
  {k:'gift',     l:'Quà tặng',                     ph:'tặng lược / mini size cho đơn từ 2 chai'},
  {k:'combo',    l:'Combo / mua kèm deal sốc',     ph:'combo 2 giảm thêm 5% · mua kèm gôm 49k'},
  {k:'ship',     l:'Vận chuyển',                   ph:'freeship Xtra · gói hàng kín, chống vỡ'},
  {k:'warranty', l:'Đổi trả / cam kết',            ph:'hoàn tiền nếu không giữ nếp · đổi trả 15 ngày'},
  {k:'sale',     l:'Lịch sale / flash sale',       ph:'flash sale khung 12h ngày đôi · giá sale 11.11'},
  {k:'other',    l:'Định hướng khác',              ph:'đánh vào nhóm học sinh, giá dưới 150k'}
];
const builds   = () => alive(db.builds);
const buildOf  = id => builds().find(b => b.id === id) || null;
const btasksOf = bid => alive(db.btasks).filter(t => t.buildId === bid);
const bnotesOf = bid => alive(db.bnotes).filter(n => n.buildId === bid).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
const bimgsOf  = bid => alive(db.bimgs).filter(i => i.buildId === bid).sort((a, b) => (a.order || 0) - (b.order || 0) || (a.updatedAt || '').localeCompare(b.updatedAt || ''));
const bcostOf  = bid => alive(db.bcosts).find(c => c.buildId === bid) || null;
/* Việc này có phải của người đang dùng app không — giao theo id tài khoản,
   hoặc theo tên khi giao lúc không đọc được danh sách tài khoản. */
function btaskMine(t){
  const ten = norm((window.Server && Server.name && Server.name()) || '');
  return !!ten && norm(t.whoName) === ten;
}
const btaskOpen = t => t.st !== 'done';
/* Việc của tôi chưa xong, tới hạn trước nhất trước — dùng cho số đỏ cạnh mục */
function myBtasks(){
  const song = new Set(builds().filter(b => b.st !== 'dung').map(b => b.id));
  return alive(db.btasks).filter(t => btaskOpen(t) && song.has(t.buildId) && btaskMine(t))
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
}
/* Giá sau voucher shop của một phân loại dự kiến */
const bGiaSau = (p, vPct) => Math.max(0, Math.round((p || 0) * (1 - Math.max(0, Math.min(90, +vPct || 0)) / 100)));
/* So giá với đối thủ: giá cuối thấp nhất trong các đối thủ đã ghim (có đọc trang
   Shopee thì là giá sau mọi voucher, chưa đọc thì giá bán Metric). */
function bRefMin(b){
  const ds = (b.refs || []).map(r => r.gc || r.pmin || r.p).filter(x => x > 0);
  return ds.length ? Math.min(...ds) : 0;
}
/* Mọi mức giá đối thủ có thể đem so: từng phân loại của từng sản phẩm đã ghim
   (giá cuối sau voucher nếu đã đọc trang Shopee), sản phẩm chưa có bảng phân
   loại thì một dòng giá chung. Khoá `rid|i` — i = -1 là dòng giá chung. */
function bCmpOpts(b){
  const out = [];
  (b.refs || []).forEach(r => {
    const ms = r.models || [];
    if (ms.length) ms.forEach((m, i) => { const f = m.f || m.p; if (f > 0) out.push({k: r.id + '|' + i, f, ok: m.ok !== false, shop: r.shop || '', n: m.n || '', rn: r.n || '', rid: r.id}); });
    else { const f = r.gc || r.pmin || r.p; if (f > 0) out.push({k: r.id + '|-1', f, ok: true, shop: r.shop || '', n: '', rn: r.n || '', rid: r.id}); }
  });
  return out;
}
const bCmpTen = o => (o.shop ? o.shop + ' — ' : '') + (o.n || cut(o.rn, 40));
/* Mốc so của một phân loại của mình: dòng đối thủ đã chọn "đặt cạnh", không
   chọn (hoặc dòng đó đã bị bỏ ghim) thì giá cuối thấp nhất trong các đối thủ. */
function bCmp(b, v){
  const ds = bCmpOpts(b);
  const o = v && v.mk ? ds.find(x => x.k === v.mk) : null;
  if (o) return {f: o.f, lab: bCmpTen(o), chon: true};
  const con = ds.filter(x => x.ok), pool = con.length ? con : ds;
  /* Chưa chọn: đoán theo tên phân loại trước ("Combo 2 hộp" thì so với các dòng
     combo 2 của đối thủ, không so với hộp lẻ rẻ nhất), đoán không ra mới lấy
     dòng rẻ nhất. Khớp ≥ 60% số chữ trong tên phân loại của mình mới tính. */
  const tu = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
  const mine = tu(v && v.n);
  if (mine.length){
    const diem = x => { const t = new Set(tu(x.n)); return mine.filter(w => t.has(w)).length / mine.length; };
    const gan = pool.map(x => ({x, d: diem(x)})).filter(z => z.d >= 0.6);
    if (gan.length){
      const max = Math.max(...gan.map(z => z.d)), g = gan.filter(z => z.d === max).map(z => z.x).sort((a, c) => a.f - c.f)[0];
      return {f: g.f, lab: 'cùng tên, rẻ nhất: ' + bCmpTen(g), chon: false};
    }
  }
  const re = pool.slice().sort((a, c) => a.f - c.f)[0];
  return re ? {f: re.f, lab: 'rẻ nhất: ' + bCmpTen(re), chon: false} : null;
}
/* ---- Gian hàng của bảng ----
   Mỗi gian hàng có bảng phí riêng (Tính chi phí → tab gian hàng → Sửa bảng phí:
   phí ngành hàng, PiShip, hạ tầng, voucher extra, thanh toán, thuế, đóng gói)
   và voucher shop riêng. Bảng xây dựng có một gian hàng CHÍNH (b.shopId) — mọi
   bảng giá, thang giá tính theo nó; khung Thử giá xem được từng gian hàng khác
   và so lời giữa các gian hàng. Voucher shop % của từng gian hàng: b.vShop[sid],
   gian hàng chưa đặt riêng thì dùng voucher đặt sẵn của gian hàng đó (bV). */
const bShopList = () => shops().filter(s => !s.archived);
function bShopMain(b){
  const ds = bShopList();
  if (b && b.shopId && ds.some(s => s.id === b.shopId)) return b.shopId;
  const p = b && b.productId ? productOf(b.productId) : null, c = p ? costOf(p.id) : null;
  if (c && c.shopId && ds.some(s => s.id === c.shopId)) return c.shopId;
  return ds.length ? ds[0].id : '';
}
/* Voucher shop % khi bán ở gian hàng sid: mức đặt riêng trong bảng (b.vShop),
   không có thì — gian hàng chính: b.vPct; gian hàng khác: "Voucher shop đặt
   sẵn" trong bảng phí của gian hàng đó (Tính chi phí). */
function bV(b, sid){
  if (!b) return 0;
  const x = b.vShop && sid ? b.vShop[sid] : undefined;
  if (x != null && x !== '') return Math.max(0, Math.min(90, +x || 0));
  if (sid && sid !== bShopMain(b)) return +shopFees(shopOf(sid)).voucherPct || 0;
  return b.vPct || 0;
}
/* Bảng phí của một gian hàng. Bảng đã gắn sản phẩm đang bán, và đang tính đúng
   gian hàng của sản phẩm đó, thì lấy thêm % phí ngành và phí đóng gói riêng mà
   sản phẩm đó đặt trong Tính chi phí. */
function bFee(b, sid){
  sid = sid === undefined ? bShopMain(b) : sid;
  const sh = shopOf(sid), o = {F: shopFees(sh)};
  const p = b && b.productId ? productOf(b.productId) : null, c = p ? costOf(p.id) : null;
  if (c && (c.shopId || '') === (sid || '')){ o.feePct = c.feePct || 0; o.pack = c.packCost || 0; }
  return o;
}
const bCalc = (b, gia, von, sid) => { sid = sid === undefined ? bShopMain(b) : sid;
  return gia > 0 && von > 0 ? costFrom(Object.assign({gia, vPct: bV(b, sid), von}, bFee(b, sid))) : null; };
/* ROAS thực tế đem ra so với ROAS hoà vốn. Ba nguồn:
     sp   — ROAS tháng gần nhất của một sản phẩm đang chạy quảng cáo (mặc định
            là sản phẩm gắn với bảng, không thì một sản phẩm tương tự)
     shop — ROAS chung mọi chiến dịch tháng gần nhất CỦA GIAN HÀNG đang tính
     tay  — gõ tay (ROAS mình kỳ vọng, hoặc số của KOL / kênh khác)
   Chọn nguồn lưu ở bcosts (cùng chỗ giá vốn) — chỉ người có quyền Tính chi phí thấy. */
function bRoasProds(){
  return products().filter(p => !p.archived).map(p => ({p, r: costRoasNow(p)})).filter(x => x.r && x.r.m.roas > 0)
    .sort((a, c) => c.r.m.cost - a.r.m.cost);
}
function bRoasShop(sid){
  const cs = adcampsOfShop(sid || '');
  if (!cs.length) return null;
  const ym = cs.map(c => c.ym).sort().pop(), m = adSum(cs.filter(c => c.ym === ym));
  return m.roas > 0 ? {ym, m, n: cs.filter(c => c.ym === ym).length} : null;
}
function bRoasSrc(b, sid){
  sid = sid === undefined ? bShopMain(b) : sid;
  const rs = ((bcostOf(b.id) || {}).rs) || {};
  const thangTen = ym => 'tháng ' + ym.slice(5) + '/' + ym.slice(0, 4);
  const tuSp = pid => { const p = pid ? productOf(pid) : null, r = p ? costRoasNow(p) : null;
    return r && r.m.roas > 0 ? {x: r.m.roas, k: 'sp', pid: p.id, lab: p.name + ' · ' + thangTen(r.ym) + ' · ' + r.n + ' chiến dịch, chi ' + moneyShort(r.m.cost)} : null; };
  const tuShop = () => { const s = bRoasShop(sid);
    return s ? {x: s.m.roas, k: 'shop', lab: (sid ? shopName(sid) : 'cả shop') + ' · ' + thangTen(s.ym) + ' · ' + s.n + ' chiến dịch, chi ' + moneyShort(s.m.cost)} : null; };
  if (rs.k === 'tay') return {x: rs.x > 0 ? rs.x : 0, k: 'tay', lab: 'gõ tay'};
  if (rs.k === 'shop'){ const s = tuShop(); if (s) return s; }
  if (rs.k === 'sp'){ const s = tuSp(rs.pid); if (s) return s; }
  /* chưa chọn: sản phẩm gắn với bảng → gian hàng đang tính → chưa có */
  return tuSp(b.productId) || tuShop();
}
/* Một đơn bán với ROAS R: tiền quảng cáo mỗi đơn = giá bán thực ÷ R */
function bSauQc(x, R){
  if (!x || !(R > 0)) return null;
  const qc = Math.round(x.gbt / R), lai = x.lai - qc;
  return {qc, lai, bien: x.gbt ? lai / x.gbt * 100 : 0};
}
/* Giá bán (trước voucher shop) thấp nhất mà vẫn có lời sau quảng cáo với ROAS R.
   Lời sau QC tăng theo giá khi R đủ lớn, nên dò nhị phân; giá to cỡ 50 lần vốn
   vẫn lỗ thì ROAS này không cứu được — trả 0. */
function bGiaSan(b, von, R, sid){
  if (!(von > 0) || !(R > 0)) return 0;
  const ok = g => { const s = bSauQc(bCalc(b, g, von, sid), R); return s && s.lai >= 0; };
  let lo = 1000, hi = Math.max(von * 50, 2e6);
  if (!ok(hi)) return 0;
  while (hi - lo > 500){ const m = Math.round((lo + hi) / 2); if (ok(m)) hi = m; else lo = m; }
  return Math.ceil(hi / 1000) * 1000;
}
/* Giá bán để giá sau voucher shop không cao hơn mốc f (làm tròn xuống nghìn) */
const bGiaKhop = (f, vPct) => { let p = Math.floor(f / (1 - Math.max(0, Math.min(90, +vPct || 0)) / 100) / 1000) * 1000;
  while (p > 1000 && bGiaSau(p, vPct) > f) p -= 1000; return p; };
const ideas   = () => alive(db.ideas);
const ideaOf  = id => ideas().find(x => x.id === id) || null;
const liveIdeas = () => ideas().filter(i => IDEA_LIVE.includes(i.stage));

/* Điểm 0-100 từ bốn trục bạn tự chấm. Trục chưa chấm thì KHÔNG tính là 0 —
   trọng số của nó chia lại cho các trục còn lại, cùng cách chấm điểm KOC.
   Chưa chấm trục nào thì trả về null: "chưa chấm" phải khác "chấm 0 điểm". */
function ideaScore(i){
  const v = IDEA_AXES.map(a => +i.score[a.id] || 0).filter(x => x > 0);
  if (!v.length) return null;
  return Math.round(v.reduce((s,x) => s + x, 0) / v.length / 5 * 100);
}
/* Lời gộp mỗi đơn theo con số bạn tự khai. Chưa có giá vốn thì không đoán. */
function ideaMargin(i){
  if (!i.price || !i.cost) return null;
  return {vnd: i.price - i.cost, pct: (i.price - i.cost) / i.price * 100};
}
const ideaChecked = i => IDEA_CHECKS.filter(c => i.checks && i.checks[c.id]).length;
/* Ý tưởng đã tới hạn việc kế tiếp */
const dueIdeas = () => liveIdeas().filter(i => i.nextAt && dayDiff(i.nextAt) <= 0)
                                  .sort((a,b) => a.nextAt.localeCompare(b.nextAt));

/* ============================================================
   SO SÁNH HAI KÊNH — câu hỏi đắt nhất của cả app:
   cùng một sản phẩm, tiền nên đổ vào booking KOC hay vào Shopee Ads?

   Ghép hai bên bằng TÊN sản phẩm. Booking ghi tên tự do, còn Ads ghi
   theo bản ghi sản phẩm; nên so khớp sau khi bỏ dấu và hạ chữ thường.
   ============================================================ */
function channelCompare(from, to){
  const map = {};
  const key = s => norm(s) || '(chưa ghi sản phẩm)';
  const slot = (name) => {
    const k = key(name);
    if (!map[k]) map[k] = {name: name || '(chưa ghi sản phẩm)',
                           koc:{cost:0, gmv:0, orders:0, views:0, n:0},
                           ads:{cost:0, gmv:0, orders:0, imp:0, n:0}};
    return map[k];
  };
  const inRange = d => d && (!from || d >= from) && (!to || d <= to);

  bookings().forEach(b => {
    if (!['shipped','posted','done','ghost'].includes(b.stage)) return;
    const d = b.dates.posted || b.dates.shipped || b.dates.deal;
    if (!inRange(d)) return;
    const s = slot(bookingProduct(b)).koc;
    s.cost += bookingCost(b);
    s.gmv  += b.codeGmv || 0;
    s.orders += b.codeOrders || 0;
    s.n++;
    clipsOfBooking(b.id).forEach(c => { s.views += clipViews(c); s.gmv += c.gmv||0; s.orders += c.orders||0; });
  });

  adperiods().forEach(w => {
    if (!inRange(w.from)) return;
    const p = productOf(w.productId);
    const s = slot(p ? p.name : '').ads;
    s.cost += w.cost||0; s.gmv += w.gmv||0; s.orders += w.orders||0;
    s.imp += w.impressions||0; s.n++;
  });

  return Object.values(map).map(r => {
    r.koc.roas = r.koc.cost ? r.koc.gmv / r.koc.cost : null;
    r.koc.cpm  = r.koc.views ? r.koc.cost / r.koc.views * 1000 : null;
    r.ads.roas = r.ads.cost ? r.ads.gmv / r.ads.cost : null;
    r.ads.cpm  = r.ads.imp ? r.ads.cost / r.ads.imp * 1000 : null;
    r.cost = r.koc.cost + r.ads.cost;
    r.gmv  = r.koc.gmv + r.ads.gmv;
    r.roas = r.cost ? r.gmv / r.cost : null;
    /* chỉ kết luận khi cả hai bên đều có tiền chi ra — một bên trống
       thì so sánh không có nghĩa gì */
    r.winner = (r.koc.cost && r.ads.cost && r.koc.roas != null && r.ads.roas != null)
      ? (r.koc.roas > r.ads.roas ? 'koc' : r.ads.roas > r.koc.roas ? 'ads' : 'tie')
      : null;
    return r;
  }).filter(r => r.cost > 0 || r.gmv > 0)
    .sort((a,b) => b.cost - a.cost);
}

/* ============================================================
   CẢNH BÁO — thứ đáng tiền nhất trong app: nó đi tìm bạn,
   thay vì bắt bạn mở từng trang ra soi.
   ============================================================ */
const SP_CU_NGAY = 21;                 // số tuần cũ hơn chừng này thì thôi kết luận từ nó
function alerts(){
  const A = db.settings.alerts;
  const out = [];
  /* Mấy dòng cùng một chuyện thì nói một dòng: năm gian hàng cùng thiếu số từ một ngày
     là MỘT việc, bày năm dòng chỉ đẩy việc thật ra khỏi màn hình. */
  const gom = (ds, khoa) => Object.values(ds.reduce((o, x) => { (o[khoa(x)] = o[khoa(x)] || []).push(x); return o; }, {}));

  bookings().forEach(b => {
    const k = kolOf(b.kolId);
    const who = k ? k.name : '—';

    /* 1. đã gửi sản phẩm mà mãi chưa thấy clip */
    if (b.stage === 'shipped'){
      const due = b.dates.due;
      if (due && dayDiff(due) < 0){
        out.push({level:'bad', kind:'late', bookingId:b.id, kolId:b.kolId,
          title: who + ' trễ hạn lên clip ' + (-dayDiff(due)) + ' ngày',
          sub: (b.product || 'chưa ghi sản phẩm') + ' · hẹn ' + fmtDate(due),
          sort: -dayDiff(due) + 1000});
      } else if (!due && b.dates.shipped){
        const d = -dayDiff(b.dates.shipped);
        if (d >= A.shipDays)
          out.push({level:'warn', kind:'nodue', bookingId:b.id, kolId:b.kolId,
            title: who + ' nhận sản phẩm ' + d + ' ngày rồi, chưa lên clip',
            sub: (b.product || 'chưa ghi sản phẩm') + ' · chưa hẹn ngày cụ thể',
            sort: d});
      }
    }

    /* 2. deal đang treo, lâu không động tới */
    if (b.stage === 'contact' || b.stage === 'deal'){
      const last = (b.updatedAt || '').slice(0,10);
      const d = last ? -dayDiff(last) : 0;
      if (d >= A.staleDeal)
        out.push({level:'warn', kind:'stale', bookingId:b.id, kolId:b.kolId,
          title: who + ' — ' + STAGE[b.stage].label.toLowerCase() + ', ' + d + ' ngày không động tới',
          sub: (b.product || 'chưa ghi sản phẩm') + ' · nhắc lại hoặc đóng deal',
          sort: d});
    }
  });

  /* 3. clip đã lên nhưng lâu chưa cập nhật lượt xem */
  clips().forEach(c => {
    const s = lastSnap(c);
    const last = s ? s.date : c.postedAt;
    if (!last) return;
    const d = -dayDiff(last);
    if (d >= A.staleClip && d < 120)
      out.push({level:'info', kind:'noupdate', clipId:c.id, kolId:c.kolId,
        title: 'Clip của ' + kolName(c.kolId) + ' chưa cập nhật view ' + d + ' ngày',
        sub: (c.title || c.url || 'không tên'), sort: d/2});
  });

  /* 4. quảng cáo tụt dốc */
  products().filter(p => !p.archived).forEach(p => {
    const t = adTrend(p.id);
    if (!t || !t.d || t.d.roas == null) return;
    if (t.d.roas <= -A.roasDrop)
      out.push({level:'bad', kind:'roas', productId:p.id,
        title: p.name + ': ROAS tụt ' + Math.round(-t.d.roas) + '% so với kỳ trước',
        sub: xText(t.prev.roas) + ' → ' + xText(t.cur.roas) + ' · ' + periodRange(t.period),
        sort: -t.d.roas});
  });

  /* 5. đến hạn xem lại một thay đổi quảng cáo — đây mới là thứ khép kín
     vòng lặp; không có nó thì hành động ghi xong rồi để đấy */
  openActions().forEach(a => {
    const d = dayDiff(a.reviewAt);
    if (d > 0) return;
    const p = productOf(a.productId);
    if (!p || p.archived) return;
    out.push({level: d < -3 ? 'bad' : 'warn', kind:'review', productId:a.productId, actionId:a.id,
      title: p.name + ': đến hạn xem kết quả sau ' + a.reviewDays + ' ngày',
      sub: (ACTION_TYPES[a.type].label + ' · ' + (a.title || 'không ghi chi tiết')) +
           ' · làm ngày ' + fmtDate(a.date) + (d < 0 ? ' · quá hạn ' + (-d) + ' ngày' : ''),
      sort: 500 + (-d)});
  });

  /* 6. KOC đã hẹn ngày liên hệ lại */
  dueFollowUps().forEach(k => {
    const d = -dayDiff(k.followUpAt);
    out.push({level: d > 3 ? 'warn' : 'info', kind:'followup', kolId:k.id,
      title: 'Đến hẹn liên hệ lại ' + k.name + (d > 0 ? ' (trễ ' + d + ' ngày)' : ''),
      sub: (statusOf(k.statusId) ? statusOf(k.statusId).name : 'chưa đặt tình trạng') +
           (k.followUpNote ? ' · ' + k.followUpNote : ''),
      sort: 300 + d});
  });

  /* 7. đến hạn nạp lại số liệu Shopee để đo một thay đổi */
  openImpacts().forEach(im => {
    const d = dayDiff(im.reviewAt);
    if (d > 0) return;
    const p = productOf(im.productId);
    if (!p || p.archived) return;
    out.push({level: d < -3 ? 'bad' : 'warn', kind:'impact', productId:im.productId, impactId:im.id,
      title: p.name + ': tới hạn nạp số liệu để đo ' + IMP_TYPES[im.type].label.toLowerCase(),
      sub: 'làm ngày ' + fmtDate(im.date) + (d < 0 ? ' · quá hạn ' + (-d) + ' ngày' : ''),
      sort: 480 + (-d)});
  });

  /* 8. một khúc phễu tụt mạnh so với tuần trước.
     Chỉ báo khúc TỆ NHẤT của mỗi sản phẩm — báo cả năm khúc thì hôm nào
     cũng đầy màn hình và bạn sẽ thôi đọc, tức là mất luôn cả cái đáng đọc.
     Tuần gần nhất đã cũ quá thì cũng thôi: cú tụt của hai tháng trước không còn
     là việc phải xử lý hôm nay (việc cần làm lúc đó là nạp số mới, mục 9). */
  spProducts().forEach(p => {
    const cuoi = spLastWeek(p.id);
    if (!cuoi || -dayDiff(cuoi.to) > SP_CU_NGAY) return;
    const d = spDiagnose(p.id);
    if (!d || !d.dropping || d.thin) return;
    const x = d.dropping;
    out.push({level:'warn', kind:'spdrop', productId:p.id,
      title: p.name + ': ' + x.stage.label.toLowerCase() + ' tụt ' + Math.round(-x.delta) + '%' +
             (d.gap ? ' (so với tuần cách ' + d.gap + ' ngày)' : ''),
      sub: 'tuần ' + fmtShort(d.week.from) + '–' + fmtShort(d.week.to) + ' · sửa bằng: ' + x.stage.fix,
      sort: 200 + (-x.delta)});
  });

  /* 9. đến hẹn nạp số liệu tuần mới — nạp là nạp một lượt, nên một dòng cho cả nhóm */
  const nap = spDueImport().filter(x => x.days <= 0);
  if (nap.length){
    const lau = nap.reduce((a, b) => b.since > a.since ? b : a);
    out.push({level: nap.some(x => x.days < -7) ? 'warn' : 'info', kind:'spload', page:'improve',
      title: nap.length > 1 ? nap.length + ' sản phẩm chưa nạp số liệu tuần mới' : lau.product.name + ': chưa nạp số liệu ' + lau.since + ' ngày',
      sub: (nap.length > 1 ? 'lâu nhất là ' + lau.product.name + ', ' + lau.since + ' ngày · ' : '') +
           'tuần cuối đã nạp ' + fmtShort(lau.lastWeek.from) + '–' + fmtShort(lau.lastWeek.to),
      sort: 180 + Math.max(...nap.map(x => -x.days))});
  }

  /* 10. sản phẩm mới tới hạn việc kế tiếp */
  dueIdeas().forEach(i => {
    const d = -dayDiff(i.nextAt);
    out.push({level: d > 7 ? 'warn' : 'info', kind:'idea', ideaId:i.id,
      title: 'Sản phẩm mới "' + i.name + '" tới việc kế tiếp' + (d > 0 ? ' (trễ ' + d + ' ngày)' : ''),
      sub: IDEA_STAGE[i.stage].label + (i.nextNote ? ' · ' + i.nextNote : ''),
      sort: 150 + d});
  });

  /* 11. bài đăng rồi mà chưa đăng lại.
     Gộp một dòng cho cả danh sách, không phải mỗi bài một dòng: đây là một
     việc ("ngồi reup nốt"), làm một lượt, chứ không phải mười việc rời. */
  const treoAll = postsDueReup();
  myFlows().forEach(f => {
    const treo = treoAll.filter(p => p.flow === f);
    if (!treo.length) return;
    const F = POST_FLOWS[f], cu = -dayDiff(treo[0].date);
    out.push({level: cu > 7 ? 'warn' : 'info', kind:'reup', page: F.page,
      title: treo.length + ' bài ' + F.short + ' chưa đăng lại sang ' + F.reupShort,
      sub: 'cũ nhất là ' + (treo[0].title || 'bài ' + fmtShort(treo[0].date)) + ' — ' + cu + ' ngày trước'
           + ' · để lâu thì tháng sau đếm mới biết thiếu, lúc đó không làm bù được',
      sort: 170 + cu});
  });

  /* 12. chiến dịch quảng cáo cần xem lại, và tháng còn thiếu file.
     Gộp một dòng cho cả tháng chứ không mỗi camp một dòng: hơn 150 chiến
     dịch mà mỗi con một cảnh báo thì trang Hôm nay chỉ còn là danh sách ads. */
  /* Báo cáo Ads và Đánh từ khoá là hai quyền riêng (tách khỏi Shopee Ads 12/11/2026) */
  if (may('adreport') || may('keywords')){
    const nhieuShop = adcampShopIds().length > 1;
    const ten = id => nhieuShop ? shopName(id) + ': ' : '';

    const tenHet = ds => ds.map(x => shopName(x.shopId)).join(', ');
    if (may('adreport')) gom(adcampMissingShops(), x => x.ym).forEach(ds => {
      const x = ds[0], nhieu = ds.length > 1;
      out.push({level:'warn', kind:'adload', page:'adreport', tab:'month',
        title: nhieu ? ds.length + ' gian hàng chưa có số quảng cáo ' + monthLabel(x.ym) : ten(x.shopId) + 'chưa nạp file quảng cáo ' + monthLabel(x.ym),
        sub: nhieu ? tenHet(ds) : 'tháng đã khép sổ mà chưa có số — không nạp thì không biết con nào đang hỏng',
        sort: 190});
    });

    if (may('adreport')) gom(adDayMissingShops(), x => x.cuoi).forEach(ds => {
      const x = ds[0], nhieu = ds.length > 1, tre = -dayDiff(x.cuoi) - 1;
      out.push({level: tre > 2 ? 'warn' : 'info', kind:'adday', page:'adreport', tab:'day',
        title: nhieu ? 'Số quảng cáo từng ngày mới tới ' + fmtDate(x.cuoi) : ten(x.shopId) + 'chưa nạp file quảng cáo ngày ' + fmtDate(x.date),
        sub: nhieu ? ds.length + ' gian hàng' + (tre > 0 ? ' hụt ' + tre + ' ngày' : '') + ': ' + tenHet(ds)
             : 'file gần nhất là ngày ' + fmtDate(x.cuoi) +
             (tre > 0 ? ' — hụt ' + tre + ' ngày' : '') +
             ' · nạp hằng ngày mới thấy được con nào vừa hỏng hôm qua',
        sort: 185});
    });

    /* Tới hạn đo lại một việc đã làm. Đứng trước mấy cảnh báo "có con hỏng"
       vì đây là việc đã hẹn với một người cụ thể — bỏ qua thì lần sửa vừa
       rồi không bao giờ được chấm là ăn hay không ăn, và lần sau lại dò lại
       từ đầu đúng cái đã dò rồi. */
    if (may('adreport')) adFixDue().forEach(f => {
      const tre = -dayDiff(f.reviewAt);
      const c = adFixCamp(f);
      out.push({level: tre > 2 ? 'warn' : 'info', kind:'adfix', page:'adreport', tab:'day',
        campId: c ? c.id : '',
        title: (f.whoName ? f.whoName + ' — ' : '') + 'tới hạn đo lại: ' + f.name,
        sub: AD_FIX_TYPES[f.type].label + ' ngày ' + fmtDate(f.date) +
             (tre > 0 ? ' · quá hạn ' + tre + ' ngày' : ' · tới hạn hôm nay') +
             ' · vào chấm xem có ăn thua không',
        sort: 175 + tre});
    });

    /* Dự án từ khoá tới hạn việc kế tiếp. Một dự án không có ngày hẹn thì
       không bao giờ vào đây — đó là chủ ý: chỗ này chỉ nhắc việc đã hẹn với
       một người, không nhắc "còn mấy từ khoá chưa làm gì". */
    if (may('keywords')) kwDue().forEach(k => {
      const tre = -dayDiff(k.nextAt);
      out.push({level: tre > 7 ? 'warn' : 'info', kind:'kw', page:'keywords', kwId:k.id,
        title: (k.whoName ? k.whoName + ' — ' : '') + 'từ khoá "' + k.name + '": ' +
               (k.nextNote || 'tới việc kế tiếp'),
        sub: KW_STAGE[k.stage].label + (tre > 0 ? ' · trễ ' + tre + ' ngày' : ' · tới hạn hôm nay'),
        sort: 160 + tre});
    });

    if (may('adreport')) adcampShopIds().forEach(id => {
      const ym = adcampMonths(id)[0];
      /* tháng mới nhất có số mà cũ hơn tháng trước thì thôi — mục "chưa có số" ở trên lo */
      if (!ym || ym < shiftMonth(today().slice(0, 7), -1)) return;
      const rp = adcampReport(ym, id);
      if (!rp.bad.length) return;
      out.push({level: rp.waste ? 'warn' : 'info', kind:'adcamp', page:'adreport', tab:'month',
        title: ten(id) + rp.bad.length + ' chiến dịch cần xem lại — ' + monthLabel(ym),
        sub: AD_ISSUE_IDS.filter(k => rp.byIssue[k].length)
               .map(k => rp.byIssue[k].length + ' ' + AD_ISSUES[k].label.toLowerCase()).join(' · ')
             + (rp.waste ? ' · ' + moneyShort(rp.waste) + ' đã đốt mà không ra doanh số' : ''),
        sort: 160 + Math.min(rp.bad.length, 20)});
    });
  }

  const rank = {bad:0, warn:1, info:2};
  return out.sort((a,b) => (rank[a.level] - rank[b.level]) || (b.sort - a.sort));
}

/* ============================================================
   TỔNG HỢP THEO KHOẢNG THỜI GIAN — dùng cho trang Tổng quan
   ============================================================ */
function periodStats(from, to){
  const inR = d => d && d >= from && d <= to;

  const bs = bookings().filter(b => inR(b.dates.posted || b.dates.shipped || b.dates.deal || b.dates.contact));
  const spent = bs.filter(b => ['shipped','posted','done','ghost'].includes(b.stage));
  const cs = clips().filter(c => inR(c.postedAt));
  const ws = adperiods().filter(w => inR(w.from));

  const kocCost = spent.reduce((s,b) => s + bookingCost(b), 0);
  const kocGmv  = bs.reduce((s,b) => s + (b.codeGmv||0), 0) + cs.reduce((s,c) => s + (c.gmv||0), 0);
  const views   = cs.reduce((s,c) => s + clipViews(c), 0);
  const ads     = adSum(ws);

  return {
    from, to,
    newContacts: bs.filter(b => inR(b.dates.contact)).length,
    deals: bs.filter(b => ['deal','shipped','posted','done'].includes(b.stage)).length,
    clipN: cs.length,
    views,
    kocCost, kocGmv,
    kocRoas: kocCost ? kocGmv / kocCost : null,
    kocCpm:  views ? kocCost / views * 1000 : null,
    ads,
    totalCost: kocCost + ads.cost,
    totalGmv:  kocGmv + ads.gmv,
    totalRoas: (kocCost + ads.cost) ? (kocGmv + ads.gmv) / (kocCost + ads.cost) : null
  };
}
/* đang có bao nhiêu deal ĐỨNG ở mỗi chặng — dùng cho bảng booking */
function funnel(){
  return STAGES.map(s => ({
    stage: s,
    items: bookings().filter(b => b.stage === s.id)
  }));
}

/* Phễu thật: đã ĐI QUA chặng nào, không phải đang đứng ở đâu.
   Một deal đã lên clip thì đương nhiên từng đi qua "đã gửi SP" — đếm theo
   vị trí hiện tại sẽ ra tỉ lệ chuyển tiếp trên 100%, đọc vào là sai ngay.
   Bằng chứng lấy từ mốc ngày đã ghi, không suy từ chặng đang đứng. */
const FUNNEL_ORDER = ['contact','deal','shipped','posted','done'];
function reachedStage(b, stageId){
  const i = FUNNEL_ORDER.indexOf(stageId);
  const j = FUNNEL_ORDER.indexOf(b.stage);
  if (j >= 0 && j >= i) return true;              // đang đứng ở đây hoặc xa hơn
  if (stageId === 'contact') return true;         // có bản ghi tức là đã liên hệ
  return !!b.dates[stageId];                      // deal hỏng/bom hàng: xét theo mốc đã ghi
}
function funnelReached(){
  const bs = bookings();
  return FUNNEL_ORDER.map(id => ({
    stage: STAGE[id],
    n: bs.filter(b => reachedStage(b, id)).length
  }));
}

const monthStart = ym => ym + '-01';
const monthEnd   = ym => addDays(addMonths(ym + '-01', 1), -1);
const thisMonth  = () => today().slice(0,7);
const shiftMonth = (ym, n) => addMonths(ym + '-01', n).slice(0,7);
const MONTH_VI = ['Tháng 1','Tháng 2','Tháng 3','Tháng 4','Tháng 5','Tháng 6',
                  'Tháng 7','Tháng 8','Tháng 9','Tháng 10','Tháng 11','Tháng 12'];
const monthLabel = ym => MONTH_VI[+ym.slice(5,7) - 1] + '/' + ym.slice(0,4);

/* ============================================================
   TÌM KIẾM
   ============================================================ */
function searchAll(q, limit){
  const k = norm(q);
  if (!k) return [];
  const hit = (...parts) => norm(parts.filter(Boolean).join(' ')).includes(k);
  const out = [];

  kols().forEach(x => {
    const st = statusOf(x.statusId);
    if (hit(x.name, x.handle, x.phone, x.zalo, x.note, x.city, x.niches.join(' '),
            st ? st.name : '', x.channels.map(c => c.handle + ' ' + c.url).join(' ')))
      out.push({kind:'kol', id:x.id, title:x.name,
                sub: (st ? st.name + ' · ' : '') + tierOf(x).label + ' · ' + num(followers(x)) + ' follow'});
  });
  bookings().forEach(b => {
    if (hit(bookingProduct(b), b.brand, b.campaign, b.code, b.tracking, b.note, kolName(b.kolId)))
      out.push({kind:'booking', id:b.id, title:(bookingProduct(b) || 'Booking') + ' — ' + kolName(b.kolId),
                sub: STAGE[b.stage].label + (b.brand ? ' · ' + b.brand : '')});
  });
  clips().forEach(c => {
    if (hit(c.title, c.url, c.note, kolName(c.kolId)))
      out.push({kind:'clip', id:c.id, title:c.title || 'Clip ' + kolName(c.kolId),
                sub: num(clipViews(c)) + ' view · ' + fmtDate(c.postedAt)});
  });
  products().forEach(p => {
    if (hit(p.name, p.sku, p.brand, p.url, p.note))
      out.push({kind:'product', id:p.id, title:p.name,
                sub: spWeeksOf(p.id).length ? 'Sản phẩm · ' + spWeeksOf(p.id).length + ' tuần số liệu Shopee'
                                            : 'Sản phẩm quảng cáo'});
  });
  ideas().forEach(i => {
    if (hit(i.name, i.brand, i.category, i.source, i.supplier, i.note, i.link))
      out.push({kind:'idea', id:i.id, title:i.name,
                sub:'Sản phẩm mới · ' + IDEA_STAGE[i.stage].label});
  });
  /* Tìm cả theo tên đối thủ và tên con của mình: nhớ được "con X-Men" mà quên
     mất nó nằm ở từ khoá nào là chuyện thường. */
  keywords().forEach(k => {
    if (hit(k.name, k.source, k.note,
            (k.tops || []).map(t => t.name + ' ' + t.shop).join(' '),
            (k.mine || []).map(m => m.name + ' ' + m.sku).join(' ')))
      out.push({kind:'kwgo', id:k.id, title:'Từ khoá ' + k.name,
                sub:KW_STAGE[k.stage].label +
                    (k.volume ? ' · ' + dem(k.volume) + ' lượt tìm/tháng' : '')});
  });
  if (may('build')) builds().forEach(b => {
    if (hit(b.name, b.brand, b.note, b.whoName))
      out.push({kind:'nav2', id:'build:' + b.id, title:b.name || 'Bảng chưa đặt tên', nhan:'Xây dựng SP',
                sub:'Bảng xây dựng · ' + BUILD_ST[b.st] + (b.whoName ? ' · ' + b.whoName : '')});
  });

  return limit ? out.slice(0, limit) : out;
}
const KIND_LABEL = {kol:'KOL/KOC', booking:'Booking', clip:'Clip', product:'Sản phẩm',
                    idea:'Sản phẩm mới', kwgo:'Từ khoá'};

/* ============================================================
   HÀNG MỚI VỀ — mỗi đợt hàng một bảng việc

   Thứ nó chữa: hàng về rồi mà quên up, up rồi mà quên chạy quảng cáo.
   Không ai cố ý — chỉ là không có chỗ nào nhìn vào là thấy con nào đang kẹt.

   Bước nào app tự kiểm được thì KHÔNG có nút "xong": quên làm đã dở, bấm
   xong cho qua còn dở hơn, vì từ lúc đó không ai nhắc nữa. Bước ấy chỉ đóng
   khi có bằng chứng thật — Sổ giá vốn có số, sản phẩm có link Shopee, file
   Ads có chiến dịch của nó, có bài đăng gắn nó.

   Dữ liệu chia ba bộ:
     launches — mỗi đợt một bản: ngày về, brand, danh sách sản phẩm.
     lsteps   — phần bạn chỉnh trên bộ bước mặc định (hạn, người làm, tắt
                bật) cộng các bước tự thêm. Bước mặc định nằm trong mã, bản
                ghi chỉ giữ phần đã đổi — không có chuyện hai máy cùng tạo bộ
                mặc định rồi ra hai bản.
     lmarks   — mỗi ô đã xong một bản ghi riêng, id ghép từ đợt|sp|bước.
                Không nhét vào `launches`: đồng bộ là "bản mới hơn thắng" theo
                từng bản ghi, nên hai người tick hai ô khác nhau của cùng một
                đợt thì ô của một người sẽ mất. Id cố định thì hai máy cùng
                ghi một ô cũng chỉ ra đúng một bản.
   ============================================================ */
const LAUNCH_STEPS = [
  {id:'roas',  scope:'sp', icon:'💰', label:'Tính giá vốn & ROAS', days:0, kind:'roas',
   hint:'tự xong khi Sổ giá vốn có giá vốn và giá bán'},
  {id:'media', scope:'sp', icon:'📸', label:'Hình & video', days:2, kind:'',
   hint:'không có dữ liệu để kiểm — người làm tự đánh dấu'},
  {id:'up',    scope:'sp', icon:'🛒', label:'Up lên Shopee', days:2, kind:'up',
   hint:'tự xong khi sản phẩm có link hoặc mã Shopee'},
  {id:'ads',   scope:'sp', icon:'📊', label:'Chạy quảng cáo', days:3, kind:'ads',
   hint:'tự xong khi file Shopee Ads nạp vào có chiến dịch của sản phẩm'},
  {id:'post',  scope:'sp', icon:'🎬', label:'Clip / bài đăng', days:7, kind:'post',
   hint:'tự xong khi có bài đăng gắn sản phẩm'},
  {id:'giugia',  scope:'brand', icon:'🔒', label:'Hãng có bắt giữ giá?', days:0, kind:'giugia',
   hint:'trả lời một lần, mọi sản phẩm của brand theo'},
  {id:'uyquyen', scope:'brand', icon:'📄', label:'Uỷ quyền thương hiệu trên Shopee', days:3, kind:'',
   hint:'người làm tự đánh dấu'},
  {id:'voucher', scope:'brand', icon:'🎟', label:'Voucher shop cho brand', days:3, kind:'',
   hint:'người làm tự đánh dấu'}
];
const LSTEP_DEF  = Object.fromEntries(LAUNCH_STEPS.map(s => [s.id, s]));
const LSTEP_AUTO = ['roas', 'up', 'ads', 'post'];

/* Bộ bước đang dùng. all = lấy cả bước đã tắt (cho bảng cài đặt). */
function launchSteps(all){
  const ov = Object.fromEntries(alive(db.lsteps).map(r => [r.id, r]));
  const out = LAUNCH_STEPS.map((d, i) => {
    const r = ov[d.id];
    return Object.assign({}, d, {order: i * 10, off: false, who: '', whoName: ''},
      r ? {days: r.days, off: r.off, who: r.who, whoName: r.whoName, order: r.order} : {});
  });
  alive(db.lsteps).filter(r => !LSTEP_DEF[r.id]).forEach(r => out.push({
    id: r.id, scope: r.scope, icon: r.icon || '✅', label: r.label || 'Bước tự thêm',
    days: r.days, kind: '', hint: 'bước bạn tự thêm — người làm tự đánh dấu',
    order: r.order, off: r.off, who: r.who, whoName: r.whoName, custom: true}));
  return out.filter(s => all || !s.off).sort((a, b) => a.order - b.order);
}

const launches = () => alive(db.launches).sort((a, b) => b.date.localeCompare(a.date));
const launchOf = id => launches().find(L => L.id === id) || null;
const launchProducts = L => L.pids.map(productOf).filter(Boolean);
/* Bước cấp brand chỉ có ở đợt đánh dấu brand mới — brand cũ đã làm rồi */
const launchStepsOf = L => launchSteps().filter(s => s.scope === 'sp' || L.newBrand);
const launchName = L => L.name || ((L.brand || 'Hàng về') + ' · ' + fmtShort(L.date));
/* Người làm: đợt này giao riêng thì theo đợt, không thì theo mặc định của bước */
function launchWho(L, st){
  if (L.who[st.id] || L.whoName[st.id]) return {who: L.who[st.id] || '', whoName: L.whoName[st.id] || ''};
  return {who: st.who, whoName: st.whoName};
}
const launchDue = (L, st) => /^\d{4}-\d{2}-\d{2}$/.test(L.dueOv[st.id] || '')
  ? L.dueOv[st.id] : addDays(L.date, st.days);
const lmarkId = (lid, pid, step) => 'lm_' + lid + '_' + pid + '_' + step;
const lmarkOf = (lid, pid, step) => {
  const id = lmarkId(lid, pid, step);
  return db.lmarks.find(m => m.id === id && !m.deleted && !m.off) || null;
};
/* Thương hiệu theo TÊN — sản phẩm giữ brand bằng tên chứ không bằng id */
const brandByName = name => name ? brands().find(b => norm(b.name) === norm(name)) || null : null;
const brandGiuGia = name => { const b = brandByName(name); return !!(b && b.giuGia === 'yes'); };

/* ---- bằng chứng cho từng bước tự kiểm ---- */
/* ROAS hoà vốn của một sản phẩm. Có size thì lấy size KHẮT NHẤT (ROAS cao
   nhất) — chạy chung một chiến dịch thì phải đủ nuôi cả con lãi mỏng nhất. */
function launchRoas(p){
  const c = costOf(p.id);
  if (!c) return null;
  const szs = c.sizes || [];
  const xs = (szs.length ? szs.map(s => costCalc(p, {sid: s.sid})) : [costCalc(p)])
    .filter(x => x && x.von > 0);
  if (!xs.length) return null;
  const ok = xs.filter(x => !x.lo && x.roas);
  return {roas: ok.length ? Math.round(Math.max(...ok.map(x => x.roas)) * 100) / 100 : null,
          lo: xs.some(x => x.lo)};
}
const launchUpSeen = p => !!(p.shopeeSku || /shopee\.|shp\.ee/i.test(p.url || ''));
/* Quảng cáo: chiến dịch tháng hoặc file ngày, khớp đúng hai khoá của
   campsOfProduct(). Chỉ tính từ tháng hàng về — con hàng cũ về thêm đợt mới
   mà quảng cáo đã tắt từ năm ngoái thì không được coi là đang chạy. */
function launchAdsSeen(p, from){
  const sku = norm(p.shopeeSku || p.sku), nm = norm(p.shopeeName);
  if (!sku && !nm) return false;
  const khop = c => (sku && norm(c.sku) === sku) || (nm && norm(c.name) === nm);
  return adcamps().some(c => c.ym >= from.slice(0, 7) && khop(c)) ||
         addays().some(c => c.date >= from && khop(c));
}
function launchProof(L, p, st){
  switch (st.kind){
    case 'roas': { const r = launchRoas(p); return r ? {val: r} : null; }
    case 'up':   return launchUpSeen(p) ? {val: null} : null;
    case 'ads':  return launchAdsSeen(p, L.date) ? {val: null} : null;
    /* Clip quay từ hàng mẫu thường lên trước ngày hàng về — lùi 30 ngày */
    case 'post': return postsOfProduct(p.id).some(x => x.date >= addDays(L.date, -30)) ? {val: null} : null;
  }
  return null;
}

/* Một ô trong bảng: done · pending (đã bật quảng cáo, chờ số liệu về) · open */
function launchCell(L, pid, st){
  const m  = lmarkOf(L.id, pid, st.id);
  const due = launchDue(L, st);
  /* Đã có dấu xong thì khỏi dò bằng chứng — trừ ROAS, vì số ROAS phải theo
     giá vốn mới nhất chứ không đứng ở con số lúc mới nhập. */
  if (m && !m.pending && st.kind !== 'roas') return {s: 'done', m, val: m.val, due, at: m.at};
  const p  = pid === 'brand' || L.closed ? null : productOf(pid);
  const pr = p && LSTEP_AUTO.includes(st.kind) ? launchProof(L, p, st) : null;
  if (pr) return {s: 'done', m, val: pr.val, due, at: m && !m.pending ? m.at : today()};
  if (m && !m.pending) return {s: 'done', m, val: m.val, due, at: m.at};
  if (m) return {s: 'pending', m, val: m.val, due};
  return {s: 'open', m: null, val: null, due, tre: -dayDiff(due)};
}

/* Cả bảng của một đợt, kèm đếm theo từng bước */
function launchBoard(L){
  const steps = launchStepsOf(L);
  const spSt  = steps.filter(s => s.scope === 'sp');
  const rows  = launchProducts(L).map(p => ({p,
    cells: Object.fromEntries(spSt.map(st => [st.id, launchCell(L, p.id, st)]))}));
  const brandCells = Object.fromEntries(steps.filter(s => s.scope === 'brand')
    .map(st => [st.id, launchCell(L, 'brand', st)]));
  const stat = steps.map(st => {
    const ds = st.scope === 'brand' ? [{p: null, c: brandCells[st.id]}]
                                    : rows.map(r => ({p: r.p, c: r.cells[st.id]}));
    const open = ds.filter(d => d.c.s === 'open');
    return {st, n: ds.length, done: ds.filter(d => d.c.s === 'done').length,
            pending: ds.filter(d => d.c.s === 'pending').length,
            open: open.length, openPs: open.map(d => d.p).filter(Boolean),
            due: launchDue(L, st), who: launchWho(L, st)};
  });
  const tong = stat.reduce((t, x) => t + x.n, 0);
  const xong = stat.reduce((t, x) => t + x.done, 0);
  return {steps, rows, brandCells, stat, tong, xong,
          pct: tong ? Math.round(xong / tong * 100) : 0,
          lo: rows.filter(r => r.cells.roas && r.cells.roas.val && r.cells.roas.val.lo).map(r => r.p),
          complete: tong > 0 && xong === tong};
}

/* ---- ghi dấu "đã xong" cho ô có bằng chứng ----
   Bằng chứng chỉ máy có quyền mới thấy: giá vốn nằm ở máy có quyền Tính chi
   phí, chiến dịch ở máy có quyền Ads. Máy nào thấy thì máy đó ghi dấu, để
   bạn chỉ có quyền Hàng mới về cũng thấy ô đã xong — và thấy luôn ROAS hoà
   vốn mà KHÔNG thấy giá vốn. Chỉ ghi chiều "có", không bao giờ ghi "chưa":
   một máy chưa kéo đủ dữ liệu không được xoá dấu của máy khác.
   Trả về số dấu vừa ghi; gọi ở save() và sau mỗi lần kéo dữ liệu. */
function launchAutoMarks(){
  if (!may('launch')) return 0;
  const steps = launchSteps().filter(s => s.scope === 'sp' && LSTEP_AUTO.includes(s.kind));
  if (!steps.length) return 0;
  const giong = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
  let n = 0;
  launches().filter(L => !L.closed).forEach(L => launchProducts(L).forEach(p => steps.forEach(st => {
    const pr = launchProof(L, p, st);
    if (!pr) return;
    const id = lmarkId(L.id, p.id, st.id);
    let m = db.lmarks.find(x => x.id === id);
    const daXong = m && !m.deleted && !m.off && !m.pending;
    if (daXong && giong(m.val, pr.val)) return;
    if (!m){ m = {id}; db.lmarks.push(m); }
    Object.assign(m, {launchId: L.id, pid: p.id, step: st.id, auto: true, pending: false,
      off: false, deleted: false, val: pr.val, at: daXong ? m.at : today(),
      whoName: m.whoName || '', note: m.note || ''});
    stamp(m);
    n++;
  })));
  return n;
}

/* ============================================================
   THEO DÕI ĐỐI THỦ

   Dữ liệu của mục này KHÔNG nằm trong `db` và không đồng bộ: nó ở máy chủ
   (bảng rv_kw / rv_scan / rv_mine, xem api/lib.php), app hỏi khi mở trang
   và giữ trong `rv` dưới đây. Mỗi tuần một tác vụ quét Metric rồi gửi vào
   api/rival.php — app chỉ đọc và so sánh.

   Một "bản chụp" (scan) = danh sách sản phẩm đứng đầu của một từ khoá vào
   một ngày quét, đã xếp theo doanh số trong kỳ giảm dần. Mỗi sản phẩm:
     id, sid (mã SP, mã shop Shopee) · n (tên) · img · url · shop · mall
     p (giá bán) · pmin, pmax (giá thấp/cao nhất trong các phân loại)
     r, o (doanh số, lượt bán trong kỳ) · rp, op (kỳ liền trước, do Metric tính)
     rev, sold (tổng từ trước tới giờ) · rc, ra (số đánh giá, điểm)
   ============================================================ */
const rv = {state:null, scans:{}, vols:{}, sp:{}, desc:{}, err:'', asked:false, busy:false,
            shops:null, shHan:null, shErr:'', shBusy:false, shLuc:0};     // gian hàng đối thủ — xem rvShopView()
/* Bot ROAS theo giờ — số ở máy chủ (bot_view), không đồng bộ. Xem viewAdBot(). */
const botv = {data:null, err:'', busy:false, luc:0, shop:''};
/* 📈 Tổng quan QC — số ad_radar + mốc cải tiến (xem viewAdTong) */
const atv = {data:null, err:'', busy:false, luc:0};
/* ⚡ Flash Sale của Shop — kv fs_dexuat + fs_ds ở máy chủ (fs_view), xem viewFsale() */
const fsv = {data:null, err:'', busy:false, luc:0, tab:'sap', mo:''};
const BOT_MODE = {day:{t:'Đẩy', c:'ok'}, giu:{t:'Giữ', c:''}, siet:{t:'Siết', c:'warn'}, nhe:{t:'Siết nhẹ', c:'warn'}};
/* Khối giờ để đọc ROAS — Shopee quy doanh số về giờ RA ĐƠN, nên đọc từng giờ
   lẻ dễ lệch (click 23h, 0h mới ra đơn); gộp khối liền nhau mới đúng. */
const BOT_BLOCKS = [['00–01h',[0,1]],['02–05h',[2,3,4,5]],['06–10h',[6,7,8,9,10]],
                    ['11–15h',[11,12,13,14,15]],['16–20h',[16,17,18,19,20]],['21–23h',[21,22,23]]];
/* Ba cấp (26/11/2026): chính ("gôm xịt tóc") → tên hãng ("gôm Roug") → tên sản
   phẩm ("gôm Roug trắng"). Từ khoá cấp dưới gắn vào cấp trên qua `up` (không bắt buộc). */
const RV_KINDS = {main:'Từ khoá chính', brand:'Từ khoá tên hãng', sp:'Từ khoá tên sản phẩm'};
const RV_CAP = {main:0, brand:1, sp:2};
/* Chuỗi cấp trên của một từ khoá, từ gần tới xa: [hãng, chính] */
function rvUps(k){
  const out = [];
  for (let u = k && rvKwOf(k.up); u && out.length < 3 && !out.includes(u); u = rvKwOf(u.up)) out.push(u);
  return out;
}
const RV_SHOW = 10;                       // bảng mặc định hiện top mấy
/* Bao lâu quét một từ khoá (ngày) — máy chủ quyết định tới hạn (rvKwHan ở
   api/lib.php), app chỉ hiện. Ngắn là tên gắn cạnh nút từ khoá. */
const RV_TAN = {7:'Mỗi tuần', 14:'2 tuần một lần', 30:'Mỗi tháng'};
const RV_TAN_NGAN = {14:'2 tuần', 30:'tháng'};
const rvEvery = k => RV_TAN[k && k.every] ? +k.every : 7;
/* Một tháng (30 ngày) tốn khoảng bao nhiêu lượt Metric với các từ khoá đang bật */
const rvLuotThang = ks => Math.round(ks.filter(k => !k.off).reduce((a, k) => a + 30 / rvEvery(k), 0));

const rvKws   = () => (rv.state && rv.state.kws) || [];
const rvKwOf  = id => rvKws().find(k => k.id === id) || null;
/* Ảnh nhỏ của Shopee: thêm _tn vào cuối địa chỉ ảnh gốc */
const rvThumb = u => u ? u + '_tn' : '';
/* Ảnh Shopee theo cỡ. `u` là địa chỉ đầy đủ (Metric trả) hoặc chỉ là mã ảnh
   (trang Shopee trả). 'tn' ≈ 320px · 'md' ≈ 450px · mặc định là ảnh gốc. */
function rvImg(u, co){
  if (!u) return '';
  const goc = /^https?:\/\//.test(u) ? u : 'https://down-vn.img.susercontent.com/file/' + u;
  return goc + (co === 'tn' ? '_tn' : co === 'md' ? '@resize_w450_nl.webp' : '');
}
const rvPct   = (a, b) => b > 0 ? (a - b) / b * 100 : null;

/* ---- Mô tả sản phẩm đối thủ: chữ + ảnh chèn trong mô tả ----
   Máy chủ giữ một bản mới nhất mỗi sản phẩm (rv_spdesc), tải riêng khi cần —
   không đi kèm bản chụp giá vì dài. rv.desc[mã] = {date, dimgs, desc} | null
   (null = đã hỏi, máy chủ chưa có). */
async function loadDescs(ids, lai){
  const can = [...new Set(ids.map(String))].filter(i => /^\d+$/.test(i) && (lai || !(i in rv.desc)));
  if (!can.length) return;
  const r = await Server.rivalDesc(can);
  can.forEach(i => { rv.desc[i] = (r.desc || {})[i] || null; });
}
function rvDescHtml(d, nutZip){
  if (!d) return '';
  const a = d.dimgs || [];
  return `<div class="sec sm">Mô tả trên Shopee${a.length ? ' · ' + a.length + ' ảnh' : ''}<span class="ln"></span>${
      d.date ? `<span class="dim">đọc ngày ${esc(fmtDate(d.date))}</span>` : ''}${nutZip || ''}</div>
    ${a.length ? `<div class="rv-dimgs">${a.map(u => `<a href="${esc(rvImg(u))}" target="_blank" rel="noopener noreferrer" title="Mở ảnh gốc"><img src="${esc(rvImg(u, 'md'))}" alt="" referrerpolicy="no-referrer" loading="lazy"></a>`).join('')}</div>`
      : '<div class="dim">Mô tả không chèn ảnh nào.</div>'}
    ${d.desc ? `<details class="rv-desc"><summary>Chữ trong mô tả · ${d.desc.length.toLocaleString('vi-VN')} ký tự</summary><div class="rv-desct">${nl(d.desc)}</div></details>` : ''}`;
}

/* ---- Tải ảnh đối thủ về máy, gói thành một tệp .zip ----
   Ảnh nằm ở máy chủ ảnh của Shopee (cho phép tải từ trang khác — CORS *), trình
   duyệt tải thẳng, không qua máy chủ Hub. Zip "lưu nguyên" (ảnh vốn đã nén). */
const CRC_T = (() => { const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++){ let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t; })();
function crc32(b){ let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipBlob(files){                        // [{name, data: Uint8Array}]
  const enc = new TextEncoder(), parts = [], cen = [];
  const d = new Date(), gio = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const ngay = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  let off = 0;
  files.forEach(f => {
    const nm = enc.encode(f.name), c = crc32(f.data), n = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [10, gio, 2], [12, ngay, 2], [14, c, 4], [18, n, 4], [22, n, 4], [26, nm.length, 2]]
      .forEach(([o, v, w]) => w === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
    parts.push(h.buffer, nm, f.data);
    const e = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [12, gio, 2], [14, ngay, 2], [16, c, 4], [20, n, 4], [24, n, 4], [28, nm.length, 2], [42, off, 4]]
      .forEach(([o, v, w]) => w === 4 ? e.setUint32(o, v, true) : e.setUint16(o, v, true));
    cen.push(e.buffer, nm);
    off += 30 + nm.length + n;
  });
  const cs = cen.reduce((a, x) => a + x.byteLength, 0), z = new DataView(new ArrayBuffer(22));
  z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true);
  z.setUint32(12, cs, true); z.setUint32(16, off, true);
  return new Blob([...parts, ...cen, z.buffer], {type: 'application/zip'});
}
const tenTep = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'khong-ten';
const duoiAnh = b => b[0] === 0xFF && b[1] === 0xD8 ? 'jpg' : b[0] === 0x89 && b[1] === 0x50 ? 'png'
  : b[0] === 0x52 && b[8] === 0x57 ? 'webp' : b[0] === 0x47 && b[1] === 0x49 ? 'gif' : 'jpg';
/* sps: [{thu: 'thư mục' | '', n, shop, url, imgs, dimgs, desc}] — mỗi sản phẩm
   một thư mục (tải một sản phẩm thì để thẳng ngoài). `bao(da, tong)` để báo tiến độ. */
async function taiAnhZip(tenZip, sps, bao){
  const viec = [], tep = [], enc = new TextEncoder();
  sps.forEach(p => {
    const th = p.thu ? tenTep(p.thu) + '/' : '';
    (p.imgs || []).forEach((u, i) => viec.push({u, ten: th + 'anh-sp-' + String(i + 1).padStart(2, '0')}));
    (p.dimgs || []).forEach((u, i) => viec.push({u, ten: th + 'mo-ta-' + String(i + 1).padStart(2, '0')}));
    const txt = [p.n, p.shop ? 'Shop: ' + p.shop : '', p.url || '', '', p.desc || ''].filter((x, i) => x || i === 3).join('\n').trim();
    if (txt) tep.push({name: th + 'mo-ta.txt', data: enc.encode(txt + '\n')});
  });
  if (!viec.length) throw new Error('Không có ảnh nào để tải.');
  let da = 0, hong = 0, i = 0;
  const chay = async () => {
    while (i < viec.length){
      const v = viec[i++];
      try {
        const r = await fetch(rvImg(v.u), {credentials: 'omit', referrerPolicy: 'no-referrer'});
        if (!r.ok) throw new Error(r.status);
        const b = new Uint8Array(await r.arrayBuffer());
        tep.push({name: v.ten + '.' + duoiAnh(b), data: b});
      } catch(e){ hong++; }
      da++; if (bao) bao(da, viec.length);
    }
  };
  await Promise.all([chay(), chay(), chay(), chay()]);
  if (hong === viec.length) throw new Error('Không tải được ảnh nào (mất mạng, hay máy chủ ảnh Shopee chặn?).');
  tep.sort((a, b) => a.name.localeCompare(b.name));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(zipBlob(tep)); a.download = tenTep(tenZip) + '.zip';
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 10000);
  return {n: viec.length - hong, hong};
}

/* Gian hàng của mình: chủ đã đánh dấu (theo mã shop), hoặc trùng tên với một
   gian hàng đã khai trong Hub. Đánh dấu theo mã chứ không theo tên vì tên
   trên Metric hay khác tên mình đặt ("CINPLUS STORE CHÍNH HÃNG"). */
function rvIsMine(x){
  const m = (rv.state && rv.state.mine) || [];
  if (x.sid && m.some(s => String(s.id) === String(x.sid))) return true;
  const ten = norm(x.shop);
  return !!ten && shops().some(s => norm(s.name) === ten);
}

/* ---------- Trang sản phẩm Shopee: giá cuối sau voucher ----------
   Một bản chụp trang Shopee (`sp`, xem rvSpClean bên máy chủ) có bảng "Chi
   tiết giá" của ĐÚNG MỘT phân loại — cái Shopee chọn sẵn. Các phân loại khác
   Hub tự tính, theo đúng luật của voucher:
     · chỉ áp khi giá bán ≥ đơn tối thiểu
     · voucher theo % thì không vượt mức giảm tối đa
     · mỗi đơn một voucher shop → lấy cái giảm nhiều nhất trong các voucher
       shop đang phát; cộng thêm voucher Shopee / voucher quảng cáo nếu có
   Phân loại Shopee chọn sẵn thì dùng thẳng con số Shopee hiện (def.f). */
function rvVoucherGiam(v, p){
  if (!v || p < (v.min || 0)) return 0;
  if (v.val) return Math.min(v.val, p);
  if (!v.pct) return 0;
  const d = Math.round(p * v.pct / 100);
  return v.cap ? Math.min(d, v.cap) : d;
}
/* Voucher shop có tính được vào giá của ngày đọc không: không phải voucher
   hoàn xu, chưa dùng hết lượt, đã tới ngày bắt đầu và chưa hết hạn. Shopee
   liệt kê cả voucher "sắp diễn ra" — tính nó vào thì giá cuối thấp hơn thật.
   (Bản chụp cũ không có `start` → coi như đã bắt đầu.) */
function rvVoucherDung(v, sp){
  if (!v || v.coin || v.used >= 100) return false;
  if (!sp || !sp.date) return true;
  const dau = Date.parse(sp.date + 'T00:00:00+07:00') / 1000;      // 0 giờ ngày đọc, giờ VN
  if (isNaN(dau)) return true;
  return !(v.start && v.start >= dau + 86400) && !(v.end && v.end < dau);
}
function rvSpFinal(sp, m){
  const p = m.p || 0, parts = [];
  /* voucher shop: gom dòng "Voucher của Shop" trong bảng giá với danh sách voucher shop đang phát */
  const shopLine = (sp.lines || []).find(l => l.k === 'shop');
  const ung = (sp.vouchers || []).filter(v => rvVoucherDung(v, sp));
  if (shopLine && !ung.some(v => v.code && v.code === shopLine.code)) ung.push(shopLine);
  let tot = null, giam = 0;
  ung.forEach(v => { const d = rvVoucherGiam(v, p); if (d > giam){ giam = d; tot = v; } });
  if (giam) parts.push({k:'shop', lab:'Voucher của Shop', code: tot.code || '', amt: giam, moi: /mới/i.test(tot.lab || '')});
  (sp.lines || []).filter(l => l.k === 'platform' || l.k === 'ads').forEach(l => {
    const d = rvVoucherGiam(l, p);
    if (d) parts.push({k:l.k, lab:l.lab || 'Voucher Shopee', code:l.code || '', amt:d});
  });
  const v = parts.reduce((a, x) => a + x.amt, 0);
  return {f: Math.max(0, p - v), v, parts};
}
/* Tóm tắt một bản chụp trang Shopee: từng phân loại kèm giá cuối, phân loại
   rẻ nhất còn hàng (`re`), và phân loại Shopee chọn sẵn (`def`). */
function rvSpSum(sp){
  if (!sp) return null;
  const pct = (a, b) => b > 0 ? (b - a) / b * 100 : 0;
  let ms = (sp.models || []).map(m => Object.assign({}, m, {pb: m.pb || m.p}));
  if (!ms.length && sp.def && sp.def.f){          // sản phẩm không có phân loại
    const giamSp = (sp.lines || []).filter(l => l.k === 'sp' || l.k === 'other').reduce((a, l) => a + l.amt, 0);
    ms = [{n:'', p: Math.max(0, sp.def.pb - giamSp), pb: sp.def.pb, ok:true, mot:true}];
  }
  const rows = ms.map(m => {
    const laDef = !!m.mot || (!!sp.def && sp.def.n !== '' && m.n === sp.def.n);
    const t = rvSpFinal(sp, m);
    /* phân loại Shopee chọn sẵn: tin con số Shopee hiện hơn con số tự tính */
    if (laDef && sp.def.f && sp.def.f !== t.f){
      const dong = (sp.lines || []).filter(l => l.k !== 'sp' && l.k !== 'other' && l.amt);
      t.parts = dong.map(l => ({k:l.k, lab:l.lab, code:l.code, amt:l.amt}));
      t.v = t.parts.reduce((a, x) => a + x.amt, 0); t.f = sp.def.f;
    }
    return Object.assign(m, t, {def: laDef, giam: pct(t.f, m.pb), vPct: m.p ? t.v / m.p * 100 : 0});
  });
  const con = rows.filter(r => r.ok);
  const re = (con.length ? con : rows).slice().sort((a, b) => a.f - b.f)[0] || null;
  return {rows, re, def: rows.find(r => r.def) || null, n: rows.length, nOk: con.length,
          nhieuGia: new Set((con.length ? con : rows).map(r => r.f)).size > 1};
}
/* Bản chụp trang Shopee ứng với một lần quét Metric: bản mới nhất chưa tới
   lần quét kế sau (`next`), và bản ngay trước nó để so. */
function rvSpAt(id, next){
  const ds = rv.sp[id] || [];
  const i = ds.findIndex(s => !next || s.date < next.date);
  return i < 0 ? [null, null] : [ds[i], ds[i + 1] || null];
}
const rvPctTen = x => String(+x).replace('.', ',') + '%';
const rvVoucherTen = v => (v.val ? 'giảm ' + moneyShort(v.val) : 'giảm ' + rvPctTen(v.pct) + (v.cap ? ' tối đa ' + moneyShort(v.cap) : '')) +
                          (v.min ? ' cho đơn từ ' + moneyShort(v.min) : '');
/* Trang Shopee của một sản phẩm đổi gì giữa hai lần đọc.
   Mỗi dòng: {w, icon, cls, t} — `t` chưa kèm tên shop. */
function rvSpDiff(cur, prev, a, b){
  const out = [];
  if (!cur || !prev) return out;
  a = a || rvSpSum(cur); b = b || rvSpSum(prev);
  if (a.re && b.re && a.re.f !== b.re.f){
    const pc = rvPct(a.re.f, b.re.f);
    out.push({w: 75 + Math.min(20, Math.abs(pc)), icon:'🎟', cls: a.re.f < b.re.f ? 'bad' : 'ok',
      t: 'giá cuối sau voucher ' + (a.re.f < b.re.f ? 'giảm ' : 'tăng ') + money(b.re.f) + ' → ' + money(a.re.f) +
         ' (' + (pc > 0 ? '+' : '') + pc.toFixed(0) + '%)'});
  }
  const va = new Map((cur.vouchers || []).filter(v => !v.coin).map(v => [v.code, v]));
  const vb = new Map((prev.vouchers || []).filter(v => !v.coin).map(v => [v.code, v]));
  const them = [...va.values()].filter(v => !vb.has(v.code)), bo = [...vb.values()].filter(v => !va.has(v.code));
  if (them.length) out.push({w: 68, icon:'🎟', cls:'bad', t: 'thêm voucher shop: ' + them.slice(0, 3).map(rvVoucherTen).join('; ') +
                             (them.length > 3 ? ' và ' + (them.length - 3) + ' voucher nữa' : '')});
  if (bo.length && !them.length) out.push({w: 40, icon:'🎟', cls:'ok', t: 'bỏ ' + bo.length + ' voucher shop'});
  const sp = l => (l.lines || []).some(x => x.k === 'platform');
  if (sp(cur) !== sp(prev)) out.push({w: 50, icon:'🎟', cls: sp(cur) ? 'bad' : 'ok',
      t: sp(cur) ? 'được Shopee trợ giá thêm voucher' : 'hết được Shopee trợ giá voucher'});
  const ma = new Map(a.rows.map(r => [r.n, r])), mb = new Map(b.rows.map(r => [r.n, r]));
  const moi = a.rows.filter(r => !mb.has(r.n)), mat = b.rows.filter(r => !ma.has(r.n));
  if (moi.length) out.push({w: 62, icon:'🧩', cls:'acc', t: 'thêm ' + moi.length + ' phân loại: ' + moi.slice(0, 3).map(r => r.n + ' ' + moneyShort(r.p)).join(', ') +
                            (moi.length > 3 ? '…' : '')});
  if (mat.length) out.push({w: 45, icon:'🧩', cls:'', t: 'bỏ ' + mat.length + ' phân loại: ' + mat.slice(0, 3).map(r => r.n).join(', ') + (mat.length > 3 ? '…' : '')});
  const doiGia = a.rows.filter(r => mb.has(r.n) && mb.get(r.n).p !== r.p);
  if (doiGia.length) out.push({w: 58, icon:'🏷', cls:'', t: doiGia.length + ' phân loại đổi giá bán: ' +
      doiGia.slice(0, 2).map(r => r.n + ' ' + moneyShort(mb.get(r.n).p) + ' → ' + moneyShort(r.p)).join(', ') + (doiGia.length > 2 ? '…' : '')});
  const het = a.rows.filter(r => !r.ok && mb.has(r.n) && mb.get(r.n).ok);
  if (het.length) out.push({w: 48, icon:'📦', cls:'ok', t: het.length + ' phân loại vừa hết hàng: ' + het.slice(0, 3).map(r => r.n).join(', ')});
  const ia = (cur.imgs || []).slice(1).join(','), ib = (prev.imgs || []).slice(1).join(',');
  if (ia !== ib && ib) out.push({w: 42, icon:'🖼', cls:'', t: 'đổi bộ ảnh sản phẩm'});
  const ta = (cur.tags || []).filter(t => !(prev.tags || []).includes(t));
  if (ta.length) out.push({w: 55, icon:'⚡', cls:'bad', t: 'chạy thêm khuyến mãi: ' + ta.join(', ')});
  return out;
}

/* So bản chụp `cur` với bản trước `prev` (có thể không có).
   Số "từ lần quét trước" lấy bằng hiệu của TỔNG lượt bán / TỔNG doanh số —
   hai con số cộng dồn, nên hiệu của chúng đúng là phần bán thêm giữa hai lần
   quét, không phụ thuộc kỳ 30 ngày trượt của Metric. */
/* Lần quét BÙ: gửi lên sau ngày nó mang tên (tác vụ chọn một kỳ cũ trên
   Metric để có cái mà so). Thứ hạng và doanh số trong kỳ của nó là thật, nhưng
   giá, ảnh bìa và TỔNG đã bán là số của hôm quét bù chứ không phải hồi đó —
   nên không lấy hiệu tổng đã bán với một lần quét bù. `at` là giờ UTC. */
const rvLaBu = s => {
  const t = s && s.at && s.date ? Date.parse(s.at) : NaN;     // `at` hỏng thì coi như không phải bù, đừng làm sập trang
  return !isNaN(t) && new Date(t + 7 * 36e5).toISOString().slice(0, 10) > s.date;
};
function rvCompare(cur, prev, next){
  const bu = rvLaBu(prev) || rvLaBu(cur);
  const cu = new Map(((prev && prev.items) || []).map((x, i) => [x.id, Object.assign({rank:i + 1}, x)]));
  const rows = (cur.items || []).map((x, i) => {
    const o = cu.get(x.id) || null;
    const [sp, spPrev] = rvSpAt(x.id, next || null);
    const spSum = rvSpSum(sp), spPrevSum = rvSpSum(spPrev);
    return Object.assign({}, x, {
      sp, spPrev, spSum, spPrevSum, spCh: rvSpDiff(sp, spPrev, spSum, spPrevSum),
      rank: i + 1, prev: o, isNew: !!prev && !o, mine: rvIsMine(x),
      move: o ? o.rank - (i + 1) : 0,
      dSold: !bu && o && x.sold >= o.sold ? x.sold - o.sold : null,
      dRev:  !bu && o && x.rev  >= o.rev  ? x.rev  - o.rev  : null,
      imgNew:  !bu && !!(o && o.img && x.img && o.img !== x.img),
      nameNew: !bu && !!(o && o.n && o.n !== x.n),
      /* giá của lần trước — null khi dính lần quét bù (giá khi đó là giá hôm quét bù) */
      pCu: !bu && o && o.p ? o.p : null,
      gR: rvPct(x.r, x.rp), gO: rvPct(x.o, x.op)
    });
  });
  const con = new Set(rows.map(r => r.id));
  const out = prev ? [...cu.values()].filter(x => !con.has(x.id)) : [];
  return {rows, out, prev: prev || null, bu,
          days: prev && cur.to && prev.to ? Math.round((new Date(cur.to) - new Date(prev.to)) / 864e5) : null};
}

/* "Điều gì vừa đổi" — những việc đáng để mắt, xếp theo mức quan trọng.
   Mỗi dòng: {icon, cls, id (sản phẩm), text}. */
function rvChanges(cmp){
  const out = [], ten = r => (r.shop || 'shop ?') + ' — ' + cut(r.n, 46);
  /* Trang Shopee đọc dày hơn Metric (cả ngày sale), nên thay đổi ở đó vẫn
     báo dù chưa có lần quét Metric trước để so. */
  /* Lần đọc Shopee trước đó có thể khác ngày với lần quét Metric đem so
     (đọc thêm ngày sale) — khác thì ghi rõ là so với hôm nào. */
  const spDong = r => (r.spCh || []).forEach(c => out.push({w:c.w, icon:c.icon, cls:c.cls, id:r.id,
    text: ten(r) + ': ' + c.t + (r.spPrev && (!cmp.prev || r.spPrev.date !== cmp.prev.date)
            ? ' (so với lần đọc Shopee ' + fmtDate(r.spPrev.date).slice(0, 5) + ')' : '')}));
  if (!cmp.prev){
    cmp.rows.forEach(spDong);
    return out.sort((a, b) => b.w - a.w);
  }
  cmp.rows.forEach(r => {
    if (r.isNew) out.push({w: r.rank <= 10 ? 90 : 40, icon:'🆕', cls:'acc', id:r.id,
      text: ten(r) + ' mới vào top ' + RV_TOP_N + ', đứng hạng ' + r.rank});
    if (r.prev && Math.abs(r.move) >= 2 && (r.rank <= 10 || r.prev.rank <= 10))
      out.push({w: 60 + Math.abs(r.move), icon: r.move > 0 ? '⬆️' : '⬇️', cls: r.move > 0 ? 'warn' : 'ok', id:r.id,
        text: ten(r) + (r.move > 0 ? ' lên ' : ' tụt ') + Math.abs(r.move) + ' hạng (' + r.prev.rank + ' → ' + r.rank + ')'});
    if (r.pCu && r.p !== r.pCu){
      const pc = rvPct(r.p, r.pCu);
      out.push({w: 70 + Math.min(20, Math.abs(pc)), icon:'💰', cls: r.p < r.pCu ? 'bad' : 'ok', id:r.id,
        text: ten(r) + (r.p < r.pCu ? ' hạ giá ' : ' tăng giá ') + money(r.pCu) + ' → ' + money(r.p) +
              ' (' + (pc > 0 ? '+' : '') + pc.toFixed(0) + '%)'});
    }
    if (!cmp.bu && r.prev && r.prev.pmin && r.pmin !== r.prev.pmin)
      out.push({w: 50, icon:'🏷', cls:'', id:r.id,
        text: ten(r) + ': phân loại rẻ nhất ' + money(r.prev.pmin) + ' → ' + money(r.pmin)});
    if (!cmp.bu && r.prev && r.prev.pmax && r.pmax !== r.prev.pmax)
      out.push({w: 30, icon:'🏷', cls:'', id:r.id,
        text: ten(r) + ': phân loại đắt nhất ' + money(r.prev.pmax) + ' → ' + money(r.pmax)});
    spDong(r);
    if (r.imgNew)  out.push({w: 65, icon:'🖼', cls:'acc', id:r.id, text: ten(r) + ' đổi ảnh bìa'});
    if (r.nameNew) out.push({w: 45, icon:'✏️', cls:'', id:r.id, text: ten(r) + ' đổi tên sản phẩm'});
  });
  cmp.out.forEach(x => out.push({w: x.rank <= 10 ? 80 : 35, icon:'📉', cls:'ok', id:x.id,
    text: (x.shop || 'shop ?') + ' — ' + cut(x.n, 46) + ' rớt khỏi top ' + RV_TOP_N + ' (trước đứng hạng ' + x.rank + ')'}));
  return out.sort((a, b) => b.w - a.w);
}
const RV_TOP_N = 20;
const cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

/* Tên một khoảng giá: "50k – 75k", "dưới 10k", "từ 5tr". Metric trả from/to;
   khoảng cuối không có `to` (máy chủ ghi 0). */
function rvGiaTen(g){
  if (!g.f) return 'dưới ' + moneyShort(g.t);
  if (!g.t) return 'từ ' + moneyShort(g.f);
  return moneyShort(g.f) + ' – ' + moneyShort(g.t);
}
/* Bảng khoảng giá của một bản chụp: tỉ trọng doanh số và lượt bán của từng
   khoảng trong CẢ thị trường của từ khoá, khoảng nào đứng đầu, và trong top
   đang xem có mấy sản phẩm (và sản phẩm nào của mình) rơi vào khoảng đó. */
function rvPrice(cur, rows){
  const ds = ((cur.extra && cur.extra.price) || []).filter(g => g.r || g.o);
  if (!ds.length) return null;
  const tR = ds.reduce((a, g) => a + g.r, 0), tO = ds.reduce((a, g) => a + g.o, 0);
  const mR = Math.max(...ds.map(g => g.r)), mO = Math.max(...ds.map(g => g.o));
  const trong = (g, p) => p >= g.f && (!g.t || p < g.t);
  const out = ds.map(g => Object.assign({}, g, {
    ten: rvGiaTen(g), sR: tR ? g.r / tR * 100 : 0, sO: tO ? g.o / tO * 100 : 0,
    wR: mR ? g.r / mR * 100 : 0, wO: mO ? g.o / mO * 100 : 0, topR: g.r === mR, topO: g.o === mO,
    n: rows.filter(r => trong(g, r.p)).length, mine: rows.filter(r => r.mine && trong(g, r.p))
  }));
  return {rows: out, topR: out.find(g => g.topR), topO: out.find(g => g.topO)};
}

/* Báo cáo chữ của một từ khoá — để dán vào Zalo/Telegram */
function rvReportText(kw, cur, cmp, vol){
  const L = ['🎯 ĐỐI THỦ — "' + kw.kw + '"',
             'Quét ngày ' + fmtDate(cur.date) + (cur.from ? ' · số Metric ' + fmtDate(cur.from).slice(0,5) + '–' + fmtDate(cur.to).slice(0,5) : '')];
  const tg = (a, b) => { const v = rvPct(a, b); return v == null ? '' : ' (' + (v >= 0 ? '▲' : '▼') + Math.abs(v).toFixed(0) + '%)'; };
  const m = cur.extra && cur.extra.market, gia = rvPrice(cur, cmp.rows);
  if (vol && vol.vol != null) L.push('Lượt tìm kiếm: ' + vol.vol.toLocaleString('vi-VN') + ' / 14 ngày');
  if (m) L.push('Thị trường: doanh số ' + moneyShort(m.r) + tg(m.r, m.rp) + ' · ' + m.o.toLocaleString('vi-VN') + ' lượt bán' + tg(m.o, m.op) +
                ' · ' + m.np + ' sản phẩm, ' + m.ns + ' gian hàng');
  if (gia) L.push('Khoảng giá: doanh số cao nhất ' + gia.topR.ten + ' (' + gia.topR.sR.toFixed(0) + '%) · nhiều lượt bán nhất ' +
                  gia.topO.ten + ' (' + gia.topO.sO.toFixed(0) + '%)');
  L.push('');
  cmp.rows.slice(0, RV_SHOW).forEach(r => {
    L.push(r.rank + '. ' + (r.mine ? '⭐ ' : '') + (r.shop || '?') + ' — ' + cut(r.n, 50));
    const g = r.spSum && r.spSum.re;
    if (g) L.push('   Giá cuối ' + (r.spSum.nhieuGia ? 'từ ' : '') + money(g.f) + ' (giảm ' + g.giam.toFixed(0) + '% so với giá gốc ' + money(g.pb) +
                  (g.v ? ', trong đó voucher ' + moneyShort(g.v) : '') + ') · ' + r.spSum.n + ' phân loại');
    L.push('   ' + money(r.p) + (r.pmin && r.pmin !== r.pmax ? ' (' + moneyShort(r.pmin) + '–' + moneyShort(r.pmax) + ')' : '') +
           ' · DS ' + moneyShort(r.r) + (r.gR != null ? ' (' + (r.gR >= 0 ? '▲' : '▼') + Math.abs(r.gR).toFixed(0) + '%)' : '') +
           ' · ' + r.o.toLocaleString('vi-VN') + ' lượt bán' +
           (r.dSold != null ? ' · từ lần trước +' + r.dSold.toLocaleString('vi-VN') : ''));
  });
  const ch = rvChanges(cmp);
  if (ch.length){ L.push('', 'ĐIỀU GÌ VỪA ĐỔI' + (cmp.prev ? ' (so với ' + fmtDate(cmp.prev.date) + ')' : '')); ch.slice(0, 12).forEach(c => L.push(c.icon + ' ' + c.text)); }
  return L.join('\n');
}

/* ---------- Gian hàng đối thủ ----------
   Thẻ thứ hai của trang Theo dõi đối thủ. Số đến từ trang "Theo dõi đối thủ"
   của Metric (một lần Phân tích = 1 lượt cho mọi gian hàng), xem rvShopSave()
   ở api/lib.php. Mỗi gian hàng có các bản chụp, mới nhất trước:
     {date, from, to, at, sum:{r, rp, o, op, np, wk}, top:[…], new:[…]}
   top = sản phẩm bán chạy nhất (xếp theo doanh số kỳ), new = sản phẩm mới
   lên kệ nhất; từng sản phẩm cùng khuôn với sản phẩm của bản chụp từ khoá. */
const RV_SH_MOI = 60;                     // lên kệ trong chừng này ngày thì còn coi là "mới"
const RV_SH_SAU = 60;                     // quét sâu: tối đa mấy sản phẩm mỗi gian hàng (RV_SH_SAU bên PHP)
const RV_SH_DAU = 20;                     // "nhóm bán chạy nhất" khi đã quét sâu (top 60)
/* Tần suất quét sâu từng gian hàng (ngày) — máy chủ quyết tới hạn (rvShopHan) */
const RV_SH_SAU_TAN = {0:'Không quét sâu', 7:'Mỗi tuần', 14:'2 tuần một lần', 30:'Mỗi tháng'};
const rvShops = () => rv.shops || [];
const rvCachNgay = (a, b) => { const x = Date.parse(a), y = Date.parse(b); return isNaN(x) || isNaN(y) ? null : Math.round((x - y) / 864e5); };
/* Ngày quét đang xem, và với từng gian hàng: bản chụp ngày đó + bản ngay
   trước để so. Gian hàng không có bản chụp đúng ngày đó thì không hiện. */
function rvShopView(){
  const all = rvShops();
  const dates = [...new Set(all.flatMap(sh => sh.scans.map(c => c.date)))].sort().reverse();
  const date = dates.includes(ui.rvShDate) ? ui.rvShDate : dates[0] || '';
  const rows = [];
  all.forEach(sh => {
    const i = sh.scans.findIndex(c => c.date === date);
    if (i < 0) return;
    const cur = sh.scans[i], prev = sh.scans[i + 1] || null, next = i > 0 ? sh.scans[i - 1] : null;
    const goi = (c, k) => c ? {date:c.date, at:c.at, to:c.to, items:c[k] || []} : null;
    /* Quét sâu (top 60 của riêng shop này): lấy lần gần nhất không muộn hơn
       ngày đang xem — đang xem lần mới nhất thì lấy lần quét sâu mới nhất dù
       nó làm sau đó vài hôm. Không có thì dùng 5 sản phẩm của trang Theo dõi. */
    const dsSau = sh.deep || [];
    const j = date === dates[0] ? (dsSau.length ? 0 : -1) : dsSau.findIndex(d => d.date <= date);
    const sau = j >= 0 ? dsSau[j] : null, sauTruoc = j >= 0 ? dsSau[j + 1] || null : null;
    const top = sau ? rvCompare(sau, sauTruoc, j > 0 ? dsSau[j - 1] : null) : rvCompare(goi(cur, 'top'), goi(prev, 'top'), next);
    /* Vừa lên kệ = lần quét trước chưa thấy ở đâu, và ngày lên kệ mới hơn mọi
       sản phẩm lần trước đã thấy (không thì chỉ là sản phẩm cũ trồi lên vì
       shop gỡ bớt hàng). */
    const daThay = new Set(prev ? prev.top.concat(prev.new).map(x => x.id) : []);
    const moiNhat = prev ? prev.new.reduce((m, x) => x.created > m ? x.created : m, '') : '';
    const nw = rvCompare(goi(cur, 'new'), goi(prev, 'new'), next).rows.map(r => Object.assign(r, {
      tuoi: r.created ? rvCachNgay(cur.date, r.created) : null,
      vuaLen: !!prev && !daThay.has(r.id) && !!r.created && r.created > moiNhat}));
    const sm = cur.sum || {};
    rows.push({sh, cur, prev, top, nw, sum: sm, sau, sauTruoc, gR: rvPct(sm.r, sm.rp), gO: rvPct(sm.o, sm.op),
               dNp: prev && prev.sum && prev.sum.np ? (sm.np || 0) - prev.sum.np : null,
               moi: nw.filter(r => r.tuoi != null && r.tuoi <= RV_SH_MOI)});
  });
  rows.sort((a, b) => (b.sum.r || 0) - (a.sum.r || 0));
  const chon = rows.find(r => r.sh.id === ui.rvShop) || null;
  return {dates, date, rows, chon, xem: chon ? [chon] : rows,
          prevDate: rows.map(r => r.prev && r.prev.date).filter(Boolean).sort().pop() || '',
          coSau: rows.some(r => r.sau)};
}
/* "Điều gì vừa đổi" của một gian hàng — cùng khuôn rvChanges: {w, icon, cls, id, text} */
function rvShopChanges(row){
  const out = [], ten = row.sh.name, sp = r => ten + ' — ' + cut(r.n, 46);
  const them = (w, icon, cls, id, text) => out.push({w, icon, cls, id, text});
  if (row.gR != null && Math.abs(row.gR) >= 20)
    them(55 + Math.min(30, Math.abs(row.gR) / 3), row.gR > 0 ? '📈' : '📉', row.gR > 0 ? 'bad' : 'ok', '',
      ten + ': doanh số kỳ ' + (row.gR > 0 ? 'tăng ' : 'giảm ') + Math.abs(row.gR).toFixed(0) + '% so với kỳ liền trước (' +
      moneyShort(row.sum.rp) + ' → ' + moneyShort(row.sum.r) + ')');
  if (row.dNp)
    them(52, '📦', '', '', ten + ': số sản phẩm đang bán ' + (row.sum.np - row.dNp) + ' → ' + row.sum.np +
      ' (' + (row.dNp > 0 ? '+' : '') + row.dNp + ')');
  row.nw.filter(r => r.vuaLen).forEach(r =>
    them(95, '🆕', 'acc', r.id, ten + ' vừa lên kệ: ' + cut(r.n, 50) + ' — giá ' + money(r.p) + ', lên kệ ' + fmtDate(r.created).slice(0, 5)));
  const da = new Set();
  const spDong = r => { if (da.has(r.id)) return; da.add(r.id);
    (r.spCh || []).forEach(c => them(c.w, c.icon, c.cls, r.id, sp(r) + ': ' + c.t)); };
  /* Có quét sâu thì danh sách dài 60: chỉ báo vào/rớt/lên xuống hạng quanh
     nhóm đầu (RV_SH_DAU) và lên xuống từ 2 hạng — không thì ngập thông báo. */
  const dau = r => r.rank <= RV_SH_DAU || (r.prev && r.prev.rank <= RV_SH_DAU);
  row.top.rows.forEach(r => {
    if (r.isNew && r.rank <= RV_SH_DAU) them(85, '🔥', 'acc', r.id, sp(r) + ' mới vào nhóm bán chạy nhất của shop, hạng ' + r.rank);
    else if (r.prev && r.move && dau(r) && (!row.sau || Math.abs(r.move) >= 2)) them(60 + Math.abs(r.move), r.move > 0 ? '⬆️' : '⬇️', r.move > 0 ? 'warn' : 'ok', r.id,
      sp(r) + (r.move > 0 ? ' lên ' : ' tụt ') + 'hạng trong shop (' + r.prev.rank + ' → ' + r.rank + ')');
    if (r.pCu && r.p !== r.pCu){
      const pc = rvPct(r.p, r.pCu);
      them(70 + Math.min(20, Math.abs(pc)), '💰', r.p < r.pCu ? 'bad' : 'ok', r.id,
        sp(r) + (r.p < r.pCu ? ' hạ giá ' : ' tăng giá ') + money(r.pCu) + ' → ' + money(r.p) + ' (' + (pc > 0 ? '+' : '') + pc.toFixed(0) + '%)');
    }
    spDong(r);
    if (r.imgNew)  them(65, '🖼', 'acc', r.id, sp(r) + ' đổi ảnh bìa');
    if (r.nameNew) them(45, '✏️', '', r.id, sp(r) + ' đổi tên sản phẩm');
  });
  row.nw.forEach(spDong);
  row.top.out.filter(x => x.rank <= RV_SH_DAU).forEach(x => them(58, '📉', 'ok', x.id, ten + ' — ' + cut(x.n, 46) + ' rớt khỏi nhóm bán chạy nhất của shop (trước đứng hạng ' + x.rank + ')'));
  return out;
}

;(window.__KH_BUILD = window.__KH_BUILD || []).push(["js/state.js", "a148cfb8"]);
