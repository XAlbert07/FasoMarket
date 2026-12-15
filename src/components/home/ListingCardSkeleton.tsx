import { Skeleton } from "@/components/ui/skeleton";

export const ListingCardSkeleton = () => (
  <div className="skeleton-pulse overflow-hidden rounded-lg border border-border bg-card" aria-hidden="true">
    <Skeleton className="aspect-[4/3] w-full rounded-none" />
    <div className="p-3">
      <Skeleton className="h-[22px] w-1/2" />
      <Skeleton className="mt-2 h-4 w-full" />
      <Skeleton className="mt-1.5 h-4 w-2/3" />
      <div className="flex justify-between pt-3">
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="h-3.5 w-14" />
      </div>
    </div>
  </div>
);

export const ListingCardSkeletonRow = ({ count = 5 }: { count?: number }) => (
  <>
    {Array.from({ length: count }).map((_, i) => (
      <ListingCardSkeleton key={i} />
    ))}
  </>
);
