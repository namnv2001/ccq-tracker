import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { App as AntApp, ConfigProvider, theme } from "antd";
import viVN from "antd/locale/vi_VN";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import { DataProvider } from "./data.jsx";
import App from "./App.jsx";

dayjs.locale("vi");

const THEME_KEY = "theme";
const initialMode = () =>
  localStorage.getItem(THEME_KEY) ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

function Root() {
  const [mode, setMode] = useState(initialMode);
  const dark = mode === "dark";

  useEffect(() => {
    document.documentElement.style.colorScheme = mode;
  }, [mode]);

  const changeMode = (m) => {
    localStorage.setItem(THEME_KEY, m);
    setMode(m);
  };

  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: { colorPrimary: "#4d8bff" },
        // antd's header stays navy (#001529) under both algorithms
        components: dark ? undefined : { Layout: { headerBg: "#ffffff" } },
      }}
    >
      <AntApp>
        <DataProvider>
          <App mode={mode} onModeChange={changeMode} />
        </DataProvider>
      </AntApp>
    </ConfigProvider>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
