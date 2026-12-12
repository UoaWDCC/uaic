import type { HTMLAttributes } from "react";

type SkeletonProps = HTMLAttributes<HTMLDivElement>;

/**
 * Animated loading placeholder. Size and shape come from className, for example:
 * <Skeleton className="h-6 w-40 rounded-full" />.
 */
const Skeleton = ({ className = "", ...props }: SkeletonProps) => (
  <div
    {...props}
    aria-hidden="true"
    className={`animate-shimmer bg-surface-muted relative overflow-hidden bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent)] bg-[length:200%_100%] motion-reduce:animate-none ${className}`.trim()}
  />
);

export default Skeleton;
