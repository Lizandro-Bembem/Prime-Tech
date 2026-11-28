export default function Loading() {
  return (
    <div role="status" aria-label="Carregando" className="space-y-4">
      <div className="skeleton h-9 w-56 max-w-full rounded-lg" />
      <div className="skeleton h-12 w-full rounded-xl" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="skeleton h-24 w-full rounded-2xl" />
      ))}
    </div>
  );
}
