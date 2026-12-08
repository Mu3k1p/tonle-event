import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Every /api response carries user-scoped data. Never let a CDN or the
// browser serve one request's body to another user.
export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    res.headers.set("Cache-Control", "no-store, must-revalidate");
    res.headers.set("Pragma", "no-cache");
  }
  return res;
}

export const config = {
  matcher: ["/api/:path*"]
};
