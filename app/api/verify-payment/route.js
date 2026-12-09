import { NextResponse } from "next/server";
import { getSupabaseClient } from "../../lib/supabase";
import { isRazorpayConfigured, verifyRazorpaySignature } from "../../lib/payments";

export async function POST(req) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { success: false, error: "Payment gateway is not configured." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
  const orderId = typeof body?.order_id === "string" ? body.order_id.trim() : "";
  const paymentId = typeof body?.payment_id === "string" ? body.payment_id.trim() : "";
  const signature = typeof body?.signature === "string" ? body.signature.trim() : "";

  if (!email) {
    return NextResponse.json({ success: false, error: "Email required" }, { status: 400 });
  }

  if (!orderId || !paymentId || !signature) {
    return NextResponse.json(
      { success: false, error: "Missing Razorpay payment verification parameters." },
      { status: 400 }
    );
  }

  if (!verifyRazorpaySignature({ orderId, paymentId, signature })) {
    return NextResponse.json(
      { success: false, error: "Invalid Razorpay payment signature." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseClient({ serviceRole: true });

  const { error } = await supabase.from("subscriptions").upsert({
    user_email: email,
    plan: "PRO_EXCLUSIVE",
    payment_id: paymentId,
    active: true
  });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, status: "unlocked" });
}
