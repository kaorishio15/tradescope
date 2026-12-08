export function ErrorState({ message }: { message: string }) {
  return (
    <div className="card border-down/20 bg-red-50 px-5 py-4" role="alert">
      <p className="text-sm font-medium text-down">Something went wrong</p>
      <p className="mt-1 text-sm text-ink">{message}</p>
    </div>
  );
}
