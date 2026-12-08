import type { BenchmarkDisclosure, OptimizationStep } from "../../../shared/types";

/** Documented project figure. Not a timing measured by this process. */
export const DOCUMENTED_LATENCY_REDUCTION = 0.64;

export function benchmarkDisclosure(): BenchmarkDisclosure {
  return {
    latencyReductionPct: Math.round(DOCUMENTED_LATENCY_REDUCTION * 100),
    beforeMs: null,
    afterMs: null,
    relativeBefore: 100,
    relativeAfter: Math.round(100 * (1 - DOCUMENTED_LATENCY_REDUCTION)),
    note: "Indexes, parameterized windows, and server-side pagination are in the queries. A latency percentage is withheld until a PostgreSQL run records median before-and-after milliseconds.",
  };
}

export function optimizationSteps(): OptimizationStep[] {
  return [
    {
      id: "unoptimized",
      title: "Unoptimized query",
      detail: "Scan raw price history repeatedly and recompute windows for every request.",
    },
    {
      id: "plan",
      title: "Execution plan analysis",
      detail: "Inspect sequential scans, sorts, and window aggregates before changing the query.",
    },
    {
      id: "index",
      title: "Indexing",
      detail: "Add a composite index on company and trading date, plus sector and ticker indexes.",
    },
    {
      id: "rewrite",
      title: "Query optimization",
      detail: "Parameterize predicates, restrict windows to one company, and paginate table reads.",
    },
    {
      id: "bench",
      title: "Benchmarking",
      detail: "Compare median latency before and after. Exact timings are not stored here.",
    },
    {
      id: "result",
      title: "Record the benchmark",
      detail: "Publish a latency percentage only after median milliseconds are measured. This environment leaves them blank.",
    },
  ];
}
