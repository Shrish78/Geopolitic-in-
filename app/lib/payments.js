import crypto from "node:crypto";

function sanitizeEnv(value) {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim().replace(/^["']|["']$/g, "");
  if (
    !trimmed ||
    /^(your_|my_|placeholder|changeme|example|xxx|rzp_test_placeholder)/i.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

/**
 * Reads merchant-independent Razorpay credentials from server environment variables.
 * Both Key ID and Key Secret must be configured by the site owner for payments to activate.
 */
export function getRazorpayConfig() {
  const keyId = sanitizeEnv(
    process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  );
  const keySecret = sanitizeEnv(process.env.RAZORPAY_KEY_SECRET);

  const validKeyId = keyId && /^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId) ? keyId : null;
  const validSecret = keySecret && keySecret.length >= 8 ? keySecret : null;

  return {
    configured: Boolean(validKeyId && validSecret),
    keyId: validKeyId,
    keySecret: validSecret
  };
}

export function isRazorpayConfigured() {
  return getRazorpayConfig().configured;
}

/**
 * Verifies a Razorpay checkout signature using HMAC-SHA256 and constant-time comparison.
 */
export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  const { configured, keySecret } = getRazorpayConfig();
  if (!configured || !orderId || !paymentId || !signature) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const candidateBuf = Buffer.from(String(signature).trim(), "utf8");

  if (expectedBuf.length !== candidateBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}
