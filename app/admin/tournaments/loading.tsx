import { AdminShellSkeleton, TournamentsSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <AdminShellSkeleton>
      <TournamentsSkeleton />
    </AdminShellSkeleton>
  );
}

