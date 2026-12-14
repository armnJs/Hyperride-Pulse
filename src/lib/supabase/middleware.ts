import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { canPerform } from "@/lib/rbac/permissions";
import { findRouteRequirement } from "@/lib/rbac/registry";
import type { UserAccess } from "@/lib/supabase/types";

const PUBLIC_PATHS = ["/login", "/forgot-password", "/auth/signout", "/403"];

function extractUserAccess(appMetadata: Record<string, unknown> | undefined): UserAccess | null {
  const raw = appMetadata?.hyperride_access;
  if (
    raw &&
    typeof raw === "object" &&
    "status" in raw &&
    "is_super_admin" in raw &&
    Array.isArray((raw as UserAccess).permissions) &&
    Array.isArray((raw as UserAccess).roles)
  ) {
    return raw as UserAccess;
  }
  return null;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Allow local build/dev without crashing if .env.local is not yet configured
  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  if (!user && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (pathname === "/login" || pathname === "/forgot-password")) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    return NextResponse.redirect(homeUrl);
  }

  if (user && !pathname.startsWith("/403") && !pathname.startsWith("/auth/signout")) {
    const access = extractUserAccess(user.app_metadata);
    if (access) {
      if (access.status === "suspended") {
        const forbiddenUrl = request.nextUrl.clone();
        forbiddenUrl.pathname = "/403";
        return NextResponse.redirect(forbiddenUrl);
      }

      const requirement = findRouteRequirement(pathname);
      if (
        requirement &&
        !canPerform(access, requirement.module, requirement.page, requirement.action)
      ) {
        const forbiddenUrl = request.nextUrl.clone();
        forbiddenUrl.pathname = "/403";
        return NextResponse.redirect(forbiddenUrl);
      }
    }
  }

  return supabaseResponse;
}
