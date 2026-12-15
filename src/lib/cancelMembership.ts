import crypto from "crypto";
import Stripe from "stripe";

export { CANCEL_REASONS } from "./cancelReasons";

// Shared helpers for the self-serve cancel page (/cancel).
//
// Flow: the member enters their email → we check Stripe for an active
// membership on that email → email them a 6-digit code (Twilio Verify) →
// once the code checks out we hand back a short-lived signed token → the
// cancel request must carry that token, so only the inbox owner can cancel.

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key);
}

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

// Subscriptions in these states still bill or still have access.
const LIVE_STATUSES = new Set(["active", "trialing", "past_due", "unpaid"]);

export type Membership = {
  id: string;
  customerId: string;
  planName: string;
  status: string;
  /** Unix seconds: when access ends if canceled now (end of the paid period). */
  periodEnd: number | null;
  /** True if it's already set to end at the period end. */
  alreadyCanceling: boolean;
};

/** Every live subscription on any Stripe customer with this email. */
export async function findMemberships(
  stripe: Stripe,
  email: string,
): Promise<Membership[]> {
  // Stripe's email filter is an exact match, so try the address as stored
  // in lowercase and via search (which ignores case).
  const customers = new Map<string, Stripe.Customer>();
  const listed = await stripe.customers.list({ email, limit: 10 });
  listed.data.forEach((c) => customers.set(c.id, c));
  try {
    const found = await stripe.customers.search({
      query: `email:"${email.replace(/["\\]/g, "")}"`,
      limit: 10,
    });
    found.data.forEach((c) => customers.set(c.id, c));
  } catch (err) {
    console.error("[cancel] customer search failed:", err);
  }

  const memberships: Membership[] = [];
  for (const customer of customers.values()) {
    const subs = await stripe.subscriptions.list({
      customer: customer.id,
      status: "all",
      limit: 20,
    });
    for (const sub of subs.data) {
      if (!LIVE_STATUSES.has(sub.status)) continue;
      memberships.push({
        id: sub.id,
        customerId: customer.id,
        planName: await planName(stripe, sub),
        status: sub.status,
        periodEnd: periodEnd(sub),
        alreadyCanceling: sub.cancel_at_period_end || sub.cancel_at !== null,
      });
    }
  }
  return memberships;
}

function periodEnd(sub: Stripe.Subscription): number | null {
  if (sub.cancel_at) return sub.cancel_at;
  const ends = sub.items.data.map((i) => i.current_period_end).filter(Boolean);
  return ends.length ? Math.max(...ends) : null;
}

async function planName(stripe: Stripe, sub: Stripe.Subscription) {
  const price = sub.items.data[0]?.price;
  if (!price) return "Real American Grit Membership";
  if (price.nickname) return price.nickname;
  try {
    const productId =
      typeof price.product === "string" ? price.product : price.product.id;
    const product = await stripe.products.retrieve(productId);
    return product.name;
  } catch {
    return "Real American Grit Membership";
  }
}

// ── Signed token proving the email was verified ──

const TOKEN_TTL_SECONDS = 30 * 60;

function tokenKey() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) throw new Error("STRIPE_SECRET_KEY is not set");
  // Derived key so the token secret is never the Stripe key itself.
  return crypto.createHmac("sha256", secret).update("rag-cancel-token").digest();
}

export function signCancelToken(email: string): string {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ email, exp })).toString(
    "base64url",
  );
  const sig = crypto
    .createHmac("sha256", tokenKey())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

/** The verified email inside the token, or null if it's forged or expired. */
export function readCancelToken(token: unknown): string | null {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto
    .createHmac("sha256", tokenKey())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const { email, exp } = JSON.parse(
      Buffer.from(payload, "base64url").toString(),
    ) as { email?: string; exp?: number };
    if (!email || !exp || exp < Date.now() / 1000) return null;
    return email;
  } catch {
    return null;
  }
}
