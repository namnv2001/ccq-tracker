import { col, PORTFOLIO_ID } from "./_mongo.js";
import { hasSession } from "./_auth.js";

const isObject = (v) => v != null && typeof v === "object" && !Array.isArray(v);

function validDb(db) {
  return isObject(db) && Array.isArray(db.funds) && Array.isArray(db.transactions) && isObject(db.nav) && isObject(db.fees);
}

export default async function handler(req, res) {
  if (!hasSession(req)) return res.status(401).json({ error: "Chưa đăng nhập" });
  const portfolio = col("portfolio");

  if (req.method === "GET") {
    const doc = await portfolio.findOne({ _id: PORTFOLIO_ID });
    if (!doc) return res.status(404).json({ error: "Chưa có dữ liệu trong MongoDB" });
    const { _id, version, ...db } = doc;
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ db, version });
  }

  if (req.method === "PUT") {
    const { db, version } = req.body ?? {};
    if (!validDb(db) || !Number.isInteger(version)) return res.status(400).json({ error: "Body phải là {db, version}" });
    const { _id, version: _v, ...data } = db;
    const r = await portfolio.replaceOne({ _id: PORTFOLIO_ID, version }, { ...data, version: version + 1 });
    if (r.matchedCount === 0) return res.status(409).json({ error: "Dữ liệu vừa thay đổi ở nơi khác" });
    return res.status(200).json({ version: version + 1 });
  }

  res.setHeader("Allow", "GET, PUT");
  return res.status(405).end();
}
