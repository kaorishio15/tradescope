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
    note: "64% is the documented median query-latency reduction for this project after indexing and query redesign. Absolute before/after millisecond timings are not recorded in this environment, so they are left blank. The relative index sets the unoptimized median at 100 and the optimized median at 36, which is the same 64% reduction. It is a database-engineering result, not a market statistic.",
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
      title: "64% lower median latency",
      detail: "Documented improvement after the redesign. Shown as an index, not as invented milliseconds.",
    },
  ];
}
