import { AdminShellSkeleton, OverlaySettingsSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <AdminShellSkeleton>
      <OverlaySettingsSkeleton />
    </AdminShellSkeleton>
  );
}

