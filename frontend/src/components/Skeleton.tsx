/** Placeholder with the same footprint as the content it stands in for. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-fill ${className}`} />;
}
