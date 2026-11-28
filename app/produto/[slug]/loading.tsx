export default function Loading() {
  return (
    <div className="container-pt pt-4 md:pt-8" role="status" aria-label="Carregando produto">
      <div className="skeleton mb-5 h-4 w-48 rounded" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="skeleton card aspect-square" />
        <div className="space-y-3">
          <div className="skeleton h-3 w-24 rounded" />
          <div className="skeleton h-9 w-4/5 rounded-lg" />
          <div className="skeleton h-10 w-40 rounded-lg" />
          <div className="skeleton mt-6 h-12 w-full rounded-xl" />
          <div className="skeleton h-12 w-full rounded-xl" />
          <div className="skeleton mt-6 h-24 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
