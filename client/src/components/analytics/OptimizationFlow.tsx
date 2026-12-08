import type { BenchmarkDisclosure, OptimizationStep } from "../../types";

export function OptimizationFlow({
  steps,
  benchmark,
}: {
  steps: OptimizationStep[];
  benchmark: BenchmarkDisclosure;
}) {
  return (
    <div className="space-y-5">
      <ol className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {steps.map((step, index) => (
          <li key={step.id} className="card p-4">
            <p className="num text-xs text-accent">{String(index + 1).padStart(2, "0")}</p>
            <h3 className="mt-2 text-sm font-semibold text-ink">{step.title}</h3>
            <p className="mt-1 text-xs leading-5 text-muted">{step.detail}</p>
          </li>
        ))}
      </ol>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-ink">Relative median latency</h3>
          <p className="mt-1 text-xs leading-5 text-muted">
            Indexed from the documented {benchmark.latencyReductionPct}% reduction. Before is 100. After is {benchmark.relativeAfter}. Absolute millisecond timings are not recorded here.
          </p>
          <div className="mt-5 space-y-4">
            <LatencyBar label="Before optimization" index={benchmark.relativeBefore} width={100} tone="before" ms={benchmark.beforeMs} />
            <LatencyBar
              label="After optimization"
              index={benchmark.relativeAfter}
              width={benchmark.relativeAfter}
              tone="after"
              ms={benchmark.afterMs}
            />
          </div>
        </div>
        <div className="card border-accent/30 bg-accent/10 p-5">
          <p className="eyebrow">Documented improvement</p>
          <p className="mt-3 text-4xl font-semibold num text-accent">{benchmark.latencyReductionPct}%</p>
          <p className="mt-2 text-sm text-muted">Lower median query latency</p>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Before</dt>
              <dd className="num">{benchmark.beforeMs === null ? "— ms" : `${benchmark.beforeMs} ms`}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">After</dt>
              <dd className="num">{benchmark.afterMs === null ? "— ms" : `${benchmark.afterMs} ms`}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

function LatencyBar({
  label,
  index,
  width,
  tone,
  ms,
}: {
  label: string;
  index: number;
  width: number;
  tone: "before" | "after";
  ms: number | null;
}) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className="num text-ink">
          Index {index} · {ms === null ? "— ms" : `${ms} ms`}
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-white/5">
        <div
          className={`h-2.5 rounded-full ${tone === "before" ? "bg-slate-400" : "bg-accent"}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
