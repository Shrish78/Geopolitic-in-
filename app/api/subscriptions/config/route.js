import { NextResponse } from "next/server";
import {
  getSubscriptionPlans,
  updateSubscriptionPrices,
  getAdminAuthMode,
  claimOwnerAdminPassphrase,
  verifyAdminSecret
} from "../../../lib/subscriptions";
import { isRazorpayConfigured } from "../../../lib/payments";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    plans: getSubscriptionPlans(),
    razorpayConfigured: isRazorpayConfigured(),
    adminAuthMode: getAdminAuthMode()
  });
}

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  if (body?.action !== "claim") {
    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  }

  const mode = getAdminAuthMode();
  if (mode !== "unclaimed") {
    return NextResponse.json(
      { error: "Admin passphrase is already configured." },
      { status: 409 }
    );
  }

  try {
    claimOwnerAdminPassphrase(body?.passphrase);
    return NextResponse.json({
      success: true,
      adminAuthMode: getAdminAuthMode()
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Unable to configure admin passphrase." },
      { status: 400 }
    );
  }
}

export async function PUT(req) {
  const adminSecret = req.headers.get("x-admin-secret") || "";
  if (!verifyAdminSecret(adminSecret)) {
    return NextResponse.json(
      { error: "Unauthorized: valid admin passphrase required to update subscription pricing." },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => ({}));
  if (!body?.prices || typeof body.prices !== "object") {
    return NextResponse.json(
      { error: "Missing prices object for PRO and/or ELITE tiers." },
      { status: 400 }
    );
  }

  try {
    const updatedPlans = updateSubscriptionPrices(body.prices);
    return NextResponse.json({
      success: true,
      plans: updatedPlans
    });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "Invalid pricing values provided." },
      { status: 400 }
    );
  }
}
