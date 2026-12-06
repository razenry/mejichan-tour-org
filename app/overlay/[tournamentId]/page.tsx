"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { resolveOverlayAnimation, type OverlayAnimationKey } from "@/lib/animations";
import { OverlayTransitionWrapper } from "@/components/overlay/OverlayTransitionWrapper";
import { IdleOverlay } from "@/components/overlay/IdleOverlay";
import { LobbyOverlay } from "@/components/overlay/LobbyOverlay";
import { BigThreeOverlay } from "@/components/overlay/BigThreeOverlay";
import { LiveOverlay } from "@/components/overlay/LiveOverlay";
import { ResultOverlay } from "@/components/overlay/ResultOverlay";
import { StandingsOverlay } from "@/components/overlay/StandingsOverlay";
import { NextMatchOverlay } from "@/components/overlay/NextMatchOverlay";
import { ProfileOverlay } from "@/components/overlay/ProfileOverlay";
import { SpotlightOverlay } from "@/components/overlay/SpotlightOverlay";

export default function DynamicOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data, connectionStatus } = useOverlayRealtime(tournamentId);

  // Keep transparent while initializing so OBS browser source never flashes opaque boxes
  if (!data) {
    return null;
  }

  const overlayKey: OverlayAnimationKey =
    data.overlayMode === "live"
      ? "live"
      : data.overlayMode === "result" || data.overlayMode === "standings"
      ? "result"
      : data.overlayMode === "spotlight" ||
        data.overlayMode === "profile" ||
        data.overlayMode === "pre_race_spotlight" ||
        data.overlayMode === "post_race_spotlight"
      ? "spotlight"
      : "lobby";

  const anim = resolveOverlayAnimation(data, overlayKey);

  const renderScene = () => {
    switch (data.overlayMode) {
      case "idle":
        return <IdleOverlay data={data} />;
      case "lobby":
        return <LobbyOverlay data={data} />;
      case "pre_race_spotlight":
        return <BigThreeOverlay data={data} mode="pre_race" />;
      case "live":
        return <LiveOverlay data={data} connectionStatus={connectionStatus} />;
      case "result":
        return <ResultOverlay data={data} />;
      case "post_race_spotlight":
        return <BigThreeOverlay data={data} mode="post_race" />;
      case "standings":
        return <StandingsOverlay tournamentId={tournamentId} data={data} />;
      case "next_match":
        return <NextMatchOverlay data={data} />;
      case "spotlight":
        return <SpotlightOverlay data={data} />;
      case "profile":
        return <ProfileOverlay data={data} />;
      default:
        return <IdleOverlay data={data} />;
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
