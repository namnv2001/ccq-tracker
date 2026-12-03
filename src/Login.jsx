import { useState } from "react";
import { Alert, Button, Card, Form, Input } from "antd";
import { useData } from "./data.jsx";

function errorText(e) {
  if (e.status === 401) return "Sai tài khoản hoặc mật khẩu.";
  if (e.status === 429) return `Sai quá nhiều lần, tạm khoá tới ${new Date(e.data?.lockedUntil).toLocaleTimeString("vi-VN")}.`;
  return "Lỗi đăng nhập: " + e.message;
}

export default function Login() {
  const { login } = useData();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async ({ user, pass }) => {
    setBusy(true);
    setError(null);
    try { await login(user, pass); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };

  return (
    <Card title="Đăng nhập" style={{ maxWidth: 360, margin: "80px auto" }}>
      <Form layout="vertical" onFinish={submit} requiredMark={false}>
        <Form.Item label="Tài khoản" name="user" rules={[{ required: true, message: "Nhập tài khoản" }]}>
          <Input autoComplete="username" autoFocus />
        </Form.Item>
        <Form.Item label="Mật khẩu" name="pass" rules={[{ required: true, message: "Nhập mật khẩu" }]}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        {error && <Alert type="error" title={error} style={{ marginBottom: 16 }} showIcon />}
        <Button type="primary" htmlType="submit" loading={busy} block>Đăng nhập</Button>
      </Form>
    </Card>
  );
}
