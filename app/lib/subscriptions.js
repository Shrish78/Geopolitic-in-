import crypto from "crypto";
import fs from "fs";
import path from "path";

const CONFIG_FILE_PATH = path.join("/tmp", "geopolitic-pricing-config.json");
const ADMIN_CLAIM_PATH = path.join("/tmp", "geopolitic-admin-claim.json");

export const DEFAULT_SUBSCRIPTION_PLANS = {
  FREE: {
    id: "FREE",
    name: "Free",
    badge: "Essential Wire",
    tagline: "Core global geopolitical news and live country coverage.",
    monthlyInr: 0,
    annualInr: 0,
    highlighted: false,
    ctaLabel: "Continue Free",
    features: [
      "Live 5-minute automated global news wire",
      "Full own-domain geopolitical news reports",
      "Interactive world map & country intelligence overviews",
      "Brief Scroll rapid intelligence cards",
      "Daily Geopolitical Knowledge Quiz & Bookmarks",
      "Personalized My Wire topic & country feed"
    ]
  },
  PRO: {
    id: "PRO",
    name: "Pro",
    badge: "Most Popular",
    tagline: "Full AI intelligence briefings, UPSC exam notes, and live risk tracking.",
    monthlyInr: 199,
    annualInr: 1990,
    highlighted: true,
    ctaLabel: "Upgrade to Pro",
    features: [
      "Everything in Free, plus ad-free intelligence reading",
      "Unlimited AI Country Intelligence Briefings & Deep Mode",
      "Govt Exam Essentials (UPSC Prelims, Mains & Defence notes)",
      "Live Geopolitical Risk Monitor & Conflict Tracker filters",
      "Side-by-side Country Comparison intelligence tool",
      "Priority real-time wire refresh & saved intelligence library"
    ]
  },
  ELITE: {
    id: "ELITE",
    name: "Elite",
    badge: "Command Desk",
    tagline: "Executive geopolitical command suite for analysts, strategists, and diplomats.",
    monthlyInr: 499,
    annualInr: 4990,
    highlighted: false,
    ctaLabel: "Upgrade to Elite",
    features: [
      "Everything in Pro with unrestricted deep analysis depth",
      "Daily Executive Multi-Region Intelligence Briefing Desk",
      "Full Historical & Live Geopolitical Timeline archive",
      "Multi-nation strategic dossier comparison & bloc analytics",
      "Early access to new intelligence modules & theater trackers",
      "Priority founder & editorial intelligence desk support"
    ]
  }
};

function getMemoryStore() {
  if (!globalThis.__geopoliticPricingStore) {
    globalThis.__geopoliticPricingStore = {
      overrides: null,
      updatedAt: null
    };
  }
  return globalThis.__geopoliticPricingStore;
}

function loadPriceOverrides() {
  const store = getMemoryStore();
  if (store.overrides) return store.overrides;

  try {
    if (fs.existsSync(CONFIG_FILE_PATH)) {
      const raw = fs.readFileSync(CONFIG_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        store.overrides = parsed;
        return parsed;
      }
    }
  } catch {
    // fallback to defaults cleanly
  }

  return {};
}

export function getSubscriptionPlans() {
  const overrides = loadPriceOverrides();

  return ["FREE", "PRO", "ELITE"].map((tierId) => {
    const base = DEFAULT_SUBSCRIPTION_PLANS[tierId];
    const custom = overrides?.[tierId] || {};
    const monthlyInr =
      tierId === "FREE"
        ? 0
        : Number.isInteger(custom.monthlyInr) && custom.monthlyInr > 0
          ? custom.monthlyInr
          : base.monthlyInr;
    const annualInr =
      tierId === "FREE"
        ? 0
        : Number.isInteger(custom.annualInr) && custom.annualInr > 0
          ? custom.annualInr
          : base.annualInr;

    const savingsPercent =
      monthlyInr > 0 && annualInr > 0 && annualInr < monthlyInr * 12
        ? Math.round((1 - annualInr / (monthlyInr * 12)) * 100)
        : 0;

    return {
      ...base,
      monthlyInr,
      annualInr,
      savingsPercent
    };
  });
}

export function resolveTierPricing(planId, billingCycle = "monthly") {
  const normalizedPlan = String(planId || "").trim().toUpperCase();
  const normalizedCycle = String(billingCycle || "monthly").trim().toLowerCase() === "annual"
    ? "annual"
    : "monthly";

  if (normalizedPlan !== "PRO" && normalizedPlan !== "ELITE") {
    return null;
  }

  const plans = getSubscriptionPlans();
  const plan = plans.find((p) => p.id === normalizedPlan);
  if (!plan) return null;

  const amountInr = normalizedCycle === "annual" ? plan.annualInr : plan.monthlyInr;
  if (!Number.isInteger(amountInr) || amountInr <= 0) return null;

  return {
    planId: plan.id,
    planName: plan.name,
    billingCycle: normalizedCycle,
    planCode: `${plan.id}_${normalizedCycle.toUpperCase()}`,
    amountInr,
    amountPaise: amountInr * 100,
    currency: "INR"
  };
}

export function parseSubscriptionTier(planCode) {
  const raw = String(planCode || "").trim().toUpperCase();
  if (!raw) return { tier: "FREE", cycle: null };
  if (raw.startsWith("ELITE")) {
    return {
      tier: "ELITE",
      cycle: raw.includes("ANNUAL") ? "annual" : "monthly"
    };
  }
  if (raw.startsWith("PRO")) {
    return {
      tier: "PRO",
      cycle: raw.includes("ANNUAL") ? "annual" : "monthly"
    };
  }
  return { tier: "FREE", cycle: null };
}

export function updateSubscriptionPrices(updates) {
  const current = loadPriceOverrides();
  const next = { ...current };

  for (const tierId of ["PRO", "ELITE"]) {
    if (!updates?.[tierId] || typeof updates[tierId] !== "object") continue;

    const monthlyRaw = Number(updates[tierId].monthlyInr);
    const annualRaw = Number(updates[tierId].annualInr);

    if (!Number.isInteger(monthlyRaw) || monthlyRaw < 1 || monthlyRaw > 99999) {
      throw new Error(`${tierId} monthly price must be a whole INR amount between ₹1 and ₹99,999.`);
    }
    if (!Number.isInteger(annualRaw) || annualRaw < 1 || annualRaw > 999999) {
      throw new Error(`${tierId} annual price must be a whole INR amount between ₹1 and ₹9,99,999.`);
    }

    next[tierId] = {
      monthlyInr: monthlyRaw,
      annualInr: annualRaw,
      updatedAt: new Date().toISOString()
    };
  }

  const store = getMemoryStore();
  store.overrides = next;
  store.updatedAt = new Date().toISOString();

  try {
    fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(next, null, 2), "utf8");
  } catch {
    // in-memory store stays authoritative if /tmp is read-only
  }

  return getSubscriptionPlans();
}

function readAdminClaim() {
  if (globalThis.__geopoliticAdminClaim) {
    return globalThis.__geopoliticAdminClaim;
  }
  try {
    if (fs.existsSync(ADMIN_CLAIM_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(ADMIN_CLAIM_PATH, "utf8"));
      if (parsed?.salt && parsed?.hash) {
        globalThis.__geopoliticAdminClaim = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function getAdminAuthMode() {
  if ((process.env.ADMIN_SECRET || "").trim().length >= 6) {
    return "env";
  }
  if (readAdminClaim()) {
    return "claimed";
  }
  return "unclaimed";
}

export function claimOwnerAdminPassphrase(passphrase) {
  const mode = getAdminAuthMode();
  if (mode === "env") {
    throw new Error("Admin authentication is managed via ADMIN_SECRET environment variable.");
  }
  if (mode === "claimed") {
    throw new Error("Admin passphrase has already been claimed by the site owner.");
  }

  const clean = String(passphrase || "").trim();
  if (clean.length < 8) {
    throw new Error("Owner passphrase must be at least 8 characters.");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(clean, salt, 64).toString("hex");
  const record = { salt, hash, claimedAt: new Date().toISOString() };

  globalThis.__geopoliticAdminClaim = record;
  try {
    fs.writeFileSync(ADMIN_CLAIM_PATH, JSON.stringify(record), "utf8");
  } catch {
    // memory fallback
  }

  return true;
}

export function verifyAdminSecret(candidate) {
  const provided = String(candidate || "").trim();
  if (!provided) return false;

  const envSecret = (process.env.ADMIN_SECRET || "").trim();
  if (envSecret.length >= 6) {
    const a = Buffer.from(provided);
    const b = Buffer.from(envSecret);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const claim = readAdminClaim();
  if (!claim?.salt || !claim?.hash) return false;

  const derived = crypto.scryptSync(provided, claim.salt, 64);
  const stored = Buffer.from(claim.hash, "hex");
  return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
}
