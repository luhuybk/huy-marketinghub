/* Đóng gói Marketing Hub để đưa lên máy chủ (Hostinger…).

   Chạy:  node build.js            — chỉ dựng, ra thư mục dist/
          node build.js --deploy   — dựng xong đẩy luôn lên nhánh `deploy`

   dist/ là đúng những gì public_html cần chứa. Nhánh `deploy` trên GitHub
   chứa y hệt dist/ ở gốc nhánh, để Hostinger `git pull` thẳng vào
   public_html — không còn phải xoá thư mục rồi upload tay nữa.

   Chỉ những tệp cần cho người dùng mới vào dist/. Mã nguồn phụ trợ
   (build.js, serve.js, README, tools/) ở lại trên máy: đưa lên máy chủ
   là ai cũng tải về đọc được.                                        */
const fs   = require('fs');
const path = require('path');
const crypto = require('crypto');
const {execFileSync} = require('child_process');
const os = require('os');

const dir  = __dirname;
const DIST = path.join(dir, 'dist');
const read = p => fs.readFileSync(path.join(dir, p), 'utf8');

const JS = ['js/state.js','js/shopee.js','js/charts.js','js/api.js','js/sync.js',
            'js/views.js','js/app.js'];

/* ---------- mã phiên bản: đổi khi và chỉ khi mã nguồn đổi ---------- */
const srcFiles = ['index.html', 'css/style.css', 'radar.html', ...JS];
const VERSION = crypto.createHash('sha1')
  .update(srcFiles.map(read).join('\0')).digest('hex').slice(0, 8);

/* ---------- kiểm cú pháp trước khi đóng gói ----------
   Thà dừng ở đây còn hơn để một dấu ngoặc thiếu biến thành trang trắng
   trên điện thoại, lúc đó không có cách nào biết hỏng ở đâu.          */
try {
  new Function(JS.map(f => read(f)).join('\n;\n'));
} catch(e){
  console.error('\n✗ Mã JavaScript có lỗi cú pháp — chưa dựng gì cả:\n  ' + e.message + '\n');
  process.exit(1);
}

/* ---------- dist/ ---------- */
fs.rmSync(DIST, {recursive:true, force:true});
const put = (rel, data) => {
  const f = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(f), {recursive:true});
  fs.writeFileSync(f, data);
};
const copy = rel => put(rel, fs.readFileSync(path.join(dir, rel)));

/* index.html: gắn ?v= vào css/js để trình duyệt không dùng bản cũ sau khi cập nhật */
put('index.html', read('index.html')
  .replace('href="css/style.css"', () => `href="css/style.css?v=${VERSION}"`)
  .replace(/src="(js\/[a-z]+\.js)"/g, (_, p) => `src="${p}?v=${VERSION}"`));

copy('css/style.css');

/* Mỗi tệp JS mang theo mã phiên bản của bản dựng này.
   Vì sao cần: 6 tệp JS là 6 lượt tải riêng, mỗi lượt được trình duyệt (hoặc
   máy chủ) nhớ đệm ở một thời điểm khác nhau. Lẫn một tệp cũ với năm tệp mới
   là app hỏng theo kiểu khó hiểu nhất — thanh bên trống, bấm nút không thấy
   gì, mà bảng điều khiển thì báo một lỗi chẳng liên quan.
   Có mã này thì boot() phát hiện ngay và tự tải lại (xem js/app.js). */
JS.forEach(f => put(f, read(f) +
  `\n;(window.__KH_BUILD = window.__KH_BUILD || []).push([${JSON.stringify(f)}, ${JSON.stringify(VERSION)}]);\n`));
/* radar.html — trang Radar của Báo cáo Ads, Hub nhúng trong khung (xem radarBox() ở js/app.js) */
copy('radar.html');
copy('manifest.webmanifest');
copy('icon.svg');

/* api/: máy chủ đăng nhập + đồng bộ.
   KHÔNG chép config.php — mã mật khẩu của bạn chỉ nằm trên máy chủ,
   không đi qua git và không nằm trong thư mục dựng. */
['api/index.php', 'api/lib.php', 'api/cron.php', 'api/tg.php', 'api/ingest.php', 'api/rival.php', 'api/bot.php', 'api/chat.php', 'api/img.php', 'api/xuat.php', 'api/push_hub.py',
 'api/config.example.php', 'api/.htaccess'].forEach(copy);

/* ---------- cấu hình máy chủ ---------- */
put('.htaccess', `# Marketing Hub — cấu hình cho Apache/LiteSpeed (Hostinger)

# --- mã nguồn phụ trợ: không bao giờ được trả về ---
# Mấy tệp này lẽ ra không nằm trong dist/. Nhưng nếu ai đó upload nhầm cả
# thư mục nguồn thì chúng sẽ phơi ra internet — chặn sẵn ở đây.
<FilesMatch "^(build\.js|serve\.js|README\.md|package(-lock)?\.json|\.gitignore)$">
  Require all denied
  Order allow,deny
  Deny from all
</FilesMatch>
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteRule ^(tools|\.claude|\.git)/ - [F,L]
</IfModule>

# --- luôn dùng https ---
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{HTTPS} !=on
  RewriteCond %{HTTP:X-Forwarded-Proto} !https
  RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
</IfModule>

# --- kiểu tệp (một số máy chủ chưa biết .webmanifest) ---
<IfModule mod_mime.c>
  AddType application/manifest+json .webmanifest
  AddType text/javascript           .js
  AddType image/svg+xml             .svg
  AddCharset UTF-8 .html .css .js .json .webmanifest
</IfModule>

# --- nén ---
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript application/manifest+json image/svg+xml
</IfModule>

# --- bộ nhớ đệm ---
<IfModule mod_headers.c>
  # css/js luôn kèm ?v=… nên giữ lâu được; đổi mã nguồn là đổi địa chỉ
  <FilesMatch "\\.(css|js)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
  <FilesMatch "\\.(png|svg)$">
    Header set Cache-Control "public, max-age=2592000"
  </FilesMatch>
  # hai tệp này phải luôn hỏi lại máy chủ, nếu không sẽ kẹt ở bản cũ
  <FilesMatch "^(index\\.html|radar\\.html|manifest\\.webmanifest)$">
    Header set Cache-Control "no-cache, must-revalidate"
  </FilesMatch>
  # app riêng tư — đừng để bị lập chỉ mục
  Header set X-Robots-Tag "noindex, nofollow"
  Header set X-Content-Type-Options "nosniff"
  Header set Referrer-Policy "no-referrer"
</IfModule>

# --- không cho liệt kê thư mục ---
Options -Indexes
DirectoryIndex index.html

# --- chặn các tệp không nên lộ ---
<FilesMatch "^\\.|\\.(sql|md|json)$">
  Require all denied
</FilesMatch>
`);

put('robots.txt', 'User-agent: *\nDisallow: /\n');

/* ---------- báo cáo ---------- */
const walk = d => fs.readdirSync(d, {withFileTypes:true}).flatMap(e =>
  e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(DIST);
const total = files.reduce((s,f) => s + fs.statSync(f).size, 0);

console.log(`✓ dist/  ${files.length} tệp · ${Math.round(total/1024)} KB · phiên bản ${VERSION}`);

/* ============================================================
   --deploy: đẩy nội dung dist/ lên nhánh `deploy`

   Vì sao có nhánh riêng: `main` chứa mã nguồn (build.js, serve.js, README,
   tools/) — những thứ KHÔNG được nằm trên máy chủ, vì ai cũng tải về đọc
   được. Nhánh `deploy` chỉ chứa đúng dist/, nên Hostinger kéo nguyên nhánh
   về public_html là xong, không phải lọc gì.

   Cách dựng: KHÔNG đổi nhánh, không dùng worktree, không đụng một sợi tóc
   nào của thư mục làm việc. Chỉ nhét từng file vào kho đối tượng của git rồi
   tự tay ghép cây và commit. Lý do rất thực tế: lệnh dựng hay được gõ giữa
   lúc đang sửa dở, mà `git checkout` giữa lúc đó thì hoặc là báo lỗi, hoặc
   là bỏ nhánh bạn đang đứng ở một chỗ bạn không ngờ tới.

   Điều quan trọng nhất của cả cách làm này: `git pull` CHỈ đụng vào file
   mà git quản lý. api/config.php và kolhub-data/ không nằm trong nhánh, nên
   mỗi lần cập nhật chúng nằm im — đó chính là chỗ dữ liệu hay bị mất trước
   đây, khi cập nhật nghĩa là xoá sạch public_html rồi upload lại.
   ============================================================ */
if (process.argv.includes('--deploy')) deploy();

function deploy(){
  const git = (args, env) => execFileSync('git', args,
    {cwd: dir, encoding: 'utf8', env: env || process.env,
     stdio: ['ignore','pipe','pipe']}).trim();
  /* Bản "hỏi thử": im lặng khi không có câu trả lời. rev-parse một nhánh
     chưa tồn tại là chuyện bình thường ở lần đẩy đầu tiên, nhưng git vẫn
     kêu "fatal: Needed a single revision" ra màn hình — đọc rất giống hỏng. */
  const thu = (args, env) => {
    try { return execFileSync('git', args,
      {cwd: dir, encoding:'utf8', env: env || process.env,
       stdio:['ignore','pipe','ignore']}).trim(); }
    catch(e){ return null; }
  };

  if (!thu(['rev-parse','--git-dir'])){
    console.error('\n✗ Thư mục này chưa phải kho git — chưa đẩy được.\n'); process.exit(1);
  }

  /* Tên người commit. Máy này chưa đặt `git config user.email` thì git tự
     đoán từ tên máy, và có máy nó đoán ra thứ chính git từ chối. Lấy tạm tên
     của commit gần nhất là xong — không phải bắt bạn đi cấu hình git chỉ để
     đẩy một bản dựng. */
  const env = Object.assign({}, process.env, {GIT_INDEX_FILE: ''});
  if (!thu(['var','GIT_AUTHOR_IDENT'])){
    const ten = thu(['log','-1','--format=%an']) || 'Marketing Hub';
    const mail = thu(['log','-1','--format=%ae']) || 'kolhub@localhost';
    Object.assign(env, {GIT_AUTHOR_NAME: ten, GIT_AUTHOR_EMAIL: mail,
                        GIT_COMMITTER_NAME: ten, GIT_COMMITTER_EMAIL: mail});
  }

  /* Một bảng mục lục riêng trong thư mục tạm: bảng mục lục thật của bạn
     (những gì đã `git add`) không bị đụng tới. */
  const idx = path.join(os.tmpdir(), 'kolhub-deploy-index-' + process.pid);
  fs.rmSync(idx, {force:true});
  env.GIT_INDEX_FILE = idx;

  let commit;
  try {
    files.forEach(f => {
      const rel  = path.relative(DIST, f).split(path.sep).join('/');
      const hash = git(['hash-object','-w','--', f], env);
      git(['update-index','--add','--cacheinfo', `100644,${hash},${rel}`], env);
    });
    const tree = git(['write-tree'], env);

    const parent = thu(['rev-parse','--verify','refs/heads/deploy^{commit}']);
    if (parent && thu(['rev-parse', parent + '^{tree}']) === tree){
      console.log(`\n· nhánh deploy đã đúng bản ${VERSION} rồi — không tạo commit mới.`);
      return day();
    }
    const msg = `Bản dựng ${VERSION}`;
    commit = git(parent ? ['commit-tree', tree, '-p', parent, '-m', msg]
                        : ['commit-tree', tree, '-m', msg], env);
    git(['update-ref', 'refs/heads/deploy', commit, parent || ''], env);
    console.log(`\n✓ nhánh deploy → ${commit.slice(0,7)}  (${msg})`);
  } catch(e){
    console.error('\n✗ Không dựng được nhánh deploy:\n  ' +
                  String(e.stderr || e.message).trim().split('\n')[0] + '\n');
    process.exit(1);
  } finally {
    fs.rmSync(idx, {force:true});
  }
  day();

  function day(){
    try {
      execFileSync('git', ['push','origin','deploy'],
        {cwd: dir, stdio: ['ignore','ignore','pipe']});
      console.log('✓ đã đẩy lên GitHub. Hostinger sẽ tự kéo về trong khoảng một phút.');
    } catch(e){
      console.error('✗ đẩy lên GitHub không được:\n  ' +
                    String(e.stderr || e.message).trim().split('\n').slice(-1)[0]);
      console.error('  Đẩy tay:  git push origin deploy');
    }
  }
}
