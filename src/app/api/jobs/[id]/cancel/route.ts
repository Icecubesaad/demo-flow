import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import { releaseUsageCredit } from "@/lib/usage";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  let userId: string | null = request.headers.get("x-user-id");

  if (!userId) {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) userId = user.id;
  }

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: job } = await admin
    .from("jobs")
    .select("id, status, reserved_credit_id")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  if (job.status !== "pending") {
    return NextResponse.json(
      { error: "Only queued jobs can be canceled right now." },
      { status: 409 },
    );
  }

  await admin
    .from("jobs")
    .update({
      status: "canceled",
      error_message: "Canceled by user before execution.",
      error_code: "USER_CANCELED",
      failure_category: "user_action_required",
      canceled_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("status", "pending");

  await releaseUsageCredit(userId, job.reserved_credit_id);

  return NextResponse.json({ ok: true });
}
