# CCQ Tracker

Theo dõi danh mục chứng chỉ quỹ (CCQ): giá vốn trung bình, NAV từ fmarket, ước tính thực nhận khi bán (phí theo thời gian nắm giữ).

UI React + antd (Vite) và API trên **Vercel** (`src/` + `api/`), dữ liệu trên **MongoDB Atlas** (cluster `ccq-tracker-cluster`, db `ccq`): toàn bộ danh mục là 1 document `portfolio`. Chỉ 1 tài khoản admin, đăng nhập mới xem/sửa được.

## Dùng

- Mở site → đăng nhập. Phiên giữ 30 ngày (cookie `HttpOnly`).
- Sai mật khẩu 5 lần → khoá đăng nhập 15 phút.
- Tab **Quỹ**: chọn thêm quỹ cần theo dõi từ danh sách của fmarket (tự lấy lịch sử NAV 1 năm, biểu phí mặc định 0%); bỏ được quỹ chưa có giao dịch.
- Tab Tổng quan có **Danh mục theo ngành** của từng quỹ hoặc gộp tất cả quỹ (theo giá trị hiện thời), số liệu báo cáo lấy từ fmarket.
- Nút Sáng/Tối trên header; lần đầu theo cài đặt của hệ điều hành.
- Hai nơi cùng sửa: bên lưu sau nhận "Dữ liệu vừa thay đổi", app tự tải lại, thao tác lại là được.

## NAV từ fmarket

Vercel Cron gọi `/api/refresh-nav` lúc 20:00 giờ VN hằng ngày; nút "Cập nhật NAV" gọi cùng endpoint. fmarket lỗi thì vẫn nhập NAV tay qua tab Giao dịch. Cron này cũng giữ cluster M0 khỏi bị Atlas tự pause (sau 30 ngày không có kết nối).

## Backup

Atlas M0 không có backup tự động. `.github/workflows/backup.yml` chạy hằng tuần: đọc document bằng user chỉ đọc, mã hoá AES-GCM rồi commit vào `backup/db.enc.json`. Repo public nên `CCQ_PASSPHRASE` phải mạnh.

Khôi phục: giải mã file bằng `public/lib/crypto.js`, rồi nạp lại như `scripts/import-mongo.ts`.

## Cấu hình

| Biến | Ở đâu | Ghi chú |
|---|---|---|
| `MONGODB_URI` | Vercel | user `ccq-app`, readWrite@ccq |
| `ADMIN_USER`, `ADMIN_PASS_HASH` | Vercel | hash: `node -e "import('./api/_auth.js').then(m=>console.log(m.hashPassword(process.argv[1])))" '<mật khẩu>'` (chạy ở terminal riêng) |
| `SESSION_SECRET` | Vercel | đổi giá trị = đăng xuất mọi thiết bị |
| `CRON_SECRET` | Vercel | Vercel Cron tự gửi kèm |
| `MONGODB_URI_BACKUP`, `CCQ_PASSPHRASE` | GitHub Actions secrets | user `ccq-backup`, read@ccq |

Local: các biến trên để trong `.env.local` (đã gitignore).

```bash
npm start            # vercel dev: UI + API (dùng env của Vercel)
npm run build        # vite build -> dist/
npm test
node --env-file=.env.local --experimental-strip-types scripts/refresh-nav.ts   # refresh NAV từ máy local
```

## Cấu trúc

```
api/               db, login, logout, refresh-nav, funds (danh sách quỹ fmarket), holdings (danh mục ngành); _auth, _mongo, _nav, _fmarket (không phải route)
index.html         entry của Vite
src/               main, App (layout + tabs), data (DataProvider/useData), Login, ChartCanvas, format, api
src/tabs/          Dashboard, Transactions, SellCalc, BuyCalc, Fees, Funds
src/lib/           calc (giá vốn/FIFO/định giá), fees, money, store (đọc/sửa DB JSON), crypto (backup)
public/            favicon
scripts/           import-mongo, refresh-nav, backup-mongo
test/              unit test
```
