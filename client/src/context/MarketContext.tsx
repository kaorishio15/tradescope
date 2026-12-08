import { createContext, useContext, type ReactNode } from "react";
import { useApi } from "../hooks/useApi";
import type { CompanySummary, DatasetMeta } from "../types";

interface MarketContextValue {
  meta: DatasetMeta | null;
  companies: CompanySummary[] | null;
  loading: boolean;
  error: string | null;
}

const MarketContext = createContext<MarketContextValue | null>(null);

export function MarketProvider({ children }: { children: ReactNode }) {
  const metaQuery = useApi<DatasetMeta>("/api/meta");
  const companyQuery = useApi<CompanySummary[]>("/api/companies");
  const value: MarketContextValue = {
    meta: metaQuery.data,
    companies: companyQuery.data,
    loading: metaQuery.loading || companyQuery.loading,
    error: metaQuery.error ?? companyQuery.error,
  };
  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export function useMarket(): MarketContextValue {
  const value = useContext(MarketContext);
  if (!value) throw new Error("useMarket must be used within MarketProvider");
  return value;
}
