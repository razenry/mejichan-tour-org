"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { StandingsOverlay } from "@/components/overlay/StandingsOverlay";

export default function StandingsOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);
  if (!data) return null;
  return <StandingsOverlay tournamentId={tournamentId} data={data} />;
}
