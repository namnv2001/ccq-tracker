import { useEffect, useState } from "react";
import { App, Button, Card, DatePicker, Form, Popconfirm, Select, Space, Table, Typography } from "antd";
import NumberInput from "../NumberInput.jsx";
import dayjs from "dayjs";
import { useData } from "../data.jsx";
import * as store from "../lib/store.js";
import { dmy, navFmt, num, pct, pnlColor, today, vnd } from "../format.js";

const DATE = "YYYY-MM-DD";
const TYPES = [{ value: "BUY", label: "Mua" }, { value: "SELL", label: "Bán" }];
const typeLabel = (t) => (t === "BUY" ? "Mua" : "Bán");

export default function Transactions() {
  const { db, mutate } = useData();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const codes = db.funds.map((f) => f.code);
  const fundOptions = codes.map((c) => ({ value: c, label: c }));

  const fund = Form.useWatch("fundCode", form) ?? codes[0];
  const currentNav = store.latestNav(db, fund);
  const [editing, setEditing] = useState(null);
  const [navHint, setNavHint] = useState("");
  const [saving, setSaving] = useState(false);

  const showError = (e) => {
    if (e.status !== 401) message.error(e.message);
  };

  const fillNavByDate = () => {
    const { fundCode, tradeDate } = form.getFieldsValue(["fundCode", "tradeDate"]);
    if (!fundCode || !tradeDate) return;
    const date = tradeDate.format(DATE);
    const nav = store.navByDate(db, fundCode, date);
    form.setFieldValue("nav", nav ?? null);
    setNavHint(nav != null ? `NAV ngày ${date} lấy từ dữ liệu đã có.` : `Chưa có NAV ngày ${date} — vui lòng nhập tay.`);
  };

  useEffect(fillNavByDate, []);

  const cancelEdit = () => {
    setEditing(null);
    form.setFieldsValue({ nav: null, amount: null, units: null });
  };

  const startEdit = (r) => {
    setEditing(r);
    form.setFieldsValue({ fundCode: r.fundCode, type: r.type, tradeDate: dayjs(r.tradeDate), nav: r.nav, amount: r.amount, units: r.units });
    setNavHint("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (v) => {
    const body = {
      fundCode: v.fundCode,
      type: v.type,
      tradeDate: v.tradeDate.format(DATE),
      nav: v.nav,
      amount: v.amount ?? undefined,
      units: v.units ?? undefined,
      fee: editing ? editing.fee : undefined,
    };
    setSaving(true);
    try {
      if (editing) await mutate((d) => store.updateTx(d, editing.id, body));
      else await mutate((d) => store.addTx(d, body));
      message.success(editing ? "Đã cập nhật giao dịch." : "Đã thêm giao dịch.");
      cancelEdit();
      setNavHint("");
    } catch (e) {
      showError(e);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    try {
      await mutate((d) => store.deleteTx(d, id));
      if (editing?.id === id) cancelEdit();
    } catch (e) {
      showError(e);
    }
  };

  // setFieldValue doesn't fire onValuesChange, so refill the NAV by hand.
  const pickFund = (code) => {
    if (editing) cancelEdit();
    form.setFieldValue("fundCode", code);
    fillNavByDate();
  };

  const columns = [
    { title: "Ngày", dataIndex: "tradeDate", render: dmy },
    { title: "Loại", dataIndex: "type", render: typeLabel },
    { title: "NAV", dataIndex: "nav", align: "right", render: navFmt },
    { title: "Số CCQ", dataIndex: "units", align: "right", render: (u) => num(u) },
    { title: "Số tiền", dataIndex: "amount", align: "right", render: vnd },
    { title: "Phí", dataIndex: "fee", align: "right", render: vnd },
    {
      title: "Lãi/Lỗ so với NAV hiện tại",
      key: "pnl",
      align: "right",
      render: (_, r) => {
        if (r.type !== "BUY" || !currentNav || !r.nav) return "—";
        const pnl = (currentNav - r.nav) * r.units;
        return <span style={{ color: pnlColor(pnl) }}>{vnd(pnl)} ({pct(currentNav / r.nav - 1)})</span>;
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      align: "right",
      render: (_, r) => (
        <Space>
          <Button size="small" onClick={() => startEdit(r)}>Sửa</Button>
          <Popconfirm title="Xoá giao dịch này?" okText="Xoá" cancelText="Huỷ" okButtonProps={{ danger: true }} onConfirm={() => remove(r.id)}>
            <Button size="small" danger>Xoá</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Space orientation="vertical" size="large" style={{ width: "100%" }}>
      <Card title={editing ? "Sửa giao dịch" : "Thêm giao dịch"}>
        <Form
          form={form}
          layout="vertical"
          initialValues={{ fundCode: codes[0], type: "BUY", tradeDate: dayjs(today()) }}
          onValuesChange={(changed) => {
            if ("fundCode" in changed || "tradeDate" in changed) fillNavByDate();
          }}
          onFinish={save}
        >
          <Space wrap align="start">
            <Form.Item name="fundCode" label="Quỹ" rules={[{ required: true }]}>
              <Select options={fundOptions} style={{ width: 120 }} />
            </Form.Item>
            <Form.Item name="type" label="Loại">
              <Select options={TYPES} style={{ width: 100 }} />
            </Form.Item>
            <Form.Item name="tradeDate" label="Ngày" rules={[{ required: true, message: "Chọn ngày" }]}>
              <DatePicker allowClear={false} format="DD/MM/YYYY" />
            </Form.Item>
            <Form.Item name="nav" label="NAV (giá/CCQ)" rules={[{ required: true, message: "Nhập NAV" }]}>
              <NumberInput min={0} placeholder="vd 90.000" style={{ width: 160 }} />
            </Form.Item>
            <Form.Item name="amount" label="Số tiền">
              <NumberInput min={0} placeholder="để trống nếu nhập CCQ" style={{ width: 190 }} />
            </Form.Item>
            <Form.Item
              name="units"
              label="Số CCQ"
              dependencies={["amount"]}
              rules={[({ getFieldValue }) => ({
                validator: (_, units) =>
                  units != null || getFieldValue("amount") != null ? Promise.resolve() : Promise.reject(new Error("Nhập Số tiền hoặc Số CCQ")),
              })]}
            >
              <NumberInput min={0} placeholder="để trống nếu nhập tiền" style={{ width: 190 }} />
            </Form.Item>
            <Form.Item label=" ">
              <Space>
                <Button type="primary" htmlType="submit" loading={saving}>{editing ? "Cập nhật" : "Thêm"}</Button>
                {editing && <Button onClick={cancelEdit}>Huỷ</Button>}
              </Space>
            </Form.Item>
          </Space>
        </Form>
        <Typography.Text type="secondary">
          Nhập <b>một trong hai</b>: Số tiền hoặc Số CCQ — cái còn lại tự tính từ NAV.
        </Typography.Text>
        {navHint && <div><Typography.Text type="secondary">{navHint}</Typography.Text></div>}
      </Card>

      <Card
        title="Lịch sử giao dịch"
        extra={
          <Space>
            {currentNav != null && <Typography.Text type="secondary">NAV hiện tại: {navFmt(currentNav)}</Typography.Text>}
            <Select value={fund} onChange={pickFund} options={fundOptions} style={{ width: 120 }} />
          </Space>
        }
      >
        <Table
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={store.transactions(db, fund)}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          locale={{ emptyText: "Chưa có giao dịch." }}
          scroll={{ x: true }}
        />
      </Card>
    </Space>
  );
}
