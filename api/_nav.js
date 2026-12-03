import { col, PORTFOLIO_ID } from "./_mongo.js";
import { resolveProductIds, fetchNavHistory } from "./_fmarket.js";

const MAX_ATTEMPTS = 3;

/** NAV mới nhất + lịch sử 1 năm từ fmarket: {CODE: {product, history, error?}}, quỹ không tìm thấy thì không có key. */
export async function fetchNav(codes, today) {
  const from = new Date(Date.parse(today) - 365 * 86400000).toISOString().slice(0, 10);
  const products = await resolveProductIds(codes);
  const fetched = {};
  for (const [code, product] of Object.entries(products)) {
    try {
      fetched[code] = { product, history: await fetchNavHistory(product.id, from, today) };
    } catch (e) {
      fetched[code] = { product, history: [], error: e.message };
    }
  }
  return fetched;
}

/** Ghi NAV đã lấy vào db (sửa tại chỗ). */
export function mergeNav(db, fetched, today) {
  let changed = false;
  const log = [];
  const setNav = (code, date, nav) => {
    db.nav[code] ??= {};
    if (db.nav[code][date] !== nav) { db.nav[code][date] = nav; changed = true; }
  };

  for (const f of db.funds) {
    const hit = fetched[f.code];
    if (!hit) { log.push(`${f.code}: không tìm thấy trên fmarket`); continue; }
    const { product: p, history, error } = hit;
    if (f.fmarketProductId !== p.id) { f.fmarketProductId = p.id; changed = true; }
    if (p.nav != null) setNav(f.code, p.navDate || today, p.nav);
    for (const pt of history) setNav(f.code, pt.navDate, pt.nav);
    log.push(error
      ? `${f.code}: NAV ${p.nav}, lịch sử lỗi: ${error}`
      : `${f.code}: NAV ${p.nav} (${p.navDate ?? today}), ${history.length} điểm lịch sử`);
  }
  return { changed, log };
}

export async function refreshNav(today = new Date().toISOString().slice(0, 10)) {
  const portfolio = col("portfolio");
  let doc = await portfolio.findOne({ _id: PORTFOLIO_ID });
  if (!doc) throw new Error("Chưa có dữ liệu trong MongoDB");
  // Chỉ gọi fmarket 1 lần: khi bị xung đột version chỉ cần merge lại vào bản mới đọc, NAV không đổi trong vài giây.
  const fetched = await fetchNav(doc.funds.map((f) => f.code), today);

  for (let attempt = 1; ; attempt++) {
    const { _id, version, ...db } = doc;
    const { changed, log } = mergeNav(db, fetched, today);
    if (!changed) return { changed, log };
    const r = await portfolio.replaceOne({ _id: PORTFOLIO_ID, version }, { ...db, version: version + 1 });
    if (r.matchedCount === 1) return { changed, log };
    if (attempt === MAX_ATTEMPTS) throw new Error("Dữ liệu liên tục thay đổi ở nơi khác, thử lại sau");
    doc = await portfolio.findOne({ _id: PORTFOLIO_ID });
  }
}
