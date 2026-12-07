import { NextRequest, NextResponse } from "next/server";
import { searchCharacters } from "@/lib/umapyoi";
import { requireUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") || "";

    const results = await searchCharacters(query);

    return NextResponse.json({
      success: true,
      data: results,
      attribution: "Data provided by Umapyoi.net",
    });
  } catch (error) {
    console.error("Error searching Uma Musume characters:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to search Uma characters. Please try again.",
      },
      { status: 500 }
    );
  }
}

