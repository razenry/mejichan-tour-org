"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { resolveOverlayAnimation, type OverlayAnimationKey } from "@/lib/animations";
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

  const overlayKey: OverlayAnimationKey =
    data.overlayMode === "live"
      ? "live"
      : data.overlayMode === "result"
      ? "result"
      : data.overlayMode === "spotlight" || data.overlayMode === "profile"
      ? "spotlight"
      : "lobby";

  const anim = resolveOverlayAnimation(data, overlayKey);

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
      enabled={anim.transitionsEnabled}
      idleEnabled={anim.idleEnabled}
      floatingEnabled={anim.floatingEnabled}
      reducedMotion={anim.reducedMotion}
      styleType={anim.transitionStyle}
      durationMs={anim.durationMs}
      intensity={anim.intensity}
    >
      {renderScene()}
    </OverlayTransitionWrapper>
  );
}
