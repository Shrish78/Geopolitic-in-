import { NextResponse } from "next/server";
import { getRazorpayConfig } from "../../lib/payments";
import { resolveTierPricing } from "../../lib/subscriptions";

export const dynamic = "force-dynamic";

export async function POST(req) {
  const config = getRazorpayConfig();
  if (!config.configured) {
    return NextResponse.json(
      {
        error: "Payment gateway is not configured by the site owner yet."
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const planId = typeof body?.planId === "string" ? body.planId.trim().toUpperCase() : "PRO";
    const billingCycle =
      typeof body?.billingCycle === "string" ? body.billingCycle.trim().toLowerCase() : "monthly";

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please sign in with a valid email before starting checkout." },
        { status: 400 }
      );
    }

    const pricing = resolveTierPricing(planId, billingCycle);
    if (!pricing) {
      return NextResponse.json(
        { error: "Invalid subscription tier selected. Choose PRO or ELITE." },
        { status: 400 }
      );
    }

    const authHeader = Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`
      },
      body: JSON.stringify({
        amount: pricing.amountPaise,
        currency: pricing.currency,
        receipt: `geopolitic_${pricing.planId.toLowerCase()}_${Date.now()}`,
        notes: {
          email,
          plan: pricing.planCode,
          tier: pricing.planId,
          billing_cycle: pricing.billingCycle
        }
      })
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Unable to initialize payment order with Razorpay." },
        { status: 502 }
      );
    }

    const order = await response.json();
    return NextResponse.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: config.keyId,
      plan_id: pricing.planId,
      plan_code: pricing.planCode,
      billing_cycle: pricing.billingCycle
    });
  } catch (err) {
    console.error("[Payments] Order creation error:", err?.message || err);
    return NextResponse.json({ error: "Unable to create payment order." }, { status: 500 });
  }
}
