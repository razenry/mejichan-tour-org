import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE = "tour_org_session";
const LEGACY_OPERATOR_COOKIE = "tour_org_operator";

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Protect /admin/* UI routes with session cookie presence check
  // (Full cryptographic & DB revocation validation runs inside API/server handlers)
  if (pathname.startsWith("/admin")) {
    const hasSession = Boolean(
      req.cookies.get(SESSION_COOKIE)?.value ||
        req.cookies.get(LEGACY_OPERATOR_COOKIE)?.value,
    );
    const devBypass =
      process.env.NODE_ENV !== "production" && process.env.ALLOW_DEV_NO_AUTH === "true";

    if (!hasSession && !devBypass) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
  }

  const res = NextResponse.next();

  // Baseline security headers
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  // Overlay routes must remain embeddable in OBS Browser Source & same-origin preview iframe
  if (pathname.startsWith("/overlay/")) {
    res.headers.set("X-Frame-Options", "SAMEORIGIN");
  } else {
    res.headers.set("X-Frame-Options", "DENY");
  }

  if (process.env.NODE_ENV === "production") {
    res.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }

  return res;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/overlay/:path*",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/api/:path*",
  ],
};
