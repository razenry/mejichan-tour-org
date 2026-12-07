import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  OPERATOR_COOKIE_NAME,
  clearAllAuthCookies,
  createOperatorToken,
  getAuthenticatedUser,
} from "@/lib/auth";

const LoginSchema = z.object({
  password: z.string().min(1),
  actor: z.string().trim().min(1).max(60).default("operator"),
});

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ success: true, authenticated: false, actor: null, user: null });
  }
  return NextResponse.json({
    success: true,
    authenticated: true,
    actor: user.username,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      status: user.status,
    },
  });
}

export async function POST(req: NextRequest) {
  const expected = process.env.OPERATOR_PASSWORD;
  if (!expected) {
    return NextResponse.json(
      { success: false, error: "OPERATOR_PASSWORD is not configured on the server" },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Invalid login payload" }, { status: 400 });
  }

  const ha = crypto.createHash("sha256").update(parsed.data.password).digest();
  const hb = crypto.createHash("sha256").update(expected).digest();
  if (!crypto.timingSafeEqual(ha, hb)) {
    return NextResponse.json({ success: false, error: "Invalid credentials" }, { status: 401 });
  }

  const token = createOperatorToken(parsed.data.actor);
  if (!token) {
    return NextResponse.json({ success: false, error: "Signing secret unavailable" }, { status: 503 });
  }

  const isHttps =
    req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
  const res = NextResponse.json({ success: true, actor: parsed.data.actor });
  res.cookies.set(OPERATOR_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 12 * 60 * 60,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  clearAllAuthCookies(res);
  return res;
}
