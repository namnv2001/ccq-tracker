import { useEffect, useRef } from "react";
import Chart from "chart.js/auto";

Chart.defaults.locale = "vi-VN";
Chart.defaults.color = "#8b97ad";
Chart.defaults.borderColor = "#2c3852";

/** Thin wrapper: rebuilds the Chart.js chart whenever `config` changes (memoize it in the caller). */
export default function ChartCanvas({ config, height = 300 }) {
  const ref = useRef(null);
  useEffect(() => {
    const chart = new Chart(ref.current, { ...config, options: { maintainAspectRatio: false, ...config.options } });
    return () => chart.destroy();
  }, [config]);
  return <div style={{ position: "relative", height }}><canvas ref={ref} /></div>;
}
