import { useState } from "react";
import { Button, Card, Col, Descriptions, Form, InputNumber, Row, Select } from "antd";
import { useData } from "../data.jsx";
import * as store from "../lib/store.js";
import { avgCostAfterBuy, holding } from "../lib/calc.js";
import { num, pnlColor, vnd, vnNumberInput } from "../format.js";

function resultItems(r) {
  return [
    { label: "Mua thêm", children: `${num(r.buyUnits)} CCQ` },
    {
      label: "Thay đổi giá vốn",
      // Lower average cost is good, so a decrease is green.
      children: <b style={{ color: pnlColor(-r.avgDelta) }}>{vnd(r.avgDelta)} ({r.avgDelta <= 0 ? "giảm" : "tăng"})</b>,
    },
    { label: "Giá vốn TB trước", children: <><b>{vnd(r.before.avgCost)}</b> ({num(r.before.units)} CCQ)</> },
    { label: "Giá vốn TB sau", children: <><b>{vnd(r.after.avgCost)}</b> ({num(r.after.units)} CCQ)</> },
  ];
}

export default function BuyCalc() {
  const { db, summary } = useData();
  const [result, setResult] = useState(null);

  const calc = ({ fundCode, amount, nav }) => {
    const h = holding(store.buyLots(db, fundCode));
    setResult(avgCostAfterBuy(h.units, h.avgCost, amount, nav || store.latestNav(db, fundCode) || 0));
  };

  return (
    <Card title="Tính giá vốn trung bình trước khi mua">
      <Form layout="vertical" onFinish={calc} initialValues={{ fundCode: summary.funds[0]?.code }}>
        <Row gutter={12} align="bottom">
          <Col xs={24} sm={12} md={6}>
            <Form.Item name="fundCode" label="Quỹ" rules={[{ required: true, message: "Chọn quỹ" }]}>
              <Select options={summary.funds.map((f) => ({ value: f.code, label: f.code }))} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={7}>
            <Form.Item name="amount" label="Số tiền dự định mua" rules={[{ required: true, message: "Nhập số tiền" }]}>
              <InputNumber {...vnNumberInput} min={0} placeholder="vd 5.000.000" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={7}>
            <Form.Item name="nav" label="NAV dự kiến">
              <InputNumber {...vnNumberInput} min={0} placeholder="Mặc định NAV mới nhất" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Form.Item>
              <Button type="primary" htmlType="submit" block>Tính</Button>
            </Form.Item>
          </Col>
        </Row>
      </Form>

      {result && <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }} items={resultItems(result)} />}
    </Card>
  );
}
