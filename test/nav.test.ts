import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeNav } from "../api/_nav.js";

const TODAY = "2025-06-10";
const makeDb = () => ({
  funds: [
    { code: "DCDS", fmarketProductId: null as number | null },
    { code: "XXX", fmarketProductId: null as number | null },
  ],
  nav: { DCDS: { "2025-06-01": 100 } } as Record<string, Record<string, number>>,
});

test("mergeNav ghi NAV mới, productId, lịch sử; bỏ qua quỹ không có trên fmarket", () => {
  const db = makeDb();
  const fetched = {
    DCDS: {
      product: { id: 7, nav: 110, navDate: null },
      history: [{ navDate: "2025-06-01", nav: 100 }, { navDate: "2025-06-02", nav: 105 }],
    },
  };
  const { changed, log } = mergeNav(db, fetched, TODAY);
  assert.equal(changed, true);
  assert.equal(db.funds[0].fmarketProductId, 7);
  assert.deepEqual(db.nav.DCDS, { "2025-06-01": 100, "2025-06-02": 105, [TODAY]: 110 });
  assert.equal(db.nav.XXX, undefined);
  assert.equal(log.length, 2);
  assert.match(log[1], /XXX: không tìm thấy/);

  assert.equal(mergeNav(db, fetched, TODAY).changed, false);
});

test("mergeNav vẫn ghi NAV mới nhất khi lịch sử lỗi", () => {
  const db = makeDb();
  db.funds[0].fmarketProductId = 7;
  const { changed, log } = mergeNav(db, { DCDS: { product: { id: 7, nav: 120, navDate: "2025-06-09" }, history: [], error: "HTTP 500" } }, TODAY);
  assert.equal(changed, true);
  assert.equal(db.nav.DCDS["2025-06-09"], 120);
  assert.match(log[0], /lịch sử lỗi: HTTP 500/);
});
