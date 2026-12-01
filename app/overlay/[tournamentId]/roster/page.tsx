"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { RosterPart } from "@/components/overlay/parts/RosterPart";

export default function RosterOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);

  if (!data) return null;

  return <RosterPart data={data} />;
}

