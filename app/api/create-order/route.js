import { NextResponse } from "next/server";
import { getRazorpayConfig } from "../../lib/payments";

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

    const authHeader = Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`
      },
      body: JSON.stringify({
        amount: 19900,
        currency: "INR",
        receipt: `geopolitic_${Date.now()}`,
        notes: email ? { email, plan: "PRO_EXCLUSIVE" } : { plan: "PRO_EXCLUSIVE" }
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
      key_id: config.keyId
    });
  } catch (err) {
    console.error("[Payments] Order creation error:", err?.message || err);
    return NextResponse.json({ error: "Unable to create payment order." }, { status: 500 });
  }
}
