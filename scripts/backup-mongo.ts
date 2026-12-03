// Backup document portfolio ra backup/db.enc.json (mã hoá như db.enc.json cũ). Chạy bởi .github/workflows/backup.yml.
// Dùng: MONGODB_URI=<user chỉ đọc> CCQ_PASSPHRASE=... node --experimental-strip-types scripts/backup-mongo.ts

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { deriveKey, encrypt, decrypt, newSalt } from "../public/lib/crypto.js";
import { col, PORTFOLIO_ID } from "../api/_mongo.js";

const pass = process.env.CCQ_PASSPHRASE;
if (!pass) throw new Error("Thiếu biến môi trường CCQ_PASSPHRASE");
if (!process.env.MONGODB_URI) throw new Error("Thiếu biến môi trường MONGODB_URI");

const DIR = new URL("../backup/", import.meta.url);
const FILE = new URL("db.enc.json", DIR);
const old = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : null;
const salt = old?.salt ?? newSalt();
const key = await deriveKey(pass, salt);

const doc = await col("portfolio").findOne({ _id: PORTFOLIO_ID });
if (!doc) throw new Error("Chưa có dữ liệu trong MongoDB");
const { _id, version, ...db } = doc;

// So trên dữ liệu giải mã: mã hoá lại luôn ra IV mới nên file sẽ đổi dù dữ liệu không đổi.
if (old && isDeepStrictEqual(await decrypt(old, key), db)) {
  console.log("Không có thay đổi");
} else {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(await encrypt(db, key, salt)) + "\n");
  console.log(`Đã ghi backup/db.enc.json (version ${version})`);
}
process.exit(0);
