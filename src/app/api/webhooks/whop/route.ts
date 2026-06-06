import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase-admin";
import { sendSubscriptionEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("whop-signature") ?? "";
  const expected = crypto
    .createHmac("sha256", process.env.WHOP_WEBHOOK_SECRET!)
    .update(body)
    .digest("hex");

  if (sig !== expected) {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  const event = JSON.parse(body);
  const admin = createAdminClient();

  switch (event.type) {
    case "membership.created":
    case "membership.renewed": {
      const userId = event.data.metadata?.user_id;
      const productId = event.data.product_id;
      const tier = productId === process.env.WHOP_PRODUCT_ID_PRO ? "pro" : "starter";
      const expiresAt = event.data.expires_at ? new Date(event.data.expires_at) : null;
      await admin
        .from("profiles")
        .update({
          subscription_tier: tier,
          subscription_expires_at: expiresAt?.toISOString() ?? null,
          whop_user_id: event.data.user_id,
          videos_used_this_period: 0,
          period_started_at: new Date().toISOString(),
        })
        .eq("id", userId);

      // Send welcome email
      const { data: profile } = await admin
        .from("profiles")
        .select("email")
        .eq("id", userId)
        .single();
      if (profile?.email) {
        await sendSubscriptionEmail(profile.email, tier);
      }
      break;
    }
    case "membership.cancelled":
    case "membership.expired": {
      const userId = event.data.metadata?.user_id;
      await admin
        .from("profiles")
        .update({
          subscription_tier: "free",
          subscription_expires_at: null,
        })
        .eq("id", userId);
      break;
    }
  }

  return NextResponse.json({ ok: true });
}
