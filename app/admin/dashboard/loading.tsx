import { AdminShellSkeleton, DashboardSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <AdminShellSkeleton>
      <DashboardSkeleton />
    </AdminShellSkeleton>
  );
}

