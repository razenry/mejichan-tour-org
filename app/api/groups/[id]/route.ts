import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { GroupUpdateSchema } from "@/lib/validations";
import { realtimeHub } from "@/lib/events";
import { assertGroupAccess } from "@/lib/auth";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await assertGroupAccess(req, id);
    if (!access.ok) return access.response;

    const body = await req.json();
    const validated = GroupUpdateSchema.parse(body);

    const group = await prisma.group.update({
      where: { id },
      data: validated,
    });

    realtimeHub.broadcast(group.tournamentId, "group_updated", group);

    return NextResponse.json({ success: true, data: group });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Error updating group";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await assertGroupAccess(req, id);
    if (!access.ok) return access.response;

    const group = await prisma.group.delete({
      where: { id },
    });

    realtimeHub.broadcast(group.tournamentId, "group_deleted", { id });

    return NextResponse.json({ success: true, message: "Group deleted" });
  } catch (error) {
    console.error("Error deleting group:", error);
    return NextResponse.json({ success: false, error: "Failed to delete group" }, { status: 500 });
  }
}

