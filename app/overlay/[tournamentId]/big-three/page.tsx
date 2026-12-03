"use client";

import { Suspense, use } from "react";
import { useSearchParams } from "next/navigation";
import { useOverlayRealtime } from "@/lib/useOverlayRealtime";
import { BigThreeOverlay } from "@/components/overlay/BigThreeOverlay";

function BigThreeInner({ tournamentId }: { tournamentId: string }) {
  const searchParams = useSearchParams();
  const { data } = useOverlayRealtime(tournamentId);
  if (!data) return null;

  const queryMode = searchParams.get("mode");
  const mode: "pre_race" | "post_race" =
    queryMode === "post"
      ? "post_race"
      : queryMode === "pre"
      ? "pre_race"
      : data.overlayMode === "post_race_spotlight"
      ? "post_race"
      : "pre_race";

  return <BigThreeOverlay data={data} mode={mode} />;
}

export default function BigThreeOverlayPage({
  params,
}: {
  params: Promise<{ tournamentId: string }>;
}) {
  const { tournamentId } = use(params);
  return (
    <Suspense fallback={null}>
      <BigThreeInner tournamentId={tournamentId} />
    </Suspense>
  );
}
