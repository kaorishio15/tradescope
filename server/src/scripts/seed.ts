import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { SECTOR_ORDER } from "../data/companies";
import { formatYmd } from "../data/calendar";
import { buildDataset } from "../data/generate";
import { loadMarketDataset } from "../data/marketCache";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
dotenv.config({ path: path.join(root, ".env") });

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  console.error("Set DATABASE_URL before seeding. See .env.example.");
  process.exit(1);
}

const { Pool } = pg;
const pool = new Pool({ connectionString: databaseUrl });

function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

async function insertBatch(
  client: pg.PoolClient,
  sql: string,
  values: unknown[],
): Promise<void> {
  await client.query(sql, values);
}

async function main(): Promise<void> {
  const schema = fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8");
  const dataset =
    process.env.MARKET_DATA?.trim().toLowerCase() === "sample" ? buildDataset() : await loadMarketDataset().catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`Market download failed (${message}). Seeding the synthetic sample.`);
      return buildDataset();
    });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(schema);

    for (const [index, sector] of SECTOR_ORDER.entries()) {
      await client.query("INSERT INTO sectors (sector_id, slug, sector_name) VALUES ($1, $2, $3)", [
        index + 1,
        sector.slug,
        sector.name,
      ]);
    }

    const sectorIds = new Map(SECTOR_ORDER.map((sector, index) => [sector.slug, index + 1]));
    const industryIds = new Map<string, number>();
    let nextIndustry = 1;
    for (const company of dataset.companies) {
      const key = `${company.sectorSlug}:${company.industry}`;
      if (industryIds.has(key)) continue;
      const id = nextIndustry;
      nextIndustry += 1;
      industryIds.set(key, id);
      await client.query(
        "INSERT INTO industries (industry_id, sector_id, industry_name) VALUES ($1, $2, $3)",
        [id, sectorIds.get(company.sectorSlug), company.industry],
      );
    }

    for (const company of dataset.companies) {
      await client.query(
        `INSERT INTO companies (company_id, ticker, company_name, sector_id, industry_id, market_cap)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          company.companyId,
          company.ticker,
          company.companyName,
          sectorIds.get(company.sectorSlug),
          industryIds.get(`${company.sectorSlug}:${company.industry}`),
          company.marketCap,
        ],
      );
    }

    const batch = 2000;
    let companyIds: number[] = [];
    let dates: string[] = [];
    let opens: number[] = [];
    let highs: number[] = [];
    let lows: number[] = [];
    let closes: number[] = [];
    let volumes: number[] = [];
    let returns: Array<number | null> = [];
    let ma20: Array<number | null> = [];
    let ma50: Array<number | null> = [];
    let ma200: Array<number | null> = [];
    let vol20: Array<number | null> = [];
    let avgVol: Array<number | null> = [];

    const flush = async () => {
      if (companyIds.length === 0) return;
      await insertBatch(
        client,
        `INSERT INTO stock_prices (company_id, trading_date, open, high, low, close, adjusted_close, volume)
         SELECT * FROM UNNEST($1::int[], $2::date[], $3::float8[], $4::float8[], $5::float8[], $6::float8[], $7::float8[], $8::bigint[])`,
        [companyIds, dates, opens, highs, lows, closes, closes, volumes],
      );
      await insertBatch(
        client,
        `INSERT INTO daily_metrics (company_id, trading_date, daily_return, ma_20, ma_50, ma_200, rolling_vol_20, avg_volume_20)
         SELECT * FROM UNNEST($1::int[], $2::date[], $3::float8[], $4::float8[], $5::float8[], $6::float8[], $7::float8[], $8::float8[])`,
        [companyIds, dates, returns, ma20, ma50, ma200, vol20, avgVol],
      );
      companyIds = [];
      dates = [];
      opens = [];
      highs = [];
      lows = [];
      closes = [];
      volumes = [];
      returns = [];
      ma20 = [];
      ma50 = [];
      ma200 = [];
      vol20 = [];
      avgVol = [];
    };

    for (const company of dataset.companies) {
      const series = dataset.series[company.index];
      const metrics = dataset.metrics[company.index];
      if (!series || !metrics) continue;
      for (let i = 0; i < dataset.calendar.length; i += 1) {
        const close = series.close[i];
        if (close === undefined || !Number.isFinite(close)) continue;
        companyIds.push(company.companyId);
        dates.push(formatYmd(dataset.calendar[i] ?? 0));
        opens.push(series.open[i] ?? close);
        highs.push(series.high[i] ?? close);
        lows.push(series.low[i] ?? close);
        closes.push(close);
        volumes.push(Math.round(series.volume[i] ?? 0));
        returns.push(finiteOrNull(metrics.dailyReturn[i] ?? Number.NaN));
        ma20.push(finiteOrNull(metrics.ma20[i] ?? Number.NaN));
        ma50.push(finiteOrNull(metrics.ma50[i] ?? Number.NaN));
        ma200.push(finiteOrNull(metrics.ma200[i] ?? Number.NaN));
        vol20.push(finiteOrNull(metrics.vol20[i] ?? Number.NaN));
        avgVol.push(finiteOrNull(metrics.avgVolume20[i] ?? Number.NaN));
        if (companyIds.length >= batch) {
          await flush();
          if (dates.length === 0 && companyIds.length === 0) {
            const inserted = company.companyId;
            if (inserted % 10 === 0) console.log(`Seeded through company ${inserted} / ${dataset.companies.length}`);
          }
        }
      }
    }
    await flush();
    await client.query("COMMIT");
    console.log(
      `Seeded ${dataset.companies.length} companies and ${dataset.priceRecords.toLocaleString("en-US")} price rows.`,
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
