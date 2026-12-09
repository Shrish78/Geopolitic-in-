import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export async function POST(req) {
  const { email, payment_id } = await req.json();
  if (!email) return NextResponse.json({ error: "Email required" }, { status: 400 });

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  );

  const { error } = await supabase.from("subscriptions").upsert({
    user_email: email.toLowerCase().trim(),
    plan: "PRO_EXCLUSIVE",
    payment_id: payment_id || "RAZORPAY_VERIFIED",
    active: true
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ status: "unlocked" });
}
