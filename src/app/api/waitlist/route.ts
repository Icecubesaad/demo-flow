import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email } = body;

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("waitlist")
      .insert({ email: email.toLowerCase().trim() })
      .single();

    if (error && error.code === "23505") {
      return NextResponse.json({ message: "Already on the waitlist" }, { status: 200 });
    }

    if (error) {
      console.error("Waitlist insert error:", error);
      return NextResponse.json({ error: "Failed to join waitlist" }, { status: 500 });
    }

    return NextResponse.json({ message: "Joined waitlist" }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
