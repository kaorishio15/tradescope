export function LoadingSkeleton({ variant = "page" }: { variant?: "page" | "chart" | "table" | "cards" }) {
  if (variant === "cards") {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="card h-32 animate-pulse bg-white/5" />
        ))}
      </div>
    );
  }
  if (variant === "chart") {
    return <div className="card h-[380px] animate-pulse bg-white/5" />;
  }
  if (variant === "table") {
    return (
      <div className="card space-y-3 p-4">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-8 animate-pulse rounded bg-white/5" />
        ))}
      </div>
    );
  }
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-8 w-56 animate-pulse rounded bg-white/10" />
      <div className="h-4 w-96 max-w-full animate-pulse rounded bg-white/5" />
      <LoadingSkeleton variant="cards" />
      <LoadingSkeleton variant="chart" />
    </div>
  );
}
