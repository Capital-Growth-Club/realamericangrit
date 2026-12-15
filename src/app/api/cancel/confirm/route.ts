import { NextResponse } from "next/server";
import {
  CANCEL_REASONS,
  findMemberships,
  getStripe,
  readCancelToken,
} from "@/lib/cancelMembership";

export const dynamic = "force-dynamic";

// GHL workflow that sends the "sorry to see you go" email right after someone
// cancels on /cancel. Paste the inbound-webhook URL here (or set the env var).
// Access still ends later — Stripe's customer.subscription.deleted event fires
// the existing canceled-subscriber webhook at the end of the paid period.
const GHL_CANCEL_REQUESTED_WEBHOOK_URL =
  "https://services.leadconnectorhq.com/hooks/U33crx49dqSM4lE4OIY2/webhook-trigger/d6308fef-581c-4a08-a86b-ad8980888010";

// Step 3 of /cancel: set the membership to end at the end of the paid period,
// record the reason on the Stripe subscription, and tell GHL.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    token?: unknown;
    subscriptionId?: unknown;
    reason?: unknown;
    details?: unknown;
  };

  const email = readCancelToken(body.token);
  if (!email) {
    return NextResponse.json(
      { error: "Your session expired. Please start again." },
      { status: 401 },
    );
  }

  const reason = CANCEL_REASONS.find((r) => r.label === body.reason);
  if (!reason) {
    return NextResponse.json(
      { error: "Please choose a reason." },
      { status: 400 },
    );
  }
  const details =
    typeof body.details === "string" ? body.details.trim().slice(0, 2000) : "";

  const stripe = getStripe();
  try {
    // Only memberships on the verified email can be canceled.
    const memberships = await findMemberships(stripe, email);
    const target = memberships.find((m) => m.id === body.subscriptionId);
    if (!target) {
      return NextResponse.json(
        { error: "We couldn't find that membership on your account." },
        { status: 404 },
      );
    }

    const comment = details
      ? `${reason.label} — ${details}`
      : reason.label;
    const sub = await stripe.subscriptions.update(target.id, {
      cancel_at_period_end: true,
      cancellation_details: { feedback: reason.feedback, comment },
      metadata: {
        cancel_reason: reason.label,
        cancel_details: details.slice(0, 500),
        cancel_source: "self-serve /cancel page",
        cancel_requested_at: new Date().toISOString(),
      },
    });

    const endsAt =
      sub.cancel_at ??
      Math.max(0, ...sub.items.data.map((i) => i.current_period_end));

    if (GHL_CANCEL_REQUESTED_WEBHOOK_URL) {
      try {
        const customer = await stripe.customers.retrieve(target.customerId);
        const c = "deleted" in customer && customer.deleted ? null : customer;
        const [first_name = "", ...rest] = (c?.name ?? "").trim().split(/\s+/);
        await fetch(GHL_CANCEL_REQUESTED_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            first_name,
            last_name: rest.join(" "),
            email: c?.email ?? email,
            phone: c?.phone ?? "",
            company_name: c?.metadata?.company ?? "",
            source: "Real American Grit - Cancel Page",
            tags: ["rag-scaling-system", "cancel-requested"],
            event_type: "cancellation_requested",
            stripe_customer_id: target.customerId,
            stripe_subscription_id: sub.id,
            plan_name: target.planName,
            cancel_reason: reason.label,
            cancel_details: details,
            access_ends_on: endsAt
              ? new Date(endsAt * 1000).toISOString().slice(0, 10)
              : "",
            access_ends_on_display: endsAt
              ? new Date(endsAt * 1000).toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "America/Los_Angeles",
                })
              : "",
          }),
        });
      } catch (err) {
        // The cancel already went through; don't fail the request over the email.
        console.error("[cancel] GHL webhook failed:", err);
      }
    } else {
      console.warn(
        "[cancel] GHL_CANCEL_REQUESTED_WEBHOOK_URL not set — no confirmation email sent.",
      );
    }

    return NextResponse.json({ success: true, endsAt: endsAt || null });
  } catch (err) {
    console.error("[cancel] Stripe cancel failed:", err);
    return NextResponse.json(
      {
        error:
          "We couldn't cancel your membership just now. Please try again or reach us at info@realamericangrit.com.",
      },
      { status: 500 },
    );
  }
}
