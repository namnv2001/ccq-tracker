import { useState } from "react";
import { Alert, Button, Card, Col, Descriptions, Form, InputNumber, Row, Select, Table, Typography } from "antd";
import { useData } from "../data.jsx";
import * as store from "../lib/store.js";
import { estimateSell, holding } from "../lib/calc.js";
import { DOWN, navFmt, num, pct, pnlColor, today, vnd, vnNumberInput } from "../format.js";

const lotColumns = [
  { title: "Lô mua", dataIndex: "tradeDate" },
  { title: "CCQ bán", dataIndex: "unitsSold", align: "right", render: (v) => num(v) },
  { title: "Ngày giữ", dataIndex: "holdingDays", align: "right" },
  { title: "Phí", dataIndex: "feeRate", align: "right", render: (v) => num(v * 100) + "%" },
  { title: "Thu gộp", dataIndex: "gross", align: "right", render: vnd },
  { title: "Thực nhận", dataIndex: "net", align: "right", render: vnd },
  { title: "Lãi/Lỗ", dataIndex: "profit", align: "right", render: (v) => <span style={{ color: pnlColor(v) }}>{vnd(v)}</span> },
];

function sellUnitsFrom(lots, { units, percent }) {
  if (percent != null) return holding(lots).units * (percent / 100);
  if (units != null) return units;
  throw new Error("Nhập số CCQ bán hoặc % danh mục.");
}

function summaryItems(r) {
  return [
    { label: "Số CCQ bán", children: num(r.sellUnits) },
    { label: "NAV", children: navFmt(r.currentNav) },
    { label: "Tổng thu (gộp)", children: vnd(r.grossProceeds) },
    { label: "Phí bán", children: <span style={{ color: DOWN }}>{vnd(r.totalFee)}</span> },
    { label: "Thực nhận", children: <b>{vnd(r.netProceeds)}</b> },
    { label: "Giá vốn", children: vnd(r.costBasis) },
    {
      label: "Lãi/Lỗ ước tính",
      children: <b style={{ color: pnlColor(r.profit) }}>{vnd(r.profit)} ({pct(r.profitPct)})</b>,
    },
  ];
}

export default function SellCalc() {
  const { db, summary } = useData();
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const calc = ({ fundCode, units, percent, nav }) => {
    try {
      const lots = store.buyLots(db, fundCode);
      const sellUnits = sellUnitsFrom(lots, { units, percent });
      if (!(sellUnits > 0)) throw new Error("Số CCQ bán phải lớn hơn 0.");
      const currentNav = nav || store.latestNav(db, fundCode) || 0;
      setResult(estimateSell(lots, sellUnits, currentNav, store.feeTiers(db, fundCode), today()));
      setError(null);
    } catch (e) {
      setResult(null);
      setError(e.message);
    }
  };

  return (
    <Card title="Ước tính thu nhập khi bán">
      <Form layout="vertical" onFinish={calc} initialValues={{ fundCode: summary.funds[0]?.code }}>
        <Row gutter={12} align="bottom">
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="fundCode" label="Quỹ" rules={[{ required: true, message: "Chọn quỹ" }]}>
              <Select options={summary.funds.map((f) => ({ value: f.code, label: `${f.code} (${num(f.units)} CCQ)` }))} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6} md={5}>
            <Form.Item name="units" label="Số CCQ bán">
              <InputNumber {...vnNumberInput} min={0} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6} md={4}>
            <Form.Item name="percent" label="hoặc % danh mục">
              <InputNumber {...vnNumberInput} min={0} max={100} placeholder="vd 50" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="nav" label="NAV hiện tại">
              <InputNumber {...vnNumberInput} min={0} placeholder="Mặc định NAV mới nhất" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={3}>
            <Form.Item>
              <Button type="primary" htmlType="submit" block>Tính</Button>
            </Form.Item>
          </Col>
        </Row>
      </Form>
      <Typography.Paragraph type="secondary">
        Bán theo phương pháp <b>FIFO</b> (lô mua sớm nhất trước); phí tính theo thời gian nắm giữ từng lô.
      </Typography.Paragraph>

      {error && <Alert type="error" showIcon title={error} />}
      {result && (
        <>
          <Descriptions bordered size="small" column={{ xs: 1, sm: 2, lg: 3 }} items={summaryItems(result)} />
          <Table
            style={{ marginTop: 16 }}
            size="small"
            columns={lotColumns}
            dataSource={result.perLot.map((p, i) => ({ ...p, key: i }))}
            pagination={false}
            scroll={{ x: "max-content" }}
          />
        </>
      )}
    </Card>
  );
}
