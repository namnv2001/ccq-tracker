import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App as AntApp, ConfigProvider, theme } from "antd";
import viVN from "antd/locale/vi_VN";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import { DataProvider } from "./data.jsx";
import App from "./App.jsx";

dayjs.locale("vi");

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ConfigProvider locale={viVN} theme={{ algorithm: theme.darkAlgorithm, token: { colorPrimary: "#4d8bff" } }}>
      <AntApp>
        <DataProvider>
          <App />
        </DataProvider>
      </AntApp>
    </ConfigProvider>
  </StrictMode>,
);
