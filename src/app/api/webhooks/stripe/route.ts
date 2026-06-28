import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getStripe, tierForStripePrice } from "@/lib/stripe";

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature || !process.env.STRIPE_WEBHOOK_SECRET) {
    return new NextResponse("Missing Stripe signature configuration", { status: 400 });
  }

  let event;
  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return new NextResponse(err instanceof Error ? err.message : "Invalid signature", { status: 400 });
  }

  const admin = createAdminClient();

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const subscription = event.data.object;
    const userId = subscription.metadata?.user_id;
    const priceId = subscription.items.data[0]?.price.id;
    const periodStart = "current_period_start" in subscription
      ? Number(subscription.current_period_start)
      : null;
    const periodEnd = "current_period_end" in subscription
      ? Number(subscription.current_period_end)
      : null;
    const active = ["active", "trialing"].includes(subscription.status);
    const tier = active ? tierForStripePrice(priceId) : "hobby";

    if (userId) {
      await admin
        .from("profiles")
        .update({
          subscription_tier: tier,
          subscription_status: subscription.status,
          stripe_customer_id: String(subscription.customer),
          stripe_subscription_id: subscription.id,
          current_period_start: periodStart
            ? new Date(periodStart * 1000).toISOString()
            : null,
          current_period_end: periodEnd
            ? new Date(periodEnd * 1000).toISOString()
            : null,
          subscription_expires_at: periodEnd
            ? new Date(periodEnd * 1000).toISOString()
            : null,
          videos_used_this_period: 0,
          period_started_at: new Date().toISOString(),
        })
        .eq("id", userId);
    }
  }

  return NextResponse.json({ ok: true });
}
