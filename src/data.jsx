import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import * as store from "./lib/store.js";

const DataContext = createContext(null);

/** db + summary of the portfolio, and the only way to change it. */
export const useData = () => useContext(DataContext);

export function DataProvider({ children }) {
  const [state, setState] = useState({ status: "loading", db: null, version: null });

  const handle = useCallback((e) => {
    if (e.status === 401) setState({ status: "login", db: null, version: null });
    throw e;
  }, []);

  const load = useCallback(async () => {
    try {
      const { db, version } = await api("db");
      setState({ status: "ready", db, version });
    } catch (e) {
      if (e.status === 401) return setState({ status: "login", db: null, version: null });
      setState({ status: "error", error: e.message, db: null, version: null });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Apply fn to a copy and only accept it once the server saved it, so a failed save never shows unsaved data.
  const mutate = useCallback(async (fn) => {
    const next = structuredClone(state.db);
    const result = fn(next);
    try {
      const { version } = await api("db", { method: "PUT", body: { db: next, version: state.version } });
      setState({ status: "ready", db: next, version });
      return result;
    } catch (e) {
      if (e.status === 409) {
        await load();
        throw new Error("Dữ liệu vừa thay đổi, đã tải lại — vui lòng thao tác lại.");
      }
      return handle(e);
    }
  }, [state.db, state.version, load, handle]);

  const login = useCallback(async (user, pass) => {
    await api("login", { method: "POST", body: { user, pass } });
    await load();
  }, [load]);

  const logout = useCallback(async () => {
    await api("logout", { method: "POST" }).catch(() => {});
    setState({ status: "login", db: null, version: null });
  }, []);

  const refreshNav = useCallback(async () => {
    const r = await api("refresh-nav", { method: "POST" }).catch(handle);
    await load();
    return r;
  }, [load, handle]);

  const summary = useMemo(() => (state.db ? store.portfolioSummary(state.db) : null), [state.db]);

  const value = useMemo(
    () => ({ ...state, summary, load, mutate, login, logout, refreshNav }),
    [state, summary, load, mutate, login, logout, refreshNav],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
