import { AdminShellSkeleton, MatchesSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <AdminShellSkeleton>
      <MatchesSkeleton />
    </AdminShellSkeleton>
  );
}

