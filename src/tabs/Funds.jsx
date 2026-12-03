import { useEffect, useMemo, useState } from "react";
import { Alert, App, Button, Card, Popconfirm, Select, Space, Table, Tag, Typography } from "antd";
import { api } from "../api.js";
import { useData } from "../data.jsx";
import * as store from "../lib/store.js";
import { assetLabel, navFmt } from "../format.js";

const assetTag = (t) => (t ? <Tag>{assetLabel(t)}</Tag> : null);

function useFmarketFunds() {
  const { load } = useData();
  const [state, setState] = useState({ products: [], loading: true, error: null });
  useEffect(() => {
    api("funds")
      .then((products) => setState({ products, loading: false, error: null }))
      .catch((e) => (e.status === 401 ? load() : setState({ products: [], loading: false, error: e.message })));
  }, [load]);
  return state;
}

function AddFund() {
  const { db, mutate, refreshNav } = useData();
  const { message } = App.useApp();
  const { products, loading, error } = useFmarketFunds();
  const [code, setCode] = useState(null);
  const [busy, setBusy] = useState(false);

  const options = useMemo(() => {
    const tracked = new Set(db.funds.map((f) => f.code));
    const groups = {};
    for (const p of products) {
      if (tracked.has(p.code)) continue;
      const label = p.assetType ? assetLabel(p.assetType) : "Khác";
      (groups[label] ??= []).push({ value: p.code, label: `${p.code} — ${p.name}${p.issuer ? ` (${p.issuer})` : ""}` });
    }
    return Object.entries(groups).map(([label, opts]) => ({ label, options: opts }));
  }, [products, db.funds]);

  const add = async () => {
    const p = products.find((x) => x.code === code);
    setBusy(true);
    try {
      await mutate((d) => store.addFund(d, { ...p, fmarketProductId: p.id }));
      setCode(null);
      message.success(`Đã thêm ${p.code}. Đang lấy lịch sử NAV…`);
      await refreshNav().catch(() => message.warning("Chưa lấy được lịch sử NAV, bấm Cập nhật NAV để thử lại."));
    } catch (e) {
      if (e.status !== 401) message.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Thêm quỹ theo dõi">
      {error && <Alert type="error" title={error} showIcon style={{ marginBottom: 16 }} />}
      <Space.Compact style={{ width: "100%" }}>
        <Select
          showSearch={{ optionFilterProp: "label" }}
          placeholder="Tìm theo mã, tên quỹ hoặc công ty quản lý"
          options={options}
          value={code}
          onChange={setCode}
          loading={loading}
          disabled={!!error}
          style={{ flex: 1, minWidth: 0 }}
        />
        <Button type="primary" onClick={add} disabled={!code} loading={busy}>Thêm</Button>
      </Space.Compact>
      <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
        Danh sách lấy từ fmarket. Quỹ mới có biểu phí bán mặc định 0%, hãy chỉnh ở tab Biểu phí theo điều khoản của quỹ.
      </Typography.Paragraph>
    </Card>
  );
}

function TrackedFunds() {
  const { db, mutate } = useData();
  const { message } = App.useApp();

  const rows = db.funds.map((f) => ({
    ...f,
    txCount: store.transactions(db, f.code).length,
    nav: store.latestNav(db, f.code),
  }));

  const remove = async (code) => {
    try {
      await mutate((d) => store.removeFund(d, code));
      message.success(`Đã bỏ theo dõi ${code}`);
    } catch (e) {
      if (e.status !== 401) message.error(e.message);
    }
  };

  const columns = [
    { title: "Mã", dataIndex: "code", render: (c) => <b>{c}</b> },
    { title: "Tên quỹ", dataIndex: "name" },
    { title: "Công ty QLQ", dataIndex: "issuer" },
    { title: "Loại", dataIndex: "assetType", render: assetTag },
    { title: "NAV mới nhất", dataIndex: "nav", align: "right", render: (n) => (n == null ? "—" : navFmt(n)) },
    { title: "Giao dịch", dataIndex: "txCount", align: "right" },
    {
      title: "",
      key: "actions",
      align: "right",
      render: (_, f) =>
        f.txCount > 0 ? null : (
          <Popconfirm title={`Bỏ theo dõi ${f.code}?`} okText="Bỏ" cancelText="Huỷ" okButtonProps={{ danger: true }} onConfirm={() => remove(f.code)}>
            <Button size="small" danger>Bỏ</Button>
          </Popconfirm>
        ),
    },
  ];

  return (
    <Card title="Quỹ đang theo dõi">
      <Table rowKey="code" columns={columns} dataSource={rows} pagination={false} size="small" scroll={{ x: "max-content" }} />
      <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
        Chỉ bỏ được quỹ chưa có giao dịch nào.
      </Typography.Paragraph>
    </Card>
  );
}

export default function Funds() {
  return (
    <Space orientation="vertical" size="large" style={{ width: "100%" }}>
      <AddFund />
      <TrackedFunds />
    </Space>
  );
}
