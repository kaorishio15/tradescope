import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { IndexNote, SchemaTable, SqlCard } from "../../../shared/types";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

let cached: SqlCard[] | null = null;

function parseChunk(chunk: string): SqlCard {
  const read = (name: string) => {
    const match = chunk.match(new RegExp(`^-- @@${name} (.+)$`, "m"));
    if (!match?.[1]) throw new Error(`SQL catalog is missing @@${name}`);
    return match[1].trim();
  };
  const sql = chunk
    .split("\n")
    .filter((line) => !line.startsWith("-- @@"))
    .join("\n")
    .trim();
  return {
    id: read("query"),
    title: read("title"),
    summary: read("summary"),
    technique: read("technique"),
    sql,
  };
}

export function loadSqlCards(): SqlCard[] {
  if (cached) return cached;
  const text = fs.readFileSync(path.join(root, "db", "analytics.sql"), "utf8");
  cached = text
    .split(/\n(?=-- @@query )/)
    .filter((chunk) => chunk.includes("-- @@query "))
    .map(parseChunk);
  return cached;
}

export function sqlCard(id: string): SqlCard {
  const card = loadSqlCards().find((item) => item.id === id);
  if (!card) throw new Error(`Unknown SQL card ${id}`);
  return card;
}

export const SCHEMA_TABLES: SchemaTable[] = [
  {
    name: "sectors",
    description: "Lookup of GICS-style sectors used to group companies.",
    fields: [
      { name: "sector_id", type: "smallint" },
      { name: "slug", type: "text" },
      { name: "sector_name", type: "text" },
    ],
  },
  {
    name: "industries",
    description: "Industry names owned by a sector. Companies reference an industry row.",
    fields: [
      { name: "industry_id", type: "smallint" },
      { name: "sector_id", type: "smallint" },
      { name: "industry_name", type: "text" },
    ],
  },
  {
    name: "companies",
    description: "One row per publicly traded company in the coverage universe.",
    fields: [
      { name: "company_id", type: "integer" },
      { name: "ticker", type: "text" },
      { name: "company_name", type: "text" },
      { name: "sector_id", type: "smallint", note: "Presented as sector in the product model" },
      { name: "industry_id", type: "smallint", note: "Presented as industry in the product model" },
      { name: "market_cap", type: "numeric" },
    ],
  },
  {
    name: "stock_prices",
    description: "Daily open, high, low, close, adjusted close, and volume.",
    fields: [
      { name: "price_id", type: "bigint" },
      { name: "company_id", type: "integer" },
      { name: "trading_date", type: "date" },
      { name: "open", type: "numeric" },
      { name: "high", type: "numeric" },
      { name: "low", type: "numeric" },
      { name: "close", type: "numeric" },
      { name: "adjusted_close", type: "numeric" },
      { name: "volume", type: "bigint" },
    ],
  },
  {
    name: "daily_metrics",
    description: "Materialized moving averages, returns, rolling volatility, and volume baselines.",
    fields: [
      { name: "company_id", type: "integer" },
      { name: "trading_date", type: "date" },
      { name: "daily_return", type: "double precision" },
      { name: "ma_20", type: "double precision" },
      { name: "ma_50", type: "double precision" },
      { name: "ma_200", type: "double precision" },
      { name: "rolling_vol_20", type: "double precision" },
      { name: "avg_volume_20", type: "double precision" },
    ],
  },
];

export const INDEXES: IndexNote[] = [
  {
    table: "stock_prices",
    definition: "(company_id, trading_date DESC)",
    purpose: "Company history, moving averages, and the latest quote.",
  },
  {
    table: "stock_prices",
    definition: "(trading_date, company_id)",
    purpose: "Cross-sectional reads and date-ordered pagination.",
  },
  {
    table: "daily_metrics",
    definition: "(company_id, trading_date DESC)",
    purpose: "Indexed reads of precomputed rolling analytics.",
  },
  {
    table: "companies",
    definition: "(sector_id)",
    purpose: "Sector membership and sector aggregates.",
  },
  {
    table: "companies",
    definition: "UNIQUE (ticker)",
    purpose: "Point lookups from ticker routes.",
  },
];
