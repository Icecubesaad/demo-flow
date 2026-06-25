import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "@/lib/supabase-admin";

export const config = {
  matcher: ["/api/:path*", "/dashboard/:path*"],
};

const TESTING = process.env.TESTING_MODE === "true";
const TEST_USER_ID = "00000000-0000-0000-0000-000000000001";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip health, webhooks, and waitlist
  if (pathname === "/api/health" || pathname.startsWith("/api/webhooks/") || pathname === "/api/waitlist") {
    return NextResponse.next();
  }

  // Testing mode: bypass auth entirely
  if (TESTING) {
    const response = NextResponse.next({
      request: {
        headers: request.headers,
      },
    });
    response.headers.set("x-user-id", TEST_USER_ID);
    return response;
  }

  // CORS check for API routes
  if (pathname.startsWith("/api/")) {
    const origin = request.headers.get("origin");
    if (origin) {
      const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",") ?? [];
      const trimmed = allowedOrigins.map((o) => o.trim());
      // Allow same-origin requests and dev origins when ALLOWED_ORIGINS is unset
      const isSameOrigin = origin === request.nextUrl.origin;
      const isDevAllowed = trimmed.length === 0 && (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:"));
      if (!trimmed.includes(origin) && !isSameOrigin && !isDevAllowed) {
        return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
      }
    }
  }

  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // Set up Supabase session client for middleware cookie context
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Dual auth: API key or Supabase session
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const apiKey = authHeader.slice(7);
    // Check if it's a user API key from profiles table
    const admin = createAdminClient();
    const { data } = await admin
      .from("profiles")
      .select("id")
      .eq("api_key", apiKey)
      .single();
    if (data) {
      response.headers.set("x-user-id", data.id);
      return response;
    }
    // If not a valid API key, fall through to session check
  }

  // Cookie session check
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (pathname.startsWith("/api/") && !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (pathname.startsWith("/dashboard") && !user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return response;
}
