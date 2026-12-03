const nf = (opts) => new Intl.NumberFormat("vi-VN", opts);

export const vnd = (n) => nf({ maximumFractionDigits: 0 }).format(Math.round(n || 0)) + " đ";
export const num = (n, d = 2) => nf({ maximumFractionDigits: d, minimumFractionDigits: d }).format(n || 0);
export const navFmt = (n) => nf({ maximumFractionDigits: 4 }).format(n || 0) + " đ";
export const pct = (x) => (x >= 0 ? "+" : "") + num(x * 100, 2) + "%";
// sv-SE formats as YYYY-MM-DD in the local time zone; toISOString() would give yesterday before 07:00 in Vietnam.
export const today = () => new Date().toLocaleDateString("sv-SE");

// Mid-tone so one value stays legible on both antd's white and near-black surfaces.
export const UP = "#119b63";
export const DOWN = "#e0464c";
export const pnlColor = (x) => (x >= 0 ? UP : DOWN);
export const COLORS = ["#4d8bff", "#24c38a", "#f2a33c", "#a06bff", "#f2555a", "#3ccfdc"];

/** Spread onto <InputNumber> to type numbers the vi-VN way: "." groups thousands, "," is the decimal mark. */
export const vnNumberInput = {
  formatter: (v, { userTyping, input }) => {
    if (v == null || v === "") return "";
    if (userTyping) return input;
    const [int, dec] = String(v).split(".");
    return int.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (dec ? "," + dec : "");
  },
  parser: (s) => (s ?? "").replace(/\./g, "").replace(",", "."),
  decimalSeparator: ",",
  style: { width: "100%" },
};

const ASSET_LABEL = { STOCK: "Cổ phiếu", BOND: "Trái phiếu", BALANCED: "Cân bằng" };
export const assetLabel = (t) => ASSET_LABEL[t] ?? t;
