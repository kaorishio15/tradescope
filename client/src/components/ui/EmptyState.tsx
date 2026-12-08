export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="card px-6 py-12 text-center">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{detail}</p>
    </div>
  );
}
