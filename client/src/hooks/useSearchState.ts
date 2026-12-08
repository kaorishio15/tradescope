import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

export function useSearchField(key: string, fallback = "") {
  const [params, setParams] = useSearchParams();
  const value = params.get(key) ?? fallback;
  const setValue = useCallback(
    (next: string) => {
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          if (!next || next === fallback) copy.delete(key);
          else copy.set(key, next);
          return copy;
        },
        { replace: true },
      );
    },
    [fallback, key, setParams],
  );
  return [value, setValue] as const;
}

export function useSearchChoice<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const [params, setParams] = useSearchParams();
  const raw = params.get(key);
  const value = raw && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
  const setValue = useCallback(
    (next: T) => {
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          if (next === fallback) copy.delete(key);
          else copy.set(key, next);
          return copy;
        },
        { replace: true },
      );
    },
    [fallback, key, setParams],
  );
  return [value, setValue] as const;
}

/** Dashboard default is a ticker. An empty selection is stored as `index` so a refresh keeps the equal-weight view. */
export function useTickerParam(fallback: string) {
  const [params, setParams] = useSearchParams();
  const raw = params.get("ticker");
  const value = raw === "index" ? "" : (raw ?? fallback);
  const setValue = useCallback(
    (next: string) => {
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          if (next === fallback) copy.delete("ticker");
          else if (!next) copy.set("ticker", "index");
          else copy.set("ticker", next.toUpperCase());
          return copy;
        },
        { replace: true },
      );
    },
    [fallback, setParams],
  );
  return [value, setValue] as const;
}
