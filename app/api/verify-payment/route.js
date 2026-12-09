import { NextResponse } from "next/server";
import { getSupabaseClient } from "../../lib/supabase";
import { getRazorpayConfig, verifyRazorpaySignature } from "../../lib/payments";
import { resolveTierPricing, parseSubscriptionTier } from "../../lib/subscriptions";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const config = getRazorpayConfig();
  if (!config.configured) {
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
  const requestedPlanId =
    typeof body?.planId === "string" ? body.planId.trim().toUpperCase() : "PRO";
  const requestedCycle =
    typeof body?.billingCycle === "string" ? body.billingCycle.trim().toLowerCase() : "monthly";

  if (!email || !email.includes("@")) {
    return NextResponse.json({ success: false, error: "Valid email required" }, { status: 400 });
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

  const expectedPricing = resolveTierPricing(requestedPlanId, requestedCycle);
  if (!expectedPricing) {
    return NextResponse.json(
      { success: false, error: "Invalid subscription tier specified." },
      { status: 400 }
    );
  }

  // Server-side verification against Razorpay Orders API to prevent tier/amount tampering
  let verifiedPlanCode = expectedPricing.planCode;
  try {
    const authHeader = Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64");
    const orderRes = await fetch(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`,
      {
        headers: { Authorization: `Basic ${authHeader}` },
        cache: "no-store"
      }
    );

    if (!orderRes.ok) {
      return NextResponse.json(
        { success: false, error: "Unable to verify Razorpay order record." },
        { status: 502 }
      );
    }

    const orderData = await orderRes.json();
    const orderNotePlan = String(orderData?.notes?.plan || "").trim().toUpperCase();
    const orderAmount = Number(orderData?.amount || 0);

    if (orderAmount < expectedPricing.amountPaise) {
      return NextResponse.json(
        { success: false, error: "Verified payment amount does not match selected plan." },
        { status: 400 }
      );
    }

    if (orderNotePlan) {
      verifiedPlanCode = orderNotePlan;
    }
  } catch (err) {
    console.error("[Payments] Razorpay order verification error:", err?.message || err);
    return NextResponse.json(
      { success: false, error: "Failed to verify Razorpay order integrity." },
      { status: 502 }
    );
  }

  const supabase = getSupabaseClient({ serviceRole: true });
  const { error } = await supabase.from("subscriptions").upsert({
    user_email: email,
    plan: verifiedPlanCode,
    payment_id: paymentId,
    active: true
  });

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  const parsed = parseSubscriptionTier(verifiedPlanCode);
  return NextResponse.json({
    success: true,
    status: "unlocked",
    tier: parsed.tier,
    cycle: parsed.cycle,
    plan: verifiedPlanCode
  });
}
