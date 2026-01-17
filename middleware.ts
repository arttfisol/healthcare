import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getUserFromCookie } from "@/lib/auth";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public paths that don't require authentication
  const publicPaths = ["/login"];
  const isPublicPath = publicPaths.some((path) => pathname.startsWith(path));

  // Get user from cookie
  const cookie = request.cookies.get("user");
  const user = cookie ? getUserFromCookie(`user=${cookie.value}`) : null;

  // Redirect to login if not authenticated and trying to access protected route
  if (!isPublicPath && !user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Redirect to patients if authenticated and trying to access login
  if (isPublicPath && user) {
    return NextResponse.redirect(new URL("/patients", request.url));
  }

  // Redirect root to patients if authenticated, login otherwise
  if (pathname === "/") {
    if (user) {
      return NextResponse.redirect(new URL("/patients", request.url));
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};

