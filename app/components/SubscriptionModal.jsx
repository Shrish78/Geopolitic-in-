"use client";

import { useState, useEffect, useCallback } from "react";
import {
  X,
  Check,
  Shield,
  Crown,
  Sparkles,
  Lock,
  Settings2,
  AlertCircle,
  CheckCircle2
} from "lucide-react";

function formatInr(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num <= 0) return "₹0";
  return `₹${num.toLocaleString("en-IN")}`;
}

export default function SubscriptionModal({
  isOpen = true,
  isFullPage = false,
  onClose,
  userEmail = null,
  currentTier = "FREE",
  onRequireLogin,
  onSubscriptionActivated
}) {
  const [plans, setPlans] = useState([]);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [adminAuthMode, setAdminAuthMode] = useState("env");
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [checkoutPlanId, setCheckoutPlanId] = useState(null);
  const [statusNotice, setStatusNotice] = useState(null);

  // Admin pricing configuration drawer state
  const [showAdminEditor, setShowAdminEditor] = useState(false);
  const [adminPassphrase, setAdminPassphrase] = useState("");
  const [proMonthlyInput, setProMonthlyInput] = useState("199");
  const [proAnnualInput, setProAnnualInput] = useState("1990");
  const [eliteMonthlyInput, setEliteMonthlyInput] = useState("499");
  const [eliteAnnualInput, setEliteAnnualInput] = useState("4990");
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminMessage, setAdminMessage] = useState(null);

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true);
    try {
      const res = await fetch("/api/subscriptions/config", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.plans)) {
        setPlans(data.plans);
        setRazorpayConfigured(Boolean(data.razorpayConfigured));
        setAdminAuthMode(data.adminAuthMode || "env");

        const pro = data.plans.find((p) => p.id === "PRO");
        const elite = data.plans.find((p) => p.id === "ELITE");
        if (pro) {
          setProMonthlyInput(String(pro.monthlyInr));
          setProAnnualInput(String(pro.annualInr));
        }
        if (elite) {
          setEliteMonthlyInput(String(elite.monthlyInr));
          setEliteAnnualInput(String(elite.annualInr));
        }
      }
    } catch {
      // keep silent fallback
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen || isFullPage) {
      loadConfig();
    }
  }, [isOpen, isFullPage, loadConfig]);

  useEffect(() => {
    if (!isOpen || isFullPage) return;
    const onKey = (e) => {
      if (e.key === "Escape" && onClose) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, isFullPage, onClose]);

  const startRazorpayCheckout = async (plan) => {
    if (plan.id === "FREE") {
      if (onClose) onClose();
      return;
    }

    setStatusNotice(null);

    if (!razorpayConfigured) {
      setStatusNotice({
        type: "info",
        text: "Razorpay checkout is merchant-independent and currently disabled until the site owner configures RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET. All free intelligence features remain fully open."
      });
      return;
    }

    if (!userEmail) {
      if (onRequireLogin) {
        onRequireLogin();
      } else {
        setStatusNotice({
          type: "info",
          text: "Please sign in with your email first so your verified subscription can be linked to your account."
        });
      }
      return;
    }

    setCheckoutPlanId(plan.id);
    try {
      if (typeof window !== "undefined" && !window.Razorpay) {
        await new Promise((resolve, reject) => {
          const existing = document.querySelector(
            'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
          );
          if (existing) {
            existing.addEventListener("load", () => resolve(), { once: true });
            existing.addEventListener("error", () => reject(new Error("SDK failed")), {
              once: true
            });
            return;
          }
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Unable to load Razorpay Checkout SDK."));
          document.body.appendChild(script);
        });
      }

      if (typeof window === "undefined" || !window.Razorpay) {
        setStatusNotice({
          type: "error",
          text: "Razorpay Checkout SDK could not be loaded. Please try again."
        });
        setCheckoutPlanId(null);
        return;
      }

      const orderRes = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: userEmail,
          planId: plan.id,
          billingCycle
        })
      });
      const orderData = await orderRes.json();

      if (!orderRes.ok || !orderData.order_id || !orderData.key_id) {
        setStatusNotice({
          type: "error",
          text: orderData?.error || "Unable to initialize Razorpay order right now."
        });
        setCheckoutPlanId(null);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.key_id,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "GEOPOLITIC.IN",
        description: `${plan.name} Intelligence Plan (${billingCycle === "annual" ? "Annual" : "Monthly"})`,
        order_id: orderData.order_id,
        prefill: { email: userEmail },
        theme: { color: "#0B1524" },
        modal: {
          ondismiss: () => {
            setCheckoutPlanId(null);
          }
        },
        handler: async (response) => {
          try {
            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email: userEmail,
                order_id: response.razorpay_order_id,
                payment_id: response.razorpay_payment_id,
                signature: response.razorpay_signature,
                planId: plan.id,
                billingCycle
              })
            });
            const verifyData = await verifyRes.json();

            if (!verifyRes.ok || !verifyData.success) {
              setStatusNotice({
                type: "error",
                text:
                  verifyData?.error ||
                  "Payment signature could not be verified. Subscription was not activated."
              });
              setCheckoutPlanId(null);
              return;
            }

            setStatusNotice({
              type: "success",
              text: `${plan.name} Intelligence access verified and activated for ${userEmail}.`
            });
            if (onSubscriptionActivated) {
              onSubscriptionActivated(verifyData.tier || plan.id, verifyData.plan);
            }
          } catch {
            setStatusNotice({
              type: "error",
              text: "Network error while verifying payment signature. Please contact support."
            });
          } finally {
            setCheckoutPlanId(null);
          }
        }
      });

      rzp.on("payment.failed", (resp) => {
        setStatusNotice({
          type: "error",
          text:
            resp?.error?.description ||
            "Payment failed or was cancelled. No subscription has been charged."
        });
        setCheckoutPlanId(null);
      });

      rzp.open();
    } catch {
      setStatusNotice({
        type: "error",
        text: "Unable to connect to checkout service right now."
      });
      setCheckoutPlanId(null);
    }
  };

  const handleClaimAdmin = async (e) => {
    e.preventDefault();
    setAdminMessage(null);
    setAdminSaving(true);
    try {
      const res = await fetch("/api/subscriptions/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "claim", passphrase: adminPassphrase })
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMessage({ type: "error", text: data?.error || "Unable to set owner passphrase." });
      } else {
        setAdminAuthMode(data.adminAuthMode || "claimed");
        setAdminMessage({
          type: "success",
          text: "Owner passphrase configured securely. You can now update plan pricing below."
        });
      }
    } catch {
      setAdminMessage({ type: "error", text: "Network error while setting owner passphrase." });
    } finally {
      setAdminSaving(false);
    }
  };

  const handleSaveAdminPrices = async (e) => {
    e.preventDefault();
    setAdminMessage(null);
    setAdminSaving(true);
    try {
      const res = await fetch("/api/subscriptions/config", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": adminPassphrase
        },
        body: JSON.stringify({
          prices: {
            PRO: {
              monthlyInr: parseInt(proMonthlyInput, 10),
              annualInr: parseInt(proAnnualInput, 10)
            },
            ELITE: {
              monthlyInr: parseInt(eliteMonthlyInput, 10),
              annualInr: parseInt(eliteAnnualInput, 10)
            }
          }
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMessage({
          type: "error",
          text: data?.error || "Authentication failed or invalid prices."
        });
      } else {
        if (Array.isArray(data.plans)) setPlans(data.plans);
        setAdminMessage({
          type: "success",
          text: "Subscription prices updated immediately across checkout and pricing cards."
        });
      }
    } catch {
      setAdminMessage({ type: "error", text: "Network error while saving prices." });
    } finally {
      setAdminSaving(false);
    }
  };

  if (!isOpen && !isFullPage) return null;

  const content = (
    <div
      className={`w-full ${
        isFullPage
          ? "max-w-6xl mx-auto bg-[#FFFFFF] dark:bg-[#132238] text-[#0B1524] dark:text-[#F1F0EB]"
          : "max-w-5xl max-h-[92vh] overflow-y-auto rounded-lg bg-[#FFFFFF] dark:bg-[#132238] text-[#0B1524] dark:text-[#F1F0EB] border border-[#D5DDE6] dark:border-[#293B50] shadow-editorial"
      }`}
    >
      {/* Top Header Band */}
      <div className="px-6 py-6 border-b border-[#D5DDE6] dark:border-[#293B50] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#EBF0F5]/70 dark:bg-[#0B1524]/70">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#9E762A] dark:text-[#E6BD72] font-semibold">
            GEOPOLITIC.IN INTELLIGENCE ACCESS
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B1524] dark:text-[#F1F0EB] mt-1">
            Choose Your Intelligence Clearance
          </h2>
          <p className="text-xs sm:text-sm text-[#475A72] dark:text-[#B2BDCA] mt-1">
            BEYOND THE HEADLINES. INTO THE INTELLIGENCE. — Transparent plans with verified Razorpay
            billing.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center">
          {/* Monthly / Annual Billing Toggle */}
          <div className="inline-flex items-center p-1 rounded-md bg-[#D5DDE6]/70 dark:bg-[#0B1524] border border-[#D5DDE6] dark:border-[#293B50]">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-3 py-1.5 rounded font-mono text-[11px] font-semibold transition-colors ${
                billingCycle === "monthly"
                  ? "bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] shadow-sm"
                  : "text-[#475A72] dark:text-[#B2BDCA] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              className={`px-3 py-1.5 rounded font-mono text-[11px] font-semibold transition-colors flex items-center gap-1.5 ${
                billingCycle === "annual"
                  ? "bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] shadow-sm"
                  : "text-[#475A72] dark:text-[#B2BDCA] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
              }`}
            >
              <span>Annual</span>
              <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/15">
                Save
              </span>
            </button>
          </div>

          {!isFullPage && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close subscription dialog"
              className="w-9 h-9 rounded-md flex items-center justify-center bg-[#EBF0F5] dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#F1F0EB] hover:border-[#9E762A] dark:hover:border-[#E6BD72] transition-colors"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Notices */}
      <div className="px-6 pt-5 space-y-3">
        {!razorpayConfigured && !loadingConfig && (
          <div className="p-3.5 rounded-md bg-[#9E762A]/10 dark:bg-[#E6BD72]/10 border border-[#9E762A]/30 dark:border-[#E6BD72]/35 flex items-start gap-2.5 text-xs text-[#24364B] dark:text-[#F1F0EB]">
            <Lock size={15} className="shrink-0 mt-0.5 text-[#9E762A] dark:text-[#E6BD72]" />
            <p>
              <strong className="text-[#9E762A] dark:text-[#E6BD72]">
                Merchant-Independent Mode:
              </strong>{" "}
              Paid checkout buttons are gracefully paused until the site owner connects their own{" "}
              <code className="font-mono font-semibold">RAZORPAY_KEY_ID</code> and{" "}
              <code className="font-mono font-semibold">RAZORPAY_KEY_SECRET</code>. All Free
              intelligence features remain completely accessible.
            </p>
          </div>
        )}

        {statusNotice && (
          <div
            className={`p-3.5 rounded-md border flex items-start gap-2.5 text-xs ${
              statusNotice.type === "success"
                ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200"
                : statusNotice.type === "error"
                  ? "bg-rose-50 dark:bg-rose-950/35 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200"
                  : "bg-[#EBF0F5] dark:bg-[#192B40] border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#F1F0EB]"
            }`}
          >
            {statusNotice.type === "success" ? (
              <CheckCircle2
                size={15}
                className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400"
              />
            ) : (
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
            )}
            <p>{statusNotice.text}</p>
          </div>
        )}
      </div>

      {/* 3-Tier Cards Grid */}
      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
        {loadingConfig
          ? [0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-96 rounded-lg bg-[#EBF0F5] dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50] animate-pulse"
              />
            ))
          : plans.map((plan) => {
              const isHighlighted = plan.highlighted;
              const isCurrent = currentTier === plan.id;
              const isPaid = plan.id !== "FREE";
              const displayPrice =
                billingCycle === "annual" ? plan.annualInr : plan.monthlyInr;
              const effectiveMonthly =
                billingCycle === "annual" && plan.annualInr > 0
                  ? Math.round(plan.annualInr / 12)
                  : plan.monthlyInr;
              const TierIcon =
                plan.id === "ELITE" ? Crown : plan.id === "PRO" ? Sparkles : Shield;

              return (
                <div
                  key={plan.id}
                  className={`relative rounded-lg p-5 flex flex-col justify-between transition-all ${
                    isHighlighted
                      ? "bg-[#EBF0F5]/80 dark:bg-[#192B40] border-2 border-[#9E762A] dark:border-[#E6BD72] shadow-card"
                      : plan.id === "ELITE"
                        ? "bg-[#FFFFFF] dark:bg-[#0B1524] border border-[#3B6282]/50 dark:border-[#779AB8]/55"
                        : "bg-[#FFFFFF] dark:bg-[#0B1524]/70 border border-[#D5DDE6] dark:border-[#293B50]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.14em] uppercase ${
                          isHighlighted
                            ? "text-[#9E762A] dark:text-[#E6BD72]"
                            : plan.id === "ELITE"
                              ? "text-[#3B6282] dark:text-[#779AB8]"
                              : "text-[#475A72] dark:text-[#B2BDCA]"
                        }`}
                      >
                        <TierIcon size={13} />
                        {plan.badge}
                      </span>

                      {isCurrent && (
                        <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                          Active
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif text-2xl font-bold text-[#0B1524] dark:text-[#F1F0EB]">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] mt-1 leading-relaxed min-h-[36px]">
                      {plan.tagline}
                    </p>

                    <div className="mt-4 pb-4 border-b border-[#D5DDE6] dark:border-[#293B50]">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono text-3xl sm:text-4xl font-bold text-[#0B1524] dark:text-[#F1F0EB] tabular-nums">
                          {formatInr(displayPrice)}
                        </span>
                        <span className="font-mono text-xs text-[#475A72] dark:text-[#779AB8]">
                          {isPaid
                            ? billingCycle === "annual"
                              ? "/ year"
                              : "/ month"
                            : "forever"}
                        </span>
                      </div>

                      {isPaid && billingCycle === "annual" && (
                        <p className="font-mono text-[11px] text-[#9E762A] dark:text-[#E6BD72] mt-1 tabular-nums">
                          {formatInr(effectiveMonthly)}/mo billed annually
                          {plan.savingsPercent > 0 ? ` · Save ${plan.savingsPercent}%` : ""}
                        </p>
                      )}
                      {isPaid && billingCycle === "monthly" && (
                        <p className="font-mono text-[11px] text-[#475A72] dark:text-[#779AB8] mt-1 tabular-nums">
                          Or {formatInr(plan.annualInr)}/year
                        </p>
                      )}
                      {!isPaid && (
                        <p className="font-mono text-[11px] text-[#475A72] dark:text-[#779AB8] mt-1">
                          No credit card required
                        </p>
                      )}
                    </div>

                    <ul className="mt-4 space-y-2.5 text-xs text-[#24364B] dark:text-[#D5DEE8]">
                      {plan.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-2 leading-relaxed">
                          <Check
                            size={14}
                            className={`shrink-0 mt-0.5 ${
                              isHighlighted
                                ? "text-[#9E762A] dark:text-[#E6BD72]"
                                : plan.id === "ELITE"
                                  ? "text-[#3B6282] dark:text-[#779AB8]"
                                  : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#D5DDE6] dark:border-[#293B50]">
                    <button
                      type="button"
                      disabled={
                        isCurrent ||
                        checkoutPlanId === plan.id ||
                        (isPaid && !razorpayConfigured)
                      }
                      onClick={() => startRazorpayCheckout(plan)}
                      className={`w-full py-2.5 px-4 rounded-md font-mono text-xs font-bold uppercase tracking-wider transition-all ${
                        isCurrent
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 cursor-default"
                          : isPaid && !razorpayConfigured
                            ? "bg-[#EBF0F5] dark:bg-[#132238] text-[#475A72] dark:text-[#779AB8] border border-[#D5DDE6] dark:border-[#293B50] cursor-not-allowed"
                            : isHighlighted
                              ? "bg-[#9E762A] dark:bg-[#E6BD72] hover:bg-[#8A6522] dark:hover:bg-[#F1D293] text-[#FFFFFF] dark:text-[#0B1524]"
                              : plan.id === "ELITE"
                                ? "bg-[#3B6282] dark:bg-[#779AB8] hover:opacity-90 text-[#FFFFFF] dark:text-[#0B1524]"
                                : "bg-[#FFFFFF] dark:bg-[#192B40] hover:border-[#9E762A] dark:hover:border-[#E6BD72] text-[#0B1524] dark:text-[#F1F0EB] border border-[#D5DDE6] dark:border-[#293B50]"
                      }`}
                    >
                      {isCurrent
                        ? `Current Plan (${plan.name})`
                        : checkoutPlanId === plan.id
                          ? "Opening Secure Checkout..."
                          : isPaid && !razorpayConfigured
                            ? "Payments Coming Soon"
                            : plan.ctaLabel}
                    </button>
                  </div>
                </div>
              );
            })}
      </div>

      {/* Authenticated Site Owner Pricing Configuration Panel */}
      <div className="px-6 pb-6 pt-2 border-t border-[#D5DDE6] dark:border-[#293B50]">
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
          <p className="font-mono text-[10px] text-[#475A72] dark:text-[#779AB8]">
            Verified Razorpay HMAC-SHA256 signature + server-side order verification · Cancel
            anytime
          </p>

          <button
            type="button"
            onClick={() => setShowAdminEditor((prev) => !prev)}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#475A72] dark:text-[#B2BDCA] hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
          >
            <Settings2 size={13} />
            <span>{showAdminEditor ? "Hide Owner Pricing Config" : "Owner Pricing Config"}</span>
          </button>
        </div>

        {showAdminEditor && (
          <div className="mt-4 p-4 rounded-lg bg-[#EBF0F5]/70 dark:bg-[#0B1524] border border-[#D5DDE6] dark:border-[#293B50] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#0B1524] dark:text-[#F1F0EB]">
                  Admin Subscription Pricing Configuration
                </h4>
                <p className="text-[11px] text-[#475A72] dark:text-[#B2BDCA] mt-0.5">
                  {adminAuthMode === "unclaimed"
                    ? "First-run setup: claim an owner passphrase (min 8 chars) or set ADMIN_SECRET in your environment."
                    : adminAuthMode === "env"
                      ? "Protected server-side by ADMIN_SECRET environment variable."
                      : "Protected server-side by your configured owner passphrase."}
                </p>
              </div>
            </div>

            {adminMessage && (
              <p
                className={`text-xs font-mono ${
                  adminMessage.type === "success"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {adminMessage.text}
              </p>
            )}

            {adminAuthMode === "unclaimed" ? (
              <form onSubmit={handleClaimAdmin} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="password"
                  value={adminPassphrase}
                  onChange={(e) => setAdminPassphrase(e.target.value)}
                  placeholder="Create owner passphrase (8+ characters)"
                  required
                  minLength={8}
                  className="flex-1 px-3 py-2 rounded-md bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-xs font-mono text-[#0B1524] dark:text-[#F1F0EB] focus:outline-none focus:border-[#9E762A] dark:focus:border-[#E6BD72]"
                />
                <button
                  type="submit"
                  disabled={adminSaving}
                  className="px-4 py-2 rounded-md bg-[#9E762A] dark:bg-[#E6BD72] hover:opacity-90 text-[#FFFFFF] dark:text-[#0B1524] font-mono text-xs font-bold disabled:opacity-50"
                >
                  {adminSaving ? "Configuring..." : "Claim Owner Access"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSaveAdminPrices} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] uppercase mb-1">
                      Pro Monthly (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99999}
                      value={proMonthlyInput}
                      onChange={(e) => setProMonthlyInput(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-md bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-xs font-mono text-[#0B1524] dark:text-[#F1F0EB]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] uppercase mb-1">
                      Pro Annual (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={999999}
                      value={proAnnualInput}
                      onChange={(e) => setProAnnualInput(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-md bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-xs font-mono text-[#0B1524] dark:text-[#F1F0EB]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] uppercase mb-1">
                      Elite Monthly (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99999}
                      value={eliteMonthlyInput}
                      onChange={(e) => setEliteMonthlyInput(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-md bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-xs font-mono text-[#0B1524] dark:text-[#F1F0EB]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] uppercase mb-1">
                      Elite Annual (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={999999}
                      value={eliteAnnualInput}
                      onChange={(e) => setEliteAnnualInput(e.target.value)}
                      required
                      className="w-full px-3 py-2 rounded-md bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-xs font-mono text-[#0B1524] dark:text-[#F1F0EB]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] uppercase mb-1">
                      Admin Passphrase
                    </label>
                    <input
                      type="password"
                      value={adminPassphrase}
                      onChange={(e) => setAdminPassphrase(e.target.value)}
                      placeholder="Enter secret"
                      required
                      className="w-full px-3 py-2 rounded-md bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-xs font-mono text-[#0B1524] dark:text-[#F1F0EB]"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={adminSaving}
                    className="px-4 py-2 rounded-md bg-[#9E762A] dark:bg-[#E6BD72] hover:opacity-90 text-[#FFFFFF] dark:text-[#0B1524] font-mono text-xs font-bold disabled:opacity-50"
                  >
                    {adminSaving ? "Saving Prices..." : "Update Plan Prices"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (isFullPage) {
    return content;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060D17]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      {content}
    </div>
  );
}
