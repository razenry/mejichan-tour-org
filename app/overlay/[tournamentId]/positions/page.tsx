"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { resolveOverlayAnimation } from "@/lib/animations";
import { RealTimePositionBoard } from "@/components/overlay/RealTimePositionBoard";

export default function PositionBoardOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data, connectionStatus } = useOverlayRealtime(tournamentId);

  if (!data) {
    return null; // transparent while loading in OBS
  }

  const anim = resolveOverlayAnimation(data, "live");
  const reducedMotion = !anim.transitionsEnabled || Boolean(data.reducedMotion);

  return (
    <div
      className="p-3 bg-transparent select-none"
      style={{ width: "fit-content", height: "fit-content" }}
    >
      <RealTimePositionBoard
        data={data}
        connectionStatus={connectionStatus}
        reducedMotion={reducedMotion}
      />
    </div>
  );
}
