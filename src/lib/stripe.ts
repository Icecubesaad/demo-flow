import Stripe from "stripe";
import { BillingTier } from "@/lib/usage";

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }

  stripeClient ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripeClient;
}

export const STRIPE_PRICE_BY_TIER: Partial<Record<BillingTier, string>> = {
  pro: process.env.STRIPE_PRICE_ID_PRO,
  studio: process.env.STRIPE_PRICE_ID_STUDIO,
};

export function tierForStripePrice(priceId?: string | null): BillingTier {
  if (priceId && priceId === process.env.STRIPE_PRICE_ID_STUDIO) return "studio";
  if (priceId && priceId === process.env.STRIPE_PRICE_ID_PRO) return "pro";
  return "hobby";
}

export function requireStripeConfigured() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
}
