"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { NextMatchOverlay } from "@/components/overlay/NextMatchOverlay";

export default function NextMatchOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);
  if (!data) return null;
  return <NextMatchOverlay data={data} />;
}
