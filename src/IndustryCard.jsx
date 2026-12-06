import { useEffect, useMemo, useState } from "react";
import { Alert, Card, Empty, Select, Spin, Typography } from "antd";
import { api } from "./api.js";
import { useData } from "./data.jsx";
import ChartCanvas from "./ChartCanvas.jsx";
import { fundSlices, portfolioSlices } from "./lib/holdings.js";
import { COLORS, dmy, num, vnd } from "./format.js";

const ALL = "__all__";

function useHoldings(funds) {
  const { load } = useData();
  const ids = funds.map((f) => f.fmarketProductId).filter(Boolean).join(",");
  const [state, setState] = useState({ byId: {}, loading: true, error: null });
  useEffect(() => {
    if (!ids) return setState({ byId: {}, loading: false, error: null });
    setState((s) => ({ ...s, loading: true }));
    api(`holdings?ids=${ids}`)
      .then((byId) => setState({ byId, loading: false, error: null }))
      .catch((e) => (e.status === 401 ? load() : setState({ byId: {}, loading: false, error: e.message })));
  }, [ids, load]);
  return state;
}

export default function IndustryCard() {
  const { db, summary } = useData();
  const [selected, setSelected] = useState(ALL);
  const { byId, loading, error } = useHoldings(db.funds);

  const holdingsByCode = useMemo(() => {
    const out = {};
    for (const f of db.funds) {
      const h = byId[f.fmarketProductId];
      if (h?.slices?.length) out[f.code] = h;
    }
    return out;
  }, [db.funds, byId]);

  const { slices, reportDate } = useMemo(() => {
    if (selected === ALL) {
      const held = summary.funds.filter((f) => f.currentValue > 0);
      const slicesByCode = Object.fromEntries(Object.entries(holdingsByCode).map(([c, h]) => [c, h.slices]));
      const dates = held.map((f) => holdingsByCode[f.code]?.reportDate).filter(Boolean).sort();
      return { slices: portfolioSlices(held, slicesByCode), reportDate: dates[0] ?? null };
    }
    const fund = summary.funds.find((f) => f.code === selected);
    const h = holdingsByCode[selected];
    return { slices: fund && h ? fundSlices(fund, h.slices) : [], reportDate: h?.reportDate ?? null };
  }, [selected, summary.funds, holdingsByCode]);

  const config = useMemo(() => ({
    type: "bar",
    data: {
      labels: slices.map((s) => s.label),
      datasets: [{ data: slices.map((s) => s.pct), backgroundColor: COLORS[0] }],
    },
    options: {
      indexAxis: "y",
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const s = slices[ctx.dataIndex];
              return `${num(s.pct, 2)}%` + (s.value > 0 ? ` · ${vnd(s.value)}` : "");
            },
          },
        },
      },
      scales: { x: { ticks: { callback: (v) => `${v}%` } }, y: { ticks: { autoSkip: false } } },
    },
  }), [slices]);

  const missing = db.funds.filter((f) => !holdingsByCode[f.code]).map((f) => f.code);
  const options = [{ value: ALL, label: "Tất cả quỹ" }, ...db.funds.map((f) => ({ value: f.code, label: f.code }))];

  let body;
  if (loading) body = <Spin style={{ display: "block", margin: "40px auto" }} />;
  else if (error) body = <Alert type="error" title={`Không lấy được danh mục từ fmarket: ${error}`} showIcon />;
  else if (!slices.length) body = <Empty description={selected === ALL ? "Chưa có quỹ nào đang nắm giữ có dữ liệu" : "fmarket chưa có dữ liệu danh mục của quỹ này"} />;
  else body = <ChartCanvas config={config} height={Math.max(160, slices.length * 26 + 40)} />;

  return (
    <Card
      size="small"
      title="Danh mục theo ngành"
      extra={<Select value={selected} onChange={setSelected} options={options} style={{ minWidth: 130 }} />}
    >
      {body}
      {!loading && !error && (
        <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0, fontSize: 12 }}>
          Tỷ trọng theo % giá trị tài sản ròng, số liệu báo cáo của quỹ{reportDate ? ` (kỳ ${dmy(reportDate)})` : ""} lấy từ fmarket.
          {selected === ALL && " Tất cả quỹ = gộp theo giá trị hiện thời của từng quỹ trong danh mục."}
          {selected === ALL && missing.length > 0 && ` Chưa có dữ liệu: ${missing.join(", ")}.`}
        </Typography.Paragraph>
      )}
    </Card>
  );
}
