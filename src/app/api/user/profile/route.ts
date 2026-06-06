import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";

const QUOTAS = { free: 3, starter: 10, pro: 50 } as const;
const TESTING = process.env.TESTING_MODE === "true";

export async function GET(request: Request) {
  let userId: string | null = request.headers.get("x-user-id");

  if (!userId) {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) userId = user.id;
  }

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Testing mode: return fake pro profile
  if (TESTING) {
    return NextResponse.json({
      tier: "pro",
      quota: 9999,
      used: 0,
      remaining: 9999,
      whopUserId: null,
    });
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("subscription_tier, subscription_expires_at, videos_used_this_period, videos_used_lifetime, whop_user_id")
    .eq("id", userId)
    .single();

  if (!profile) {
    // Auto-create a default free-tier profile
    const { data: newProfile } = await admin
      .from("profiles")
      .insert({
        id: userId,
        subscription_tier: "free",
        videos_used_this_period: 0,
        videos_used_lifetime: 0,
      })
      .select("subscription_tier, subscription_expires_at, videos_used_this_period, videos_used_lifetime, whop_user_id")
      .single();

    if (!newProfile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    return NextResponse.json({
      tier: "free",
      quota: QUOTAS.free,
      used: 0,
      remaining: QUOTAS.free,
      whopUserId: null,
    });
  }

  const expired = profile.subscription_expires_at && new Date(profile.subscription_expires_at) < new Date();
  const tier = expired ? "free" : (profile.subscription_tier as keyof typeof QUOTAS);
  const quota = QUOTAS[tier] ?? QUOTAS.free;
  const used = tier === "free" ? profile.videos_used_lifetime : profile.videos_used_this_period;

  return NextResponse.json({
    tier,
    quota,
    used,
    remaining: Math.max(0, quota - used),
    whopUserId: profile.whop_user_id,
  });
}
