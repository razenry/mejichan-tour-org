"use client";

import { use } from "react";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { ProfileOverlay } from "@/components/overlay/ProfileOverlay";

export default function ProfileOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  const { data } = useOverlayRealtime(tournamentId);

  if (!data) return null;

  return <ProfileOverlay data={data} />;
}
