import { useState } from "react";
import { App, Button, Card, Empty, InputNumber, Select, Space, Table, Typography } from "antd";
import { useData } from "../data.jsx";
import * as store from "../lib/store.js";
import { vnNumberInput } from "../format.js";

// fees.js/calc.js expect a fraction (0.01 = 1%) but people think in percent; toFixed drops float noise like 1.5000000000000002.
const rateToPercent = (rate) => +(rate * 100).toFixed(6);
const percentToRate = (percent) => percent / 100;

let nextKey = 0;
const toRow = (t) => ({ key: nextKey++, minDays: t.minDays, maxDays: t.maxDays, percent: rateToPercent(t.rate) });

function FeeEditor({ code }) {
  const { db, mutate } = useData();
  const { message } = App.useApp();
  const [rows, setRows] = useState(() => store.feeTiers(db, code).map(toRow));
  const [saving, setSaving] = useState(false);

  const edit = (key, field, value) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const remove = (key) => setRows((rs) => rs.filter((r) => r.key !== key));
  const add = () => setRows((rs) => [...rs, toRow({ minDays: 0, maxDays: null, rate: 0 })]);

  const numberCell = (field, props) => (value, row) => (
    <InputNumber
      {...vnNumberInput}
      min={0}
      value={value}
      onChange={(v) => edit(row.key, field, v)}
      style={{ width: "100%", minWidth: 100 }}
      {...props}
    />
  );

  const columns = [
    { title: "Từ ngày", dataIndex: "minDays", render: numberCell("minDays", { precision: 0 }) },
    { title: "Đến ngày (<)", dataIndex: "maxDays", render: numberCell("maxDays", { precision: 0, placeholder: "Vô hạn" }) },
    { title: "Phí", dataIndex: "percent", render: numberCell("percent", { max: 100, placeholder: "vd 1", suffix: "%" }) },
    { key: "remove", width: 70, render: (_, row) => <Button danger type="text" onClick={() => remove(row.key)}>Xoá</Button> },
  ];

  const save = async () => {
    if (rows.some((r) => r.minDays == null || r.percent == null)) return message.error("Mỗi bậc cần có Từ ngày và Phí.");
    const tiers = rows.map((r) => ({ minDays: r.minDays, maxDays: r.maxDays ?? null, rate: percentToRate(r.percent) }));
    setSaving(true);
    try {
      await mutate((d) => store.setFees(d, code, tiers));
      message.success(`Đã lưu biểu phí ${code}`);
    } catch (e) {
      message.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Table
        size="small"
        columns={columns}
        dataSource={rows}
        pagination={false}
        scroll={{ x: "max-content" }}
        locale={{ emptyText: "Chưa có bậc phí" }}
      />
      <Space style={{ marginTop: 12 }} wrap>
        <Button onClick={add}>+ Thêm bậc</Button>
        <Button type="primary" onClick={save} loading={saving}>Lưu</Button>
      </Space>
    </>
  );
}

export default function Fees() {
  const { summary } = useData();
  const [code, setCode] = useState(summary.funds[0]?.code);
  if (!code) return <Empty description="Chưa có quỹ" />;

  return (
    <Card
      title="Biểu phí bán"
      extra={<Select value={code} onChange={setCode} options={summary.funds.map((f) => ({ value: f.code, label: f.code }))} style={{ minWidth: 120 }} />}
    >
      <Typography.Paragraph type="secondary">
        Bậc theo số ngày nắm giữ. "Đến ngày" để trống = vô hạn. Phí nhập theo phần trăm (1 = 1%).{" "}
        <b>Kiểm tra với điều khoản thực tế của quỹ.</b>
      </Typography.Paragraph>
      {/* key remounts the editor so switching fund reloads that fund's tiers and drops unsaved edits. */}
      <FeeEditor key={code} code={code} />
    </Card>
  );
}
