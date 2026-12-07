import { NextRequest, NextResponse } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Same-origin CSRF check for cookie-authenticated mutating API requests.
 * Requests using explicit Bearer or Bridge tokens are exempt from browser CSRF.
 */
export function verifyCsrfOrigin(req: NextRequest): NextResponse | null {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) return null;

  // Non-cookie API clients using Authorization / Bridge tokens are not vulnerable to CSRF
  if (req.headers.get("authorization") || req.headers.get("x-bridge-token")) {
    return null;
  }

  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");

  // Non-browser scripts / server-side tests without Origin or Referer
  if (!origin && !referer) {
    return null;
  }

  const allowedHosts = new Set<string>();
  if (host) allowedHosts.add(host.toLowerCase());
  const configuredAppUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configuredAppUrl) {
    try {
      allowedHosts.add(new URL(configuredAppUrl).host.toLowerCase());
    } catch {
      // ignore malformed env
    }
  }

  const candidateUrl = origin || referer;
  if (!candidateUrl) return null;

  try {
    const parsedHost = new URL(candidateUrl).host.toLowerCase();
    if (allowedHosts.size > 0 && !allowedHosts.has(parsedHost)) {
      return NextResponse.json(
        { success: false, error: "CSRF origin mismatch" },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request origin" },
      { status: 403 },
    );
  }

  return null;
}
