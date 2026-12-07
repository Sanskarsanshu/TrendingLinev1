import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_ADMIN_PATHS = new Set(["/admin", "/admin/login"]);
const PUBLIC_AUDITOR_PATHS = new Set([
  "/auditor",
  "/auditor/login",
  "/auditor/accept-invite",
]);

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const normalized = normalizePathname(pathname);

  if (
    PUBLIC_ADMIN_PATHS.has(normalized) ||
    PUBLIC_AUDITOR_PATHS.has(normalized)
  ) {
    return NextResponse.next();
  }

  const csrfToken = request.cookies.get("tl_csrf")?.value?.trim();
  if (!csrfToken) {
    const loginPath = normalized.startsWith("/admin")
      ? "/admin/login"
      : "/auditor/login";
    const loginUrl = new URL(loginPath, request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/auditor/:path*"],
};
