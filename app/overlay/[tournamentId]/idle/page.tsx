"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { IdleOverlay } from "@/components/overlay/IdleOverlay";

export default function IdleOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);
  if (!data) return null;
  return <IdleOverlay data={data} />;
}
