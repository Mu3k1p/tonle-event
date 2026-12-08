// Loading placeholder. Pulse animation is low-cost on mobile.
const roundedClass = {
  sm: "rounded-sm",
  md: "rounded-md",
  card: "rounded-card",
  pill: "rounded-pill"
} as const;

export function Skeleton({
  className = "",
  rounded = "md"
}: {
  className?: string;
  rounded?: keyof typeof roundedClass;
}) {
  return (
    <div
      aria-hidden
      className={`animate-pulse bg-stone ${roundedClass[rounded]} ${className}`}
    />
  );
}

export function SkeletonText({ lines = 2 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={`h-3 ${i === lines - 1 ? "w-2/3" : "w-full"}`}
        />
      ))}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-card border border-stone bg-ivory p-5 shadow-e1">
      <Skeleton className="mb-3 h-4 w-1/3" />
      <SkeletonText lines={2} />
    </div>
  );
}
