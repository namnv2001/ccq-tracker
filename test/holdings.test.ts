import { test } from "node:test";
import assert from "node:assert/strict";
import { portfolioSlices, fundSlices } from "../src/lib/holdings.js";

test("portfolioSlices gộp theo giá trị hiện thời, bỏ quỹ thiếu dữ liệu khỏi mẫu số", () => {
  const funds = [
    { code: "A", currentValue: 300 },
    { code: "B", currentValue: 100 },
    { code: "C", currentValue: 600 },
  ];
  const holdings = {
    A: [{ label: "Ngân hàng", pct: 50 }, { label: "Tiền & tương đương", pct: 50 }],
    B: [{ label: "Ngân hàng", pct: 100 }],
  };
  const r = portfolioSlices(funds, holdings);
  assert.deepEqual(r.map((x) => x.label), ["Ngân hàng", "Tiền & tương đương"]);
  assert.equal(r[0].value, 250);
  assert.equal(r[0].pct, 62.5);
  assert.equal(r[1].pct, 37.5);
  assert.deepEqual(portfolioSlices(funds, {}), []);
});

test("fundSlices tính giá trị VND và sắp giảm dần", () => {
  const r = fundSlices({ currentValue: 1000 }, [{ label: "X", pct: 10 }, { label: "Y", pct: 90 }]);
  assert.deepEqual(r, [{ label: "Y", pct: 90, value: 900 }, { label: "X", pct: 10, value: 100 }]);
});
