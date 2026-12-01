export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12" aria-busy="true" aria-label="Loading students">
      <div className="h-10 w-64 animate-pulse rounded-lg bg-line" />
      <div className="mt-6 h-11 w-full animate-pulse rounded-lg bg-line" />
      <ul className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <li key={i} className="h-44 animate-pulse rounded-2xl border border-line bg-white" />
        ))}
      </ul>
    </div>
  );
}
