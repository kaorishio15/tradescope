import { useCallback, useState } from "react";

const KEY = "tradescope.watchlist";
const COMPARE_KEY = "tradescope.compare";

function readList(key: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return [...new Set(raw.filter((item): item is string => typeof item === "string").map((item) => item.toUpperCase()))].slice(0, 12);
  } catch {
    return [];
  }
}

export function readSavedComparison(): string | null {
  const value = localStorage.getItem(COMPARE_KEY);
  return value && value.trim() ? value : null;
}

export function writeSavedComparison(tickers: string[]) {
  localStorage.setItem(COMPARE_KEY, tickers.join(","));
}

export function useWatchlist() {
  const [tickers, setTickers] = useState(() => readList(KEY));

  const toggle = useCallback((ticker: string) => {
    const symbol = ticker.toUpperCase();
    setTickers((current) => {
      const next = current.includes(symbol) ? current.filter((item) => item !== symbol) : [symbol, ...current].slice(0, 12);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const remove = useCallback((ticker: string) => {
    const symbol = ticker.toUpperCase();
    setTickers((current) => {
      const next = current.filter((item) => item !== symbol);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { tickers, toggle, remove, has: (ticker: string) => tickers.includes(ticker.toUpperCase()) };
}
