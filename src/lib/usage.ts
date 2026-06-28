import { createAdminClient } from "@/lib/supabase-admin";

export type BillingTier = "hobby" | "pro" | "studio";

export const PLAN_QUOTAS: Record<BillingTier, number> = {
  hobby: 3,
  pro: 10,
  studio: 50,
};

const LEGACY_TIER_MAP: Record<string, BillingTier> = {
  free: "hobby",
  hobby: "hobby",
  starter: "pro",
  pro: "pro",
  studio: "studio",
};

const TESTING = process.env.TESTING_MODE === "true";

interface UsageProfile {
  subscription_tier: string;
  subscription_expires_at?: string | null;
  videos_used_this_period: number;
  videos_used_lifetime: number;
}

function normalizeTier(profile: UsageProfile): BillingTier {
  const expired =
    profile.subscription_expires_at &&
    new Date(profile.subscription_expires_at) < new Date();
  if (expired) return "hobby";
  return LEGACY_TIER_MAP[profile.subscription_tier] ?? "hobby";
}

function usedForTier(profile: UsageProfile, tier: BillingTier): number {
  return tier === "hobby"
    ? profile.videos_used_lifetime
    : profile.videos_used_this_period;
}

export async function reserveUsageCredit(userId: string) {
  if (TESTING) {
    return {
      allowed: true,
      tier: "studio" as BillingTier,
      remaining: 9999,
      reservedCreditId: `test-${Date.now()}`,
    };
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("subscription_tier, subscription_expires_at, videos_used_this_period, videos_used_lifetime")
    .eq("id", userId)
    .single();

  if (!profile) return { allowed: false, reason: "Profile not found" };

  const tier = normalizeTier(profile);
  const quota = PLAN_QUOTAS[tier];
  const used = usedForTier(profile, tier);

  const { count: reservedCount } = await admin
    .from("usage_credit_reservations")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "reserved");

  const reserved = reservedCount ?? 0;
  if (used + reserved >= quota) {
    return {
      allowed: false,
      reason:
        tier === "hobby"
          ? "Hobby trial used up. Upgrade to continue."
          : "Monthly quota reached. Resets on next billing cycle.",
      tier,
      remaining: 0,
    };
  }

  const { data: reservation, error } = await admin
    .from("usage_credit_reservations")
    .insert({
      user_id: userId,
      tier,
      status: "reserved",
    })
    .select("id")
    .single();

  if (error || !reservation) {
    return {
      allowed: false,
      reason: error?.message ?? "Could not reserve usage credit",
      tier,
      remaining: Math.max(0, quota - used - reserved),
    };
  }

  return {
    allowed: true,
    tier,
    remaining: Math.max(0, quota - used - reserved - 1),
    reservedCreditId: reservation.id as string,
  };
}

export async function consumeUsageCredit(
  userId: string,
  reservationId?: string | null,
) {
  if (TESTING || !reservationId) return;

  const admin = createAdminClient();
  const { data: reservation } = await admin
    .from("usage_credit_reservations")
    .select("id, tier, status")
    .eq("id", reservationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!reservation || reservation.status !== "reserved") return;

  const tier = (reservation.tier as BillingTier) ?? "hobby";
  const incrementColumn =
    tier === "hobby" ? "videos_used_lifetime" : "videos_used_this_period";

  const { data: profile } = await admin
    .from("profiles")
    .select(`${incrementColumn}`)
    .eq("id", userId)
    .single() as { data: Record<string, number> | null };

  const current = Number(profile?.[incrementColumn] ?? 0);
  await admin
    .from("profiles")
    .update({ [incrementColumn]: current + 1 })
    .eq("id", userId);

  await admin
    .from("usage_credit_reservations")
    .update({ status: "consumed", consumed_at: new Date().toISOString() })
    .eq("id", reservationId)
    .eq("user_id", userId);
}

export async function releaseUsageCredit(
  userId: string,
  reservationId?: string | null,
) {
  if (TESTING) return;

  const admin = createAdminClient();
  let id = reservationId;

  if (!id) {
    const { data } = await admin
      .from("usage_credit_reservations")
      .select("id")
      .eq("user_id", userId)
      .eq("status", "reserved")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    id = data?.id ?? null;
  }

  if (!id) return;

  await admin
    .from("usage_credit_reservations")
    .update({ status: "released", released_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("status", "reserved");
}

export async function getUsageSummary(userId: string) {
  if (TESTING) {
    return { tier: "studio" as BillingTier, quota: 9999, used: 0, reserved: 0, remaining: 9999 };
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("subscription_tier, subscription_expires_at, videos_used_this_period, videos_used_lifetime")
    .eq("id", userId)
    .single();

  if (!profile) return null;

  const tier = normalizeTier(profile);
  const quota = PLAN_QUOTAS[tier];
  const used = usedForTier(profile, tier);
  const { count } = await admin
    .from("usage_credit_reservations")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "reserved");

  const reserved = count ?? 0;
  return {
    tier,
    quota,
    used,
    reserved,
    remaining: Math.max(0, quota - used - reserved),
  };
}

export const checkAndIncrementUsage = reserveUsageCredit;
export const refundUsage = releaseUsageCredit;
