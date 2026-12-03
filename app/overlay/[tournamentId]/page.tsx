"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { OverlayTransitionWrapper } from "@/components/overlay/OverlayTransitionWrapper";
import { LobbyOverlay } from "@/components/overlay/LobbyOverlay";
import { LiveOverlay } from "@/components/overlay/LiveOverlay";
import { ResultOverlay } from "@/components/overlay/ResultOverlay";
import { ProfileOverlay } from "@/components/overlay/ProfileOverlay";
import { SpotlightOverlay } from "@/components/overlay/SpotlightOverlay";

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

  const renderScene = () => {
    switch (data.overlayMode) {
      case "live":
        return <LiveOverlay data={data} />;
      case "result":
        return <ResultOverlay data={data} />;
      case "spotlight":
        return <SpotlightOverlay data={data} />;
      case "profile":
        return <ProfileOverlay data={data} />;
      case "lobby":
      default:
        return <LobbyOverlay data={data} />;
    }
  };

  // Transition key changes on scene switch or match switch
  const transitionKey = `${data.overlayMode}:${data.currentMatchId || "none"}`;

  return (
    <OverlayTransitionWrapper
      transitionKey={transitionKey}
      enabled={data.animationsEnabled ?? true}
      reducedMotion={data.reducedMotion ?? false}
      styleType={data.transitionStyle || "fade-slide"}
      durationMs={data.transitionDurationMs ?? 450}
      intensity={data.animationIntensity || "normal"}
    >
      {renderScene()}
    </OverlayTransitionWrapper>
  );
}
