import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getUsageSummary, PLAN_QUOTAS } from "@/lib/usage";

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

  if (TESTING) {
    return NextResponse.json({
      tier: "studio",
      quota: 9999,
      used: 0,
      reserved: 0,
      remaining: 9999,
      billingProvider: "stripe",
    });
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (!existing) {
    await admin.from("profiles").insert({
      id: userId,
      email: "",
      subscription_tier: "hobby",
      videos_used_this_period: 0,
      videos_used_lifetime: 0,
    });
  }

  const summary = await getUsageSummary(userId);
  if (!summary) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({
    ...summary,
    plans: PLAN_QUOTAS,
    billingProvider: "stripe",
  });
}
