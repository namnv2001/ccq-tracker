/** Merge per-fund % breakdowns into one breakdown of the whole portfolio, weighted by each fund's current value. */
export function portfolioSlices(funds, holdingsByCode) {
  const total = funds.reduce((s, f) => s + (holdingsByCode[f.code] ? f.currentValue : 0), 0);
  if (total <= 0) return [];
  const value = new Map();
  for (const f of funds) {
    for (const { label, pct } of holdingsByCode[f.code] ?? []) {
      value.set(label, (value.get(label) ?? 0) + (f.currentValue * pct) / 100);
    }
  }
  return [...value].map(([label, v]) => ({ label, pct: (v / total) * 100, value: v })).sort((a, b) => b.pct - a.pct);
}

/** Single fund: add the VND value of each slice from the fund's current value. */
export function fundSlices(fund, slices) {
  return (slices ?? []).map((s) => ({ ...s, value: (fund.currentValue * s.pct) / 100 })).sort((a, b) => b.pct - a.pct);
}
