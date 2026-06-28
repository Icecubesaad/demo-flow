import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { STRIPE_PRICE_BY_TIER, getStripe, requireStripeConfigured } from "@/lib/stripe";
import { BillingTier } from "@/lib/usage";

export async function GET(request: Request) {
  try {
    requireStripeConfigured();
    const stripe = getStripe();
    const { searchParams, origin } = new URL(request.url);
    const tier = searchParams.get("plan") as BillingTier | null;

    if (tier !== "pro" && tier !== "studio") {
      return NextResponse.redirect(new URL("/pricing", request.url));
    }

    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.redirect(new URL(`/login?next=/api/checkout?plan=${tier}`, request.url));
    }

    const price = STRIPE_PRICE_BY_TIER[tier];
    if (!price) {
      return NextResponse.json({ error: `Stripe price id is not configured for ${tier}` }, { status: 500 });
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("stripe_customer_id, email")
      .eq("id", user.id)
      .single();

    let customerId = profile?.stripe_customer_id as string | undefined;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? profile?.email ?? undefined,
        metadata: { user_id: user.id },
      });
      customerId = customer.id;
      await admin.from("profiles").update({ stripe_customer_id: customerId }).eq("id", user.id);
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price, quantity: 1 }],
      success_url: `${origin}/dashboard?checkout=success`,
      cancel_url: `${origin}/pricing?checkout=cancelled`,
      metadata: { user_id: user.id, tier },
      subscription_data: {
        metadata: { user_id: user.id, tier },
      },
    });

    return NextResponse.redirect(session.url ?? `${origin}/pricing`, 303);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to start checkout" },
      { status: 500 },
    );
  }
}
