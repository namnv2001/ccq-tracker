import { useMemo, useState } from "react";
import { Card, Col, Empty, Row, Select, Space, Statistic, Table, Tag } from "antd";
import { useData } from "../data.jsx";
import * as store from "../lib/store.js";
import ChartCanvas from "../ChartCanvas.jsx";
import { COLORS, DOWN, UP, num, pct, pnlColor, vnd } from "../format.js";

const LEGEND_COLOR = "#e6ecf5";
const AXES = { x: { ticks: { maxTicksLimit: 8 } } };

const colored = (render) => (v) => <span style={{ color: pnlColor(v) }}>{render(v)}</span>;

const COLUMNS = [
  {
    title: "Quỹ",
    dataIndex: "code",
    fixed: "left",
    render: (code, f) => (
      <Space size={4} wrap>
        <b>{code}</b>
        <Tag>{f.assetType}</Tag>
      </Space>
    ),
  },
  { title: "Số CCQ", dataIndex: "units", align: "right", render: (v) => num(v) },
  { title: "Giá vốn TB", dataIndex: "avgCost", align: "right", render: vnd },
  { title: "NAV hiện tại", dataIndex: "currentNav", align: "right", render: vnd },
  { title: "Vốn", dataIndex: "invested", align: "right", render: vnd },
  { title: "Hiện thời", dataIndex: "currentValue", align: "right", render: vnd },
  { title: "Lãi/Lỗ", dataIndex: "pnl", align: "right", render: colored(vnd) },
  { title: "%", dataIndex: "pnlPct", align: "right", render: colored(pct) },
];

function SummaryCards({ summary }) {
  const cards = [
    { title: "Tổng đầu tư", value: vnd(summary.invested) },
    { title: "Giá trị hiện thời", value: vnd(summary.currentValue) },
    { title: "Lãi / Lỗ", value: vnd(summary.pnl), color: pnlColor(summary.pnl) },
    { title: "Lợi nhuận %", value: pct(summary.pnlPct), color: pnlColor(summary.pnlPct) },
  ];
  return (
    <Row gutter={[16, 16]}>
      {cards.map((c) => (
        <Col key={c.title} xs={12} lg={6}>
          <Card size="small">
            <Statistic title={c.title} value={c.value} styles={{ content: { color: c.color, fontSize: 20 } }} />
          </Card>
        </Col>
      ))}
    </Row>
  );
}

function FundCharts({ funds }) {
  const allocation = useMemo(() => ({
    type: "doughnut",
    data: { labels: funds.map((f) => f.code), datasets: [{ data: funds.map((f) => f.currentValue), backgroundColor: COLORS }] },
    options: { plugins: { legend: { labels: { color: LEGEND_COLOR } } } },
  }), [funds]);

  const pnlByFund = useMemo(() => ({
    type: "bar",
    data: { labels: funds.map((f) => f.code), datasets: [{ data: funds.map((f) => f.pnl), backgroundColor: funds.map((f) => (f.pnl >= 0 ? UP : DOWN)) }] },
    options: { plugins: { legend: { display: false } }, scales: AXES },
  }), [funds]);

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} md={12}>
        <Card size="small" title="Phân bổ danh mục (theo giá trị)">
          <ChartCanvas config={allocation} height={280} />
        </Card>
      </Col>
      <Col xs={24} md={12}>
        <Card size="small" title="Lãi / lỗ theo quỹ">
          <ChartCanvas config={pnlByFund} height={280} />
        </Card>
      </Col>
    </Row>
  );
}

function NavChart({ db, codes }) {
  const [code, setCode] = useState(codes[0]);

  const config = useMemo(() => {
    const hist = store.navHistory(db, code);
    const tradeNavByDate = new Map();
    for (const t of store.transactions(db, code)) {
      if (!tradeNavByDate.has(t.tradeDate)) tradeNavByDate.set(t.tradeDate, t.nav);
    }
    return {
      type: "line",
      data: {
        labels: hist.map((h) => h.navDate),
        datasets: [
          { label: "NAV", data: hist.map((h) => h.nav), borderColor: COLORS[0], pointRadius: 0, tension: 0.2 },
          {
            label: "Giá mua",
            data: hist.map((h) => tradeNavByDate.get(h.navDate) ?? null),
            borderColor: COLORS[2],
            backgroundColor: COLORS[2],
            showLine: false,
            pointRadius: 4,
          },
        ],
      },
      options: { plugins: { legend: { labels: { color: LEGEND_COLOR } } }, scales: AXES },
    };
  }, [db, code]);

  return (
    <Card
      size="small"
      title="Biến động NAV theo thời gian"
      extra={<Select value={code} onChange={setCode} options={codes.map((c) => ({ value: c, label: c }))} style={{ minWidth: 110 }} />}
    >
      <ChartCanvas config={config} height={320} />
    </Card>
  );
}

export default function Dashboard() {
  const { db, summary } = useData();
  const codes = useMemo(() => summary.funds.map((f) => f.code), [summary]);

  if (!codes.length) return <Empty description="Chưa có quỹ nào" />;

  return (
    <Space orientation="vertical" size={16} style={{ width: "100%" }}>
      <SummaryCards summary={summary} />
      <FundCharts funds={summary.funds} />
      <Card size="small" title="Chi tiết các quỹ">
        <Table
          rowKey="code"
          columns={COLUMNS}
          dataSource={summary.funds}
          pagination={false}
          size="small"
          scroll={{ x: "max-content" }}
        />
      </Card>
      <NavChart db={db} codes={codes} />
    </Space>
  );
}
