"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { LobbyOverlay } from "@/components/overlay/LobbyOverlay";
import { LiveOverlay } from "@/components/overlay/LiveOverlay";
import { ResultOverlay } from "@/components/overlay/ResultOverlay";
import { ProfileOverlay } from "@/components/overlay/ProfileOverlay";

export default function DynamicOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);

  // Keep transparent while initializing so OBS browser source never flashes opaque boxes
  if (!data) {
    return null;
  }

  switch (data.overlayMode) {
    case "live":
      return <LiveOverlay data={data} />;
    case "result":
      return <ResultOverlay data={data} />;
    case "profile":
      return <ProfileOverlay data={data} />;
    case "lobby":
    default:
      return <LobbyOverlay data={data} />;
  }
}
