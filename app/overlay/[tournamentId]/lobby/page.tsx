"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { LobbyOverlay } from "@/components/overlay/LobbyOverlay";

export default function LobbyOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);

  if (!data) return null;

  return <LobbyOverlay data={data} />;
}
