import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Input } from "antd";

const groupThousands = (int) => int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** Digits plus the first "," — the characters that carry meaning; "." grouping is always recomputed. */
const significant = (raw, decimals) => {
  const s = raw.replace(/[^\d,]/g, "");
  if (!decimals) return s.replace(/,/g, "");
  const i = s.indexOf(",");
  return i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/,/g, "");
};

const display = (sig, negative) => {
  const [int, dec] = sig.split(",");
  return (negative ? "-" : "") + groupThousands(int) + (dec !== undefined ? "," + dec : "");
};

const caretAfter = (text, count) => {
  let i = 0;
  for (let kept = 0; i < text.length && kept < count; i++) if (/[\d,]/.test(text[i])) kept++;
  return i;
};

export const parseVN = (text) => {
  const s = text.replace(/\./g, "").replace(",", ".");
  return s === "" || s === "-" || s === "." || s === "-." ? null : Number(s);
};

export const formatVN = (v) => {
  if (v == null || Number.isNaN(v)) return "";
  const [int, dec] = String(Math.abs(v)).split(".");
  return display(int + (dec ? "," + dec : ""), v < 0);
};

/** Pasted text may be "1,234.5", "1.234,5" or "1234.5": the later of the two marks is the decimal one, a lone "." is decimal unless every group after it has 3 digits. */
const normalizePasted = (s) => {
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    return lastDot > lastComma ? s.replace(/,/g, "").replace(/\.(?=[^.]*$)/, ",") : s;
  }
  if (lastDot >= 0 && !s.split(".").slice(1).every((g) => /^\d{3}$/.test(g))) return s.replace(/\.(?=[^.]*$)/, ",");
  return s;
};

/**
 * Number field typed the vi-VN way ("." thousands, "," decimal) and grouped live while typing,
 * keeping the caret next to the same digit. Value in/out is a number or null, like antd InputNumber.
 */
export default function NumberInput({ value, onChange, onBlur, min, max, precision, style, ...rest }) {
  const decimals = precision !== 0;
  const allowNegative = min == null || min < 0;
  const [text, setText] = useState(() => formatVN(value));
  const inputRef = useRef(null);
  const pendingCaret = useRef(null);
  // A "." typed with no "," yet is read as a decimal mark (English habit), but "1.000.000" typed by hand
  // must still mean a million, so remember the "," came from a "." and undo it once it looks like grouping.
  const commaFromDot = useRef(false);

  useEffect(() => {
    if (value !== parseVN(text)) setText(formatVN(value));
  }, [value]);

  useLayoutEffect(() => {
    if (pendingCaret.current == null) return;
    inputRef.current?.input?.setSelectionRange(pendingCaret.current, pendingCaret.current);
    pendingCaret.current = null;
  });

  const commit = (raw, caret) => {
    const negative = allowNegative && raw.trimStart().startsWith("-");
    const sig = significant(raw, decimals);
    const next = display(sig, negative);
    const kept = significant(raw.slice(0, caret), decimals).length;
    pendingCaret.current = Math.max(caretAfter(next, kept), negative ? 1 : 0);
    if (!next.includes(",")) commaFromDot.current = false;
    setText(next);
    const parsed = parseVN(next);
    if (parsed !== value) onChange?.(parsed);
  };

  const handleChange = (e) => {
    const { inputType, data } = e.nativeEvent;
    let raw = e.target.value;
    let caret = e.target.selectionStart ?? raw.length;

    if (inputType === "insertText" && data === "." && decimals) {
      const before = raw.slice(0, caret - 1);
      const after = raw.slice(caret);
      const [, dec] = text.split(",");
      if (!text.includes(",")) {
        raw = before + "," + after;
        commaFromDot.current = true;
      } else if (commaFromDot.current && dec?.length === 3) {
        raw = (before + after).replace(",", "");
        caret -= 2;
        commaFromDot.current = false;
      }
    } else if (inputType === "insertText" && data === "," && decimals) {
      const [, dec] = text.split(",");
      if (commaFromDot.current && dec?.length === 3) {
        raw = raw.replace(",", "");
        caret -= 1;
      }
      commaFromDot.current = false;
    } else if (inputType?.startsWith("delete") && significant(raw, decimals) === significant(text, decimals)) {
      // Only a grouping "." was deleted, which grouping would put right back: delete the digit beside it instead.
      const at = inputType === "deleteContentBackward" ? caret - 1 : caret;
      if (at >= 0 && at < raw.length) {
        raw = raw.slice(0, at) + raw.slice(at + 1);
        if (inputType === "deleteContentBackward") caret = at;
      }
    }
    commit(raw, caret);
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const { selectionStart, selectionEnd } = e.currentTarget;
    const pasted = normalizePasted(e.clipboardData.getData("text").trim());
    commit(text.slice(0, selectionStart) + pasted + text.slice(selectionEnd), selectionStart + pasted.length);
  };

  const handleBlur = (e) => {
    let v = parseVN(text);
    if (commaFromDot.current && text.split(",")[1]?.length === 3) v = parseVN(text.replace(",", ""));
    commaFromDot.current = false;
    if (v != null) {
      if (min != null && v < min) v = min;
      if (max != null && v > max) v = max;
      if (precision != null) v = Number(v.toFixed(precision));
    }
    setText(formatVN(v));
    if (v !== value) onChange?.(v);
    onBlur?.(e);
  };

  return (
    <Input
      {...rest}
      ref={inputRef}
      value={text}
      inputMode={decimals ? "decimal" : "numeric"}
      autoComplete="off"
      onChange={handleChange}
      onPaste={handlePaste}
      onBlur={handleBlur}
      style={{ width: "100%", ...style }}
    />
  );
}
