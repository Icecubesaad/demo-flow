import { createAdminClient } from "@/lib/supabase-admin";

const QUOTAS = { free: 3, starter: 10, pro: 50 } as const;
const TESTING = process.env.TESTING_MODE === "true";

export async function checkAndIncrementUsage(userId: string) {
  if (TESTING) {
    return { allowed: true, tier: "pro", remaining: 9999 };
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("subscription_tier, subscription_expires_at, videos_used_this_period, videos_used_lifetime")
    .eq("id", userId)
    .single();

  if (!profile) return { allowed: false, reason: "Profile not found" };

  const expired = profile.subscription_expires_at && new Date(profile.subscription_expires_at) < new Date();
  const tier = expired ? "free" : profile.subscription_tier;
  const quota = QUOTAS[tier as keyof typeof QUOTAS] ?? QUOTAS.free;
  const used = tier === "free" ? profile.videos_used_lifetime : profile.videos_used_this_period;

  if (used >= quota) {
    return {
      allowed: false,
      reason: tier === "free"
        ? "Free trial used up. Upgrade to continue."
        : "Monthly quota reached. Resets on next billing cycle.",
      tier,
      remaining: 0,
    };
  }

  // Increment
  const update = tier === "free"
    ? { videos_used_lifetime: used + 1 }
    : { videos_used_this_period: used + 1 };
  await admin.from("profiles").update(update).eq("id", userId);

  return { allowed: true, tier, remaining: quota - used - 1 };
}

export async function refundUsage(userId: string) {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("subscription_tier, videos_used_this_period, videos_used_lifetime")
    .eq("id", userId)
    .single();

  if (!profile) return;

  const tier = profile.subscription_tier;
  const update = tier === "free"
    ? { videos_used_lifetime: Math.max(0, profile.videos_used_lifetime - 1) }
    : { videos_used_this_period: Math.max(0, profile.videos_used_this_period - 1) };

  await admin.from("profiles").update(update).eq("id", userId);
}
