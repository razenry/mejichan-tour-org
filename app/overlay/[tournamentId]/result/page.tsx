"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { ResultOverlay } from "@/components/overlay/ResultOverlay";

export default function ResultOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);

  if (!data) return null;

  return <ResultOverlay data={data} />;
}
