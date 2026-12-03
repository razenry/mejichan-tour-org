"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { resolveOverlayAnimation } from "@/lib/animations";
import { OverlayTransitionWrapper } from "@/components/overlay/OverlayTransitionWrapper";
import { SpotlightOverlay } from "@/components/overlay/SpotlightOverlay";

export default function SpotlightOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);

  if (!data) return null;

  const anim = resolveOverlayAnimation(data, "spotlight");
  const transitionKey = `spotlight:${data.activeSpotlightConfig?.id || "none"}:${data.activeSpotlightConfig?.presentationMode || "single"}`;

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
      <SpotlightOverlay data={data} />
    </OverlayTransitionWrapper>
  );
}
