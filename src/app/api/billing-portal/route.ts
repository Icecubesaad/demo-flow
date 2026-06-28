import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { getStripe, requireStripeConfigured } from "@/lib/stripe";

export async function GET(request: Request) {
  try {
    requireStripeConfigured();
    const stripe = getStripe();
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.redirect(new URL("/pricing", request.url));
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("stripe_customer_id")
      .eq("id", user.id)
      .single();

    if (!profile?.stripe_customer_id) {
      return NextResponse.redirect(new URL("/pricing", request.url));
    }

    const portal = await stripe.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: new URL("/dashboard", request.url).toString(),
    });

    return NextResponse.redirect(portal.url, 303);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to open billing portal" },
      { status: 500 },
    );
  }
}
