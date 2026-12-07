import { NextRequest, NextResponse } from "next/server";
import { getCharacterOutfits } from "@/lib/umapyoi";
import { requireUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const charaIdStr = searchParams.get("charaId");

    if (!charaIdStr) {
      return NextResponse.json(
        { success: false, error: "charaId is required" },
        { status: 400 }
      );
    }

    const charaId = Number(charaIdStr);
    if (isNaN(charaId)) {
      return NextResponse.json(
        { success: false, error: "Invalid charaId" },
        { status: 400 }
      );
    }

    const outfits = await getCharacterOutfits(charaId);

    return NextResponse.json({
      success: true,
      data: outfits,
    });
  } catch (error) {
    console.error("Error fetching outfits:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch outfits" },
      { status: 500 }
    );
  }
}

