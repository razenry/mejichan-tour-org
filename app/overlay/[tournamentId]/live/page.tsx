"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { LiveOverlay } from "@/components/overlay/LiveOverlay";

export default function LiveOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);

  if (!data) {
    return null; // transparent while loading in OBS
  }

  return <LiveOverlay data={data} />;
}

