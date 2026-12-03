# Migrate ccq-tracker: GitHub Pages + `db.enc.json` → MongoDB Atlas + Vercel

Hiện trạng (`origin/master`): site tĩnh trên GitHub Pages, dữ liệu nằm trong `public/db.enc.json`
(AES-GCM, passphrase). Sửa trên web = commit qua GitHub API bằng PAT, deploy lại 1–2 phút.
Cron NAV chạy trên GitHub Actions (`pages.yml`).

Đích: dữ liệu trên **MongoDB Atlas M0**, UI + API trên **Vercel**, **đăng nhập 1 tài khoản admin**
mới xem/sửa được data.

---

## 1. Kiến trúc

Trình duyệt không nói chuyện thẳng với MongoDB được, còn Atlas Data API (HTTP) đã EOL 09/2025
→ bắt buộc có một lớp API mỏng.

| Thành phần | Chọn | Lý do |
|---|---|---|
| DB | **Atlas M0 (free) `ccq-tracker-cluster`, AWS Hong Kong (AP_EAST_1)**, dùng lại cluster sẵn có của Project 0 (mỗi project chỉ được 1 M0) | Free không hết hạn, không cần thẻ. Gói free giới hạn 512MB; data hiện tại khoảng 35KB. |
| API + host UI | **Vercel Hobby**: `public/` + function trong `api/` | Driver `mongodb` chính chủ chạy trên Node runtime. Cron 1 lần/ngày có sẵn. Bỏ được Pages + workflow. |
| Mô hình dữ liệu | **1 document = nguyên JSON hiện tại** `{_id:"portfolio", funds, transactions, nav, fees, version}` | `store.js`, `calc.js` và test không đổi. `version` thay cho `sha` (optimistic lock). |
| Auth | **Form đăng nhập + cookie phiên do API tự ký (HMAC)**, chỉ dùng `node:crypto` | Không thêm nhà cung cấp hay thư viện auth. |

Phương án đã loại:

| Phương án | Vì sao không |
|---|---|
| Cloudflare Worker | Driver Mongo trên Workers chưa chắc chạy ổn, phải thử trước. |
| Tách collection (`transactions`, `nav`…) | Chỉ đáng khi cần query/dashboard trong Compass/Charts. Mỗi năm chỉ thêm khoảng 750 điểm NAV, 1 document dùng được nhiều chục năm. |
| Auth0 / Clerk / NextAuth | Thừa với 1 tài khoản, lại thêm một free tier có thể hết hạn. |
| Basic Auth | Không có đăng xuất, hộp thoại trình duyệt xấu. |

---

## 2. Đăng nhập

| Phần | Thiết kế |
|---|---|
| Tài khoản | Env `ADMIN_USER` + `ADMIN_PASS_HASH` (scrypt, `salt:hash`). Không lưu password thô. Đổi mật khẩu = đổi env + redeploy. |
| Đăng nhập | `POST /api/login {user, pass}` → đúng thì `Set-Cookie: ccq_session`. |
| Phiên | Stateless: `exp.HMAC(exp, SESSION_SECRET)`, 30 ngày. Đổi `SESSION_SECRET` = đăng xuất mọi thiết bị. |
| Cookie | `HttpOnly; Secure; SameSite=Strict; Path=/`. JS không đọc được (XSS không lấy được phiên), `Strict` chặn CSRF. |
| Kiểm tra | `api/db.js`, `api/refresh-nav.js` gọi `requireSession(req)`, sai thì trả 401. |
| Đăng xuất | `POST /api/logout` → xoá cookie (`Max-Age=0`). |
| Chống dò mật khẩu | Document `{_id:"login", fails, lockedUntil}` trong Mongo: sai 5 lần thì khoá 15 phút. Khoá tính chung cho tất cả: kẻ dò có thể làm admin bị khoá 15 phút. Gặp thật thì đổi sang khoá theo IP. |
| UI | `/api/db` trả 401 thì hiện form đăng nhập. Bỏ nút **Token**, thêm nút **Đăng xuất**. |

`api/_auth.js`:

```js
import { scryptSync, timingSafeEqual, createHmac, randomBytes } from "node:crypto";

const DAY = 86400_000;
const sign = (exp) => createHmac("sha256", process.env.SESSION_SECRET).update(String(exp)).digest("base64url");
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function checkPassword(user, pass) {
  const [salt, hash] = process.env.ADMIN_PASS_HASH.split(":");
  const got = scryptSync(String(pass), salt, 64).toString("hex");
  // `&` không phải `&&`: luôn so cả hai vế để thời gian phản hồi không lộ username đúng/sai.
  return same(String(user), process.env.ADMIN_USER) & same(got, hash);
}

export function sessionCookie() {
  const exp = Date.now() + 30 * DAY;
  return `ccq_session=${exp}.${sign(exp)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${30 * 86400}`;
}

export function requireSession(req) {
  const m = /(?:^|;\s*)ccq_session=(\d+)\.([\w-]+)/.exec(req.headers.cookie ?? "");
  return !!m && Number(m[1]) > Date.now() && same(m[2], sign(m[1]));
}

export const hashPassword = (pass, salt = randomBytes(16).toString("hex")) =>
  `${salt}:${scryptSync(pass, salt, 64).toString("hex")}`;
```

Tạo hash một lần trên máy:

```bash
node -e "import('./api/_auth.js').then(m=>console.log(m.hashPassword(process.argv[1])))" '<mật khẩu>'
```

Cron và backup **không** đi qua login: cron Vercel dùng `CRON_SECRET`, workflow backup dùng một
Mongo user chỉ đọc riêng.

---

## 3. Các bước

| # | Việc | Coi là xong khi |
|---|---|---|
| 0 | Đưa local về `origin/master` (local đang là history cũ, không có commit chung với origin). Bỏ `MIGRATION-CLOUDFLARE.md`. **Ngừng sửa dữ liệu trên web** cho tới khi cutover xong. | Local khớp origin |
| 1 | ✅ Dùng lại `ccq-tracker-cluster` (M0, Hong Kong). Tạo user `ccq-app` (`readWrite` trên db `ccq`) + user `ccq-backup` (`read`). Network Access `0.0.0.0/0` (IP của Vercel và runner GitHub thay đổi liên tục), bù lại bằng password dài. | `mongosh` connect được |
| 2 | `scripts/import-mongo.ts`: giải mã `db.enc.json` bằng `public/lib/crypto.js`, rồi `insertOne({_id:"portfolio", ...db, version:1})`. Thêm dependency `mongodb`. | Script chạy OK |
| 3 | **Đối soát**: chạy `store.portfolioSummary()` trên bản giải mã và trên bản đọc từ Mongo, so `deepStrictEqual`. Đếm số giao dịch + số điểm NAV từng quỹ. | Khớp 100% |
| 4 | `api/_auth.js`, `api/login.js`, `api/logout.js`. `api/db.js`: `GET` trả `{db, version}`. `PUT {db, version}` gọi `replaceOne({_id, version}, {...db, version: version+1})`; `matchedCount=0` thì trả **409**. MongoClient để ở module scope (các lần gọi dùng lại kết nối). Mọi route data đều qua `requireSession`. | `curl` không có cookie phải ra 401. Login đúng có cookie, sai 5 lần bị khoá. |
| 5 | `api/refresh-nav.js`: chuyển logic `scripts/refresh-nav.ts` + `fmarket.ts` sang, đọc/ghi Mongo thay cho file. Nhận session **hoặc** `Authorization: Bearer $CRON_SECRET`. `vercel.json`: cron `"0 13 * * *"` (20:00 VN). | Bấm nút ra NAV mới. Gọi fmarket từ Vercel không bị chặn. |
| 6 | `app.js`: bỏ `gh()`, `unlock()`, passphrase, PAT. `loadDb`/`mutate` gọi `fetch('/api/db')` (cookie tự gửi kèm), gặp 409 thì tái dùng nhánh "dữ liệu vừa thay đổi", gặp 401 thì hiện form login. Nút NAV gọi `/api/refresh-nav`. Thêm `<form>` login + nút Đăng xuất trong `index.html`. | `vercel dev`: login, thêm/sửa/xoá giao dịch, logout đều được |
| 7 | Deploy Vercel (nối Git, function region `hkg1` (cùng Hong Kong với Atlas)). Env: `MONGODB_URI`, `ADMIN_USER`, `ADMIN_PASS_HASH`, `SESSION_SECRET` (`openssl rand -base64 32`), `CRON_SECRET`. | Prod xanh, số liệu khớp bước 3 |
| 8 | Dọn dẹp: tắt Pages, xoá `.github/workflows/pages.yml`, xoá `public/db.enc.json`. Thu hồi PAT. Cập nhật README. | 1 commit cleanup |
| 9 | Backup ngoài Atlas (mục 4). | Có snapshot đầu tiên |

**Ước lượng:** khoảng 4 giờ. Sửa `app.js` (vùng load/save, khoảng 60 dòng), thêm 5 file trong `api/`, 1 script import, 1 workflow backup. Chỉ thêm 1 dependency là `mongodb`.

---

## 4. Backup: bắt buộc

**Gói M0 không có backup tự động.** Workflow GitHub Actions chạy hằng tuần dùng `ccq-backup` (chỉ đọc):
đọc document `portfolio` → mã hoá bằng `crypto.js` (secret `CCQ_PASSPHRASE`) → commit vào
`backup/db.enc.json`.

- Tận dụng được code mã hoá hiện tại.
- Commit hằng tuần giữ cron GitHub không bị tắt (GitHub tắt cron khi repo 60 ngày không có commit), không cần hack keepalive.
- Atlas hay Vercel có đổi chính sách free thì vẫn còn dữ liệu (bài học từ vụ Fly).
- Repo public nên passphrase phải mạnh: mọi bản backup cũ nằm vĩnh viễn trong git history.

---

## 5. Rủi ro

| Rủi ro | Xử lý |
|---|---|
| fmarket chặn IP Vercel | GitHub Actions gọi fmarket rồi ghi thẳng vào Mongo bằng `MONGODB_URI` (vẫn là `scripts/refresh-nav.ts`, chỉ đổi chỗ đọc/ghi). |
| Atlas tự pause M0 sau **30 ngày** không có kết nối (email cảnh báo trước 7 ngày; pause rồi phải resume tay) | Cron NAV hằng ngày đã chạm vào DB. |
| Function Vercel Hobby timeout | Refresh chỉ gọi fmarket khoảng 6 lần, đo thử ở bước 5. |
| HTML/JS vẫn public khi chưa login | UI không chứa data; data chỉ đi qua API có kiểm cookie. Muốn ẩn cả UI thì thêm Vercel Middleware chặn mọi đường dẫn trừ trang login (khoảng 15 dòng). |
| Lộ `SESSION_SECRET` / `ADMIN_PASS_HASH` | Chỉ để trong env Vercel. Xoay `SESSION_SECRET` để đăng xuất tất cả. |
| Giờ chạy cron Vercel lệch trong vòng 1 giờ | NAV không cần đúng phút. |

Để sau: 2FA (TOTP, khoảng 30 dòng `node:crypto`), khoá đăng nhập theo IP.
