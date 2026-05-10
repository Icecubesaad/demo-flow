import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";

export async function GET(request: Request) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/pricing", request.url));
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("whop_user_id")
    .eq("id", user.id)
    .single();

  if (!profile?.whop_user_id) {
    return NextResponse.redirect(new URL("/pricing", request.url));
  }

  // Whop hosted customer portal
  return NextResponse.redirect(`https://whop.com/orders/${profile.whop_user_id}`);
}
