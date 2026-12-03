// Cập nhật NAV từ fmarket vào MongoDB. Bình thường cron Vercel gọi /api/refresh-nav;
// script này là đường dự phòng khi fmarket chặn IP của Vercel.
// Dùng: MONGODB_URI=... npm run refresh-nav

import { refreshNav } from "../api/_nav.js";

if (!process.env.MONGODB_URI) throw new Error("Thiếu biến môi trường MONGODB_URI");

const { changed, log } = await refreshNav();
for (const line of log) console.log(line);
console.log(changed ? "Đã ghi MongoDB" : "Không có NAV mới");
// MongoClient nằm ở module scope của api/_mongo.js, không có hàm close nên phải tự thoát.
process.exit(0);
