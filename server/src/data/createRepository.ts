import { createPostgresRepository } from "./postgresRepository";
import type { MarketRepository } from "./repository";
import { createSampleRepository } from "./sampleRepository";

export async function createRepository(): Promise<MarketRepository> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.log("DATABASE_URL is not set. Serving the synthetic sample dataset.");
    return createSampleRepository();
  }

  try {
    const repo = await createPostgresRepository(databaseUrl);
    const meta = await repo.meta();
    if (meta.counts.companies === 0 || meta.counts.priceRecords === 0) {
      throw new Error("PostgreSQL is connected but the market tables are empty. Run npm run db:init.");
    }
    console.log(
      `PostgreSQL connected: ${meta.counts.companies} companies, ${meta.counts.priceRecords.toLocaleString("en-US")} prices.`,
    );
    return repo;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`PostgreSQL is not ready (${message}). Serving the synthetic sample dataset.`);
    return createSampleRepository();
  }
}
