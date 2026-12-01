import { AdminShellSkeleton, DashboardSkeleton } from "@/components/ui/Skeleton";

export default function AdminLoading() {
  return (
    <AdminShellSkeleton>
      <DashboardSkeleton />
    </AdminShellSkeleton>
  );
}
