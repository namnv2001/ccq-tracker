// Nạp public/db.enc.json vào MongoDB (1 lần khi chuyển sang Mongo), rồi đối soát với bản giải mã.
// Dùng: CCQ_PASSPHRASE=... MONGODB_URI=... npm run import-mongo [-- --force]

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deriveKey, decrypt } from "../public/lib/crypto.js";
import { portfolioSummary } from "../public/lib/store.js";
import { col, PORTFOLIO_ID } from "../api/_mongo.js";

const pass = process.env.CCQ_PASSPHRASE;
if (!pass) throw new Error("Thiếu biến môi trường CCQ_PASSPHRASE");
if (!process.env.MONGODB_URI) throw new Error("Thiếu biến môi trường MONGODB_URI");

const file = JSON.parse(readFileSync(new URL("../public/db.enc.json", import.meta.url), "utf8"));
const db = await decrypt(file, await deriveKey(pass, file.salt));
const portfolio = col("portfolio");
const doc = { _id: PORTFOLIO_ID, ...db, version: 1 };

if (process.argv.includes("--force")) {
  await portfolio.replaceOne({ _id: PORTFOLIO_ID }, doc, { upsert: true });
} else {
  try {
    await portfolio.insertOne(doc);
  } catch (e: any) {
    if (e.code === 11000) throw new Error("Document portfolio đã tồn tại trong MongoDB; chạy lại với --force để ghi đè");
    throw e;
  }
}
console.log("Đã ghi document portfolio (version 1)");

const { _id, version, ...fromMongo } = await portfolio.findOne({ _id: PORTFOLIO_ID });
const counts = (d: any) => ({
  transactions: d.transactions.length,
  nav: Object.fromEntries(Object.entries(d.nav).map(([code, pts]: [string, any]) => [code, Object.keys(pts).length])),
});
console.log("Bản giải mã:", counts(db));
console.log("Bản Mongo:  ", counts(fromMongo));
assert.deepStrictEqual(counts(fromMongo), counts(db));
assert.deepStrictEqual(portfolioSummary(fromMongo), portfolioSummary(db));
console.log("Đối soát khớp");
process.exit(0);
