"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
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

  return (
    <div
      className="p-3 bg-transparent select-none"
      style={{ width: "fit-content", height: "fit-content" }}
    >
      <RealTimePositionBoard data={data} connectionStatus={connectionStatus} />
    </div>
  );
}
