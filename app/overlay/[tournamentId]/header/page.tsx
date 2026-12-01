"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { TournamentHeaderPart } from "@/components/overlay/parts/TournamentHeaderPart";

export default function HeaderOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);

  if (!data) return null;

  return <TournamentHeaderPart data={data} />;
}

