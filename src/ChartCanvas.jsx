import { useEffect, useRef } from "react";
import Chart from "chart.js/auto";
import { theme } from "antd";

Chart.defaults.locale = "vi-VN";

/** Thin wrapper: rebuilds the Chart.js chart whenever `config` changes (memoize it in the caller). */
export default function ChartCanvas({ config, height = 300 }) {
  const ref = useRef(null);
  const { token } = theme.useToken();
  const { colorTextSecondary, colorBorderSecondary, colorBgContainer } = token;
  useEffect(() => {
    // Chart.js paints a canvas, so it can't follow antd's CSS; feed it the current theme's colors and rebuild on change.
    Chart.defaults.color = colorTextSecondary;
    Chart.defaults.borderColor = colorBorderSecondary;
    Chart.defaults.elements.arc.borderColor = colorBgContainer;
    const chart = new Chart(ref.current, { ...config, options: { maintainAspectRatio: false, ...config.options } });
    return () => chart.destroy();
  }, [config, colorTextSecondary, colorBorderSecondary, colorBgContainer]);
  return <div style={{ position: "relative", height }}><canvas ref={ref} /></div>;
}
