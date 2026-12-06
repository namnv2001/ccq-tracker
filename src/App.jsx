import { useState } from "react";
import { App as AntApp, Button, Grid, Layout, Result, Space, Spin, Switch, Tabs, Tag, Typography, theme } from "antd";
import { useData } from "./data.jsx";
import Login from "./Login.jsx";
import Dashboard from "./tabs/Dashboard.jsx";
import Transactions from "./tabs/Transactions.jsx";
import SellCalc from "./tabs/SellCalc.jsx";
import BuyCalc from "./tabs/BuyCalc.jsx";
import Fees from "./tabs/Fees.jsx";
import Funds from "./tabs/Funds.jsx";
import { dmy, today } from "./format.js";

const TABS = [
  { key: "dashboard", label: "Tổng quan", children: <Dashboard /> },
  { key: "transactions", label: "Giao dịch", children: <Transactions /> },
  { key: "sell", label: "Máy tính bán", children: <SellCalc /> },
  { key: "buy", label: "Máy tính mua", children: <BuyCalc /> },
  { key: "fees", label: "Biểu phí", children: <Fees /> },
  { key: "funds", label: "Quỹ", children: <Funds /> },
];

function RefreshNavButton({ compact }) {
  const { refreshNav } = useData();
  const { modal } = AntApp.useApp();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const { changed, log } = await refreshNav();
      modal.success({ title: changed ? "Đã cập nhật NAV" : "Không có NAV mới", content: log?.map((l) => <div key={l}>{l}</div>) });
    } catch (e) {
      if (e.status !== 401) modal.error({ title: "Không cập nhật được NAV", content: `${e.message}. Bạn vẫn có thể nhập NAV thủ công qua tab Giao dịch.` });
    } finally {
      setBusy(false);
    }
  };
  return <Button onClick={run} loading={busy}>{compact ? "Cập nhật NAV" : "Cập nhật NAV (fmarket)"}</Button>;
}

function Body() {
  const { status, error, load } = useData();
  if (status === "loading") return <Spin size="large" style={{ display: "block", marginTop: 120 }} />;
  if (status === "login") return <Login />;
  if (status === "error") return <Result status="error" title="Không tải được dữ liệu" subTitle={error} extra={<Button onClick={load}>Thử lại</Button>} />;
  return <Tabs items={TABS} destroyOnHidden />;
}

export default function App({ mode, onModeChange }) {
  const { status, logout } = useData();
  const { md } = Grid.useBreakpoint();
  const { token } = theme.useToken();
  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, height: "auto", lineHeight: "normal", padding: md ? "14px 24px" : "12px 16px", borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
        <img src="/favicon.svg" alt="" width={28} height={28} />
        <Typography.Title level={4} style={{ margin: 0, whiteSpace: "nowrap" }}>CCQ Tracker</Typography.Title>
        {md && <Tag>Cập nhật: {dmy(today())}</Tag>}
        <div style={{ flex: 1 }} />
        <Space wrap>
          <Switch
            checked={mode === "dark"}
            onChange={(on) => onModeChange(on ? "dark" : "light")}
            checkedChildren="Tối"
            unCheckedChildren="Sáng"
            aria-label="Giao diện tối"
          />
          {status === "ready" && (
            <>
            <RefreshNavButton compact={!md} />
            <Button onClick={logout}>Đăng xuất</Button>
            </>
          )}
        </Space>
      </Layout.Header>
      <Layout.Content style={{ padding: md ? "8px 24px 24px" : "4px 12px 16px", maxWidth: 1200, width: "100%", margin: "0 auto" }}>
        <Body />
      </Layout.Content>
    </Layout>
  );
}
