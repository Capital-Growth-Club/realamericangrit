import { NextResponse } from "next/server";
import Stripe from "stripe";
import {
  deactivateLightspeedVTLocation,
  provisionLightspeedVT,
  type LsvtDeactivateResult,
} from "@/lib/lsvt";

export const dynamic = "force-dynamic";

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return new Stripe(key);
}

// Successful payment webhook (new enrollment + renewals) — triggers onboarding / contract in GHL
const GHL_PAYMENT_SUCCESS_WEBHOOK_URL =
  "https://services.leadconnectorhq.com/hooks/U33crx49dqSM4lE4OIY2/webhook-trigger/e4dba996-f93f-4c06-8163-365d925629f9";

// Renewal / retried payment succeeded — feeds the GHL "Payment Succeeded
// Webhook -> Clear Failed Payment" workflow. GHL finds the contact by email
// and, only if their Customer Status is "Failed Payment", sets it back to
// "Purchased" and pulls them out of the failed-payment pipeline + workflow
// (otherwise it does nothing), so firing on every paid non-first invoice is
// safe. Override with the GHL_PAYMENT_SUCCEEDED_WEBHOOK_URL env var.
const GHL_PAYMENT_SUCCEEDED_WEBHOOK_URL =
  process.env.GHL_PAYMENT_SUCCEEDED_WEBHOOK_URL ||
  "https://services.leadconnectorhq.com/hooks/U33crx49dqSM4lE4OIY2/webhook-trigger/3ef871ee-abb5-4bed-b21f-8315a4d56432";

// Failed auto-renewal webhook — ONLY fires when an existing subscription's recurring
// charge fails (not when a new signup's first payment fails).
const GHL_RENEWAL_FAILED_WEBHOOK_URL =
  "https://services.leadconnectorhq.com/hooks/U33crx49dqSM4lE4OIY2/webhook-trigger/e76ac156-b934-40cb-a04c-1e3787ae8023";

// Dispute / chargeback webhook — fires for both created and closed dispute events
const GHL_DISPUTE_WEBHOOK_URL =
  "https://services.leadconnectorhq.com/hooks/U33crx49dqSM4lE4OIY2/webhook-trigger/vSJhziS3J7EPm90zksAK";

// Member cancelled subscription webhook — fires when a subscription is fully canceled
const GHL_CANCELED_WEBHOOK_URL =
  "https://services.leadconnectorhq.com/hooks/U33crx49dqSM4lE4OIY2/webhook-trigger/F1xUscobQBbzBPeWPRiO";

// Fallback webhook for other lifecycle events (refunds, status changes like past_due)
const GHL_CUSTOMER_WEBHOOK_URL =
  process.env.GHL_CUSTOMER_WEBHOOK_URL ?? process.env.GHL_WEBHOOK_URL ?? "";

// One-time event-ticket purchase webhook (mastermind, etc.) — set this up as a GHL
// inbound webhook trigger, then paste the URL into .env.local.
const GHL_EVENT_PURCHASE_WEBHOOK_URL =
  process.env.GHL_EVENT_PURCHASE_WEBHOOK_URL ?? "";

function resolveTier(
  metadataTier: string | undefined,
  priceId: string,
): {
  tier: "essentials" | "standard" | "white-label" | "unknown";
  productName: string;
} {
  if (metadataTier === "white-label") {
    return { tier: "white-label", productName: "White-Label - Make It Yours" };
  }
  if (metadataTier === "standard") {
    return { tier: "standard", productName: "Standard - The Full Library" };
  }
  if (metadataTier === "essentials") {
    return {
      tier: "essentials",
      productName: "Essentials - The Core Library",
    };
  }
  // Fallback: match against configured price IDs
  if (priceId && priceId === process.env.STRIPE_PRICE_ID_WHITE_LABEL) {
    return { tier: "white-label", productName: "White-Label - Make It Yours" };
  }
  if (priceId && priceId === process.env.STRIPE_PRICE_ID) {
    return { tier: "standard", productName: "Standard - The Full Library" };
  }
  if (priceId && priceId === process.env.STRIPE_PRICE_ID_ESSENTIALS) {
    return {
      tier: "essentials",
      productName: "Essentials - The Core Library",
    };
  }
  return { tier: "unknown", productName: "Unknown" };
}

type GhlPayload = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  company_name: string;
  source: string;
  tags: string[];
  event_type: string;
  stripe_customer_id: string;
  stripe_subscription_id?: string;
  amount_cents?: number;
  amount_dollars?: number;
  currency?: string;
  product_tier?: "essentials" | "standard" | "white-label" | "unknown";
  product_name?: string;
  trade?: string;
  guest?: string;
  seats?: number;
  reason?: string;
  lsvt_access_removed?: "yes" | "no";
  lsvt_location_name?: string;
  lsvt_note?: string;
  stripe_invoice_id?: string;
  billing_reason?: string;
};

// Never throws, and gives up after 8s, so a slow or failing GHL can't make
// this endpoint error or time out (which would make Stripe retry the event).
async function forwardToGhl(url: string, payload: GhlPayload) {
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error(
        `GHL webhook forward got HTTP ${res.status} for event_type=${payload.event_type}`,
      );
    }
  } catch (err) {
    console.error(
      `GHL webhook forward failed for event_type=${payload.event_type}:`,
      err,
    );
  }
}

// Tells GHL a renewal or retried invoice was paid so it can clear the
// member's "Failed Payment" status. Skips first payments (those go out as
// subscription_started / trial_converted on the payment-success webhook).
async function notifyRenewalPaymentSucceeded(
  invoice: Stripe.Invoice,
  customer: Stripe.Customer | null,
  subscriptionId: string | undefined,
) {
  const email = customer?.email || invoice.customer_email || "";
  if (!email) {
    console.error(
      `[stripe] renewal_payment_succeeded: no email for invoice ${invoice.id} — GHL not notified.`,
    );
    return;
  }
  const customerId =
    typeof invoice.customer === "string"
      ? invoice.customer
      : invoice.customer?.id ?? "";
  const { first_name, last_name } = splitName(customer?.name ?? invoice.customer_name);

  console.log(
    `[stripe] renewal_payment_succeeded → GHL: invoice=${invoice.id} customer=${customerId} billing_reason=${invoice.billing_reason}`,
  );
  await forwardToGhl(GHL_PAYMENT_SUCCEEDED_WEBHOOK_URL, {
    first_name,
    last_name,
    email,
    phone: customer?.phone ?? "",
    company_name: customer?.metadata?.company ?? "",
    source: "Real American Grit - Stripe",
    tags: ["rag-scaling-system", "active-subscriber", "renewal-payment"],
    event_type: "renewal_payment_succeeded",
    stripe_customer_id: customerId,
    stripe_subscription_id: subscriptionId,
    stripe_invoice_id: invoice.id,
    billing_reason: invoice.billing_reason ?? "",
    amount_cents: invoice.amount_paid,
    amount_dollars: invoice.amount_paid / 100,
    currency: invoice.currency,
  });
}

function splitName(full: string | null | undefined) {
  if (!full) return { first_name: "", last_name: "" };
  const parts = full.trim().split(" ");
  return {
    first_name: parts[0] ?? "",
    last_name: parts.slice(1).join(" "),
  };
}

async function getCustomer(
  stripe: Stripe,
  customerId: string | null,
): Promise<Stripe.Customer | null> {
  if (!customerId) return null;
  try {
    const c = await stripe.customers.retrieve(customerId);
    if ((c as Stripe.DeletedCustomer).deleted) return null;
    return c as Stripe.Customer;
  } catch (err) {
    console.error("Failed to retrieve customer:", err);
    return null;
  }
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("STRIPE_WEBHOOK_SECRET not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const rawBody = await request.text();
  const stripe = getStripe();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  } catch (err) {
    console.error("Invalid Stripe signature:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      // ═══ PAYMENTS ═══
      // First payment of a new subscription OR monthly renewal
      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id ?? null;
        const customer = await getCustomer(stripe, customerId);
        const isFirstPayment = invoice.billing_reason === "subscription_create";
        const rawSub = invoice.parent?.subscription_details?.subscription;
        const subscriptionId =
          typeof rawSub === "string" ? rawSub : rawSub?.id;

        console.log(
          `[stripe] invoice.payment_succeeded: ${invoice.id} customer=${customerId} first=${isFirstPayment}`,
        );

        if (customer) {
          const { first_name, last_name } = splitName(customer.name);

          // Look up the subscription to read tier, price ID, and trial-conversion flag
          let metadataTier: string | undefined;
          let priceId = "";
          let isConversion = false;
          if (subscriptionId) {
            try {
              const sub = await stripe.subscriptions.retrieve(subscriptionId);
              metadataTier = sub.metadata?.tier;
              priceId = sub.items.data[0]?.price?.id ?? "";
              isConversion = sub.metadata?.convertedFromTrial === "true";
            } catch (err) {
              console.error("Failed to retrieve subscription for tier lookup:", err);
            }
          }
          const { tier, productName } = resolveTier(metadataTier, priceId);

          // For new subscriptions, check if this came through a Checkout Session
          // (Payment Link flow). Payment Links can collect a "Company Name"
          // custom field that we use to name the LSVT location correctly —
          // Stripe doesn't put it on customer.metadata automatically, so we
          // look it up here and persist it back.
          if (isFirstPayment && subscriptionId) {
            try {
              const sessions = await stripe.checkout.sessions.list({
                subscription: subscriptionId,
                limit: 1,
              });
              const session = sessions.data[0];
              const companyField = session?.custom_fields?.find(
                (f) => f.key === "company",
              );
              const companyFromSession = companyField?.text?.value?.trim();
              if (companyFromSession) {
                await stripe.customers.update(customer.id, {
                  metadata: {
                    ...customer.metadata,
                    company: companyFromSession,
                  },
                });
                // Patch the local copy so downstream GHL + LSVT calls use it.
                customer.metadata = {
                  ...customer.metadata,
                  company: companyFromSession,
                };
              }
            } catch (err) {
              console.error(
                "Failed to read Checkout Session custom fields:",
                err,
              );
            }
          }

          await forwardToGhl(GHL_PAYMENT_SUCCESS_WEBHOOK_URL, {
            first_name,
            last_name,
            email: customer.email ?? "",
            phone: customer.phone ?? "",
            company_name: customer.metadata?.company ?? "",
            source: "Real American Grit - Stripe",
            tags: isFirstPayment
              ? isConversion
                ? ["rag-scaling-system", "active-subscriber", "trial-converted"]
                : ["rag-scaling-system", "active-subscriber", "new-enrollment"]
              : ["rag-scaling-system", "active-subscriber", "renewal-payment"],
            event_type: isFirstPayment
              ? isConversion
                ? "trial_converted"
                : "subscription_started"
              : "subscription_renewed",
            stripe_customer_id: customerId ?? "",
            stripe_subscription_id: subscriptionId,
            amount_cents: invoice.amount_paid,
            amount_dollars: invoice.amount_paid / 100,
            currency: invoice.currency,
            product_tier: tier,
            product_name: productName,
          });

          // Renewal / retried payment paid → clear "Failed Payment" in GHL.
          if (!isFirstPayment) {
            await notifyRenewalPaymentSucceeded(invoice, customer, subscriptionId);
          }

          // Provision LightspeedVT only for brand-new first payments. Skip for:
          //  1. Renewals — would duplicate the location/user every billing cycle
          //  2. Trial conversions — the LSVT account already exists from the
          //     /trialoffer flow. The customer keeps their existing login +
          //     progress. For Standard→White-Label trial conversions, the rep
          //     must manually add content role 41313 to the user in the LSVT
          //     admin (logged below for visibility).
          if (isFirstPayment && !isConversion) {
            const lsvt = await provisionLightspeedVT({
              email: customer.email ?? "",
              first_name,
              last_name,
              phone: customer.phone ?? "",
              company_name: customer.metadata?.company ?? "",
              product_tier: tier,
            });
            // Remember which LSVT location is theirs, so when the
            // subscription ends we switch off exactly that location.
            if (lsvt && customerId) {
              try {
                await stripe.customers.update(customerId, {
                  metadata: {
                    lsvt_location_id: String(lsvt.locationId),
                    lsvt_user_id: String(lsvt.userId),
                  },
                });
              } catch (err) {
                console.error("[stripe] failed to save LSVT ids on customer:", err);
              }
            }
          } else if (isFirstPayment && isConversion) {
            console.log(
              `[stripe] trial conversion: ${customer.email} → ${tier}. Skipping LSVT provisioning (account exists).`,
            );
            if (tier === "white-label") {
              console.log(
                `[stripe] MANUAL ACTION REQUIRED: add White-Label content role 41313 to ${customer.email}'s user in LSVT admin.`,
              );
            }
          }
        }
        break;
      }

      // Failed payment — only fire GHL webhook for renewal failures (dunning),
      // NOT for new-signup first-payment failures (user sees those in the checkout UI).
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const isRenewalFailure =
          invoice.billing_reason === "subscription_cycle";
        const customerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id ?? null;
        const rawSub = invoice.parent?.subscription_details?.subscription;
        const subscriptionId =
          typeof rawSub === "string" ? rawSub : rawSub?.id;

        console.log(
          `[stripe] invoice.payment_failed: ${invoice.id} customer=${customerId} billing_reason=${invoice.billing_reason} renewalFailure=${isRenewalFailure}`,
        );

        if (!isRenewalFailure) {
          // New-signup failure — skip GHL forward. No dunning needed; checkout UI already surfaces the error.
          break;
        }

        const customer = await getCustomer(stripe, customerId);
        if (customer) {
          const { first_name, last_name } = splitName(customer.name);
          await forwardToGhl(GHL_RENEWAL_FAILED_WEBHOOK_URL, {
            first_name,
            last_name,
            email: customer.email ?? "",
            phone: customer.phone ?? "",
            company_name: customer.metadata?.company ?? "",
            source: "Real American Grit - Stripe",
            tags: ["rag-scaling-system", "renewal-failed"],
            event_type: "renewal_payment_failed",
            stripe_customer_id: customerId ?? "",
            stripe_subscription_id: subscriptionId,
            amount_cents: invoice.amount_due,
            currency: invoice.currency,
          });
        }
        break;
      }

      // ═══ REFUNDS ═══
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const customerId =
          typeof charge.customer === "string"
            ? charge.customer
            : charge.customer?.id ?? null;
        const customer = await getCustomer(stripe, customerId);

        console.log(
          `[stripe] charge.refunded: ${charge.id} customer=${customerId} amount=${charge.amount_refunded}`,
        );

        if (customer) {
          const { first_name, last_name } = splitName(customer.name);
          const fullyRefunded = charge.amount_refunded === charge.amount;
          await forwardToGhl(GHL_CUSTOMER_WEBHOOK_URL, {
            first_name,
            last_name,
            email: customer.email ?? "",
            phone: customer.phone ?? "",
            company_name: customer.metadata?.company ?? "",
            source: "Real American Grit - Stripe",
            tags: fullyRefunded
              ? ["rag-scaling-system", "refunded"]
              : ["rag-scaling-system", "partial-refund"],
            event_type: fullyRefunded ? "refund_full" : "refund_partial",
            stripe_customer_id: customerId ?? "",
            amount_cents: charge.amount_refunded,
            currency: charge.currency,
          });
        }
        break;
      }

      // ═══ DISPUTES (CHARGEBACKS) ═══
      // Customer filed a dispute — funds held, needs response in Stripe dashboard
      case "charge.dispute.created": {
        const dispute = event.data.object as Stripe.Dispute;
        const customerId =
          typeof dispute.charge === "string"
            ? (await stripe.charges.retrieve(dispute.charge)).customer
            : null;
        const custId =
          typeof customerId === "string" ? customerId : customerId?.id ?? null;
        const customer = await getCustomer(stripe, custId);

        console.log(
          `[stripe] charge.dispute.created: ${dispute.id} reason=${dispute.reason} status=${dispute.status}`,
        );

        if (customer) {
          const { first_name, last_name } = splitName(customer.name);
          await forwardToGhl(GHL_DISPUTE_WEBHOOK_URL, {
            first_name,
            last_name,
            email: customer.email ?? "",
            phone: customer.phone ?? "",
            company_name: customer.metadata?.company ?? "",
            source: "Real American Grit - Stripe",
            tags: ["rag-scaling-system", "disputed", `dispute-${dispute.reason}`],
            event_type: "dispute_created",
            stripe_customer_id: custId ?? "",
            amount_cents: dispute.amount,
            currency: dispute.currency,
            reason: dispute.reason,
          });
        }
        break;
      }

      // Dispute closed — won or lost
      case "charge.dispute.closed": {
        const dispute = event.data.object as Stripe.Dispute;
        const customerId =
          typeof dispute.charge === "string"
            ? (await stripe.charges.retrieve(dispute.charge)).customer
            : null;
        const custId =
          typeof customerId === "string" ? customerId : customerId?.id ?? null;
        const customer = await getCustomer(stripe, custId);
        const won = dispute.status === "won";

        console.log(
          `[stripe] charge.dispute.closed: ${dispute.id} status=${dispute.status}`,
        );

        if (customer) {
          const { first_name, last_name } = splitName(customer.name);
          await forwardToGhl(GHL_DISPUTE_WEBHOOK_URL, {
            first_name,
            last_name,
            email: customer.email ?? "",
            phone: customer.phone ?? "",
            company_name: customer.metadata?.company ?? "",
            source: "Real American Grit - Stripe",
            tags: won
              ? ["rag-scaling-system", "dispute-won"]
              : ["rag-scaling-system", "dispute-lost"],
            event_type: won ? "dispute_won" : "dispute_lost",
            stripe_customer_id: custId ?? "",
            amount_cents: dispute.amount,
            currency: dispute.currency,
            reason: dispute.reason,
          });
        }
        break;
      }

      // ═══ SUBSCRIPTION LIFECYCLE ═══
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer.id;
        const customer = await getCustomer(stripe, customerId);

        console.log(
          `[stripe] customer.subscription.deleted: ${subscription.id} customer=${customerId}`,
        );

        // Turn off their LightSpeed VT location (owner + whole team) — but only
        // when a real, started membership ended (status "canceled", not an
        // abandoned checkout that expired) and they have no other live
        // subscription still paying for access.
        let lsvtResult: LsvtDeactivateResult | null = null;
        if (customer && subscription.status === "canceled") {
          try {
            const others = await stripe.subscriptions.list({
              customer: customerId,
              status: "all",
              limit: 100,
            });
            const stillLive = others.data.some(
              (s) =>
                s.id !== subscription.id &&
                ["active", "trialing", "past_due", "unpaid"].includes(s.status),
            );
            if (stillLive) {
              lsvtResult = { status: "skipped", reason: "customer has another live subscription" };
            } else {
              const savedId = Number(customer.metadata?.lsvt_location_id);
              lsvtResult = await deactivateLightspeedVTLocation({
                email: customer.email ?? "",
                locationId: Number.isFinite(savedId) && savedId > 0 ? savedId : null,
              });
            }
          } catch (err) {
            lsvtResult = { status: "skipped", reason: `error: ${String(err)}` };
          }
          if (lsvtResult.status === "skipped") {
            console.error(
              `[stripe] MANUAL ACTION REQUIRED: LSVT location NOT deactivated for ${customer.email} (${lsvtResult.reason})`,
            );
          } else {
            console.log(
              `[stripe] LSVT location ${lsvtResult.locationId} (${lsvtResult.locationName}) ${lsvtResult.status} for ${customer.email}`,
            );
          }
        }

        if (customer) {
          const { first_name, last_name } = splitName(customer.name);
          await forwardToGhl(GHL_CANCELED_WEBHOOK_URL, {
            first_name,
            last_name,
            email: customer.email ?? "",
            phone: customer.phone ?? "",
            company_name: customer.metadata?.company ?? "",
            source: "Real American Grit - Stripe",
            tags: ["rag-scaling-system", "canceled-subscriber"],
            event_type: "subscription_canceled",
            stripe_customer_id: customerId,
            stripe_subscription_id: subscription.id,
            lsvt_access_removed:
              lsvtResult?.status === "deactivated" ||
              lsvtResult?.status === "already-inactive"
                ? "yes"
                : "no",
            lsvt_location_name:
              lsvtResult && lsvtResult.status !== "skipped"
                ? lsvtResult.locationName
                : "",
            lsvt_note:
              lsvtResult?.status === "skipped" ? lsvtResult.reason : "",
          });
        }
        break;
      }

      // Status transitions — flag past_due / unpaid specifically
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const prev = event.data.previous_attributes as
          | { status?: string }
          | undefined;
        const prevStatus = prev?.status;

        console.log(
          `[stripe] customer.subscription.updated: ${subscription.id} status=${subscription.status} (was ${prevStatus})`,
        );

        // Only forward on status changes we care about
        const interestingStatuses = new Set(["past_due", "unpaid", "paused"]);
        if (
          prevStatus &&
          prevStatus !== subscription.status &&
          interestingStatuses.has(subscription.status)
        ) {
          const customerId =
            typeof subscription.customer === "string"
              ? subscription.customer
              : subscription.customer.id;
          const customer = await getCustomer(stripe, customerId);

          if (customer) {
            const { first_name, last_name } = splitName(customer.name);
            await forwardToGhl(GHL_CUSTOMER_WEBHOOK_URL, {
              first_name,
              last_name,
              email: customer.email ?? "",
              phone: customer.phone ?? "",
              company_name: customer.metadata?.company ?? "",
              source: "Real American Grit - Stripe",
              tags: [
                "rag-scaling-system",
                `subscription-${subscription.status}`,
              ],
              event_type: `subscription_${subscription.status}`,
              stripe_customer_id: customerId,
              stripe_subscription_id: subscription.id,
            });
          }
        }
        break;
      }

      // ═══ ONE-TIME EVENT PURCHASES ═══
      // Direct PaymentIntents (not invoice-based) — used for one-time products
      // like the mastermind events, scoped via metadata.product so this never
      // accidentally fires for an unrelated future PaymentIntent. Both the
      // Nov 2-3 and Nov 20-21 events forward to the same GHL webhook — they're
      // distinguished downstream by the event-specific tag (e.g. for routing
      // to separate tracking sheets), not by separate webhook URLs.
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const MASTERMIND_EVENTS: Record<string, string> = {
          "mastermind-nov-2026": "mastermind-nov-2026",
          "mastermind-nov20-2026": "mastermind-nov20-2026",
        };
        const eventTag = MASTERMIND_EVENTS[paymentIntent.metadata?.product ?? ""];
        if (!eventTag) break;

        const customerId =
          typeof paymentIntent.customer === "string"
            ? paymentIntent.customer
            : paymentIntent.customer?.id ?? null;

        console.log(
          `[stripe] payment_intent.succeeded (${eventTag}): ${paymentIntent.id} customer=${customerId}`,
        );

        const { first_name, last_name } = splitName(
          paymentIntent.metadata?.customer_name,
        );
        const isGuest = paymentIntent.metadata?.guest === "true";

        await forwardToGhl(GHL_EVENT_PURCHASE_WEBHOOK_URL, {
          first_name,
          last_name,
          email: paymentIntent.metadata?.customer_email ?? "",
          phone: paymentIntent.metadata?.customer_phone ?? "",
          company_name: paymentIntent.metadata?.company ?? "",
          trade: paymentIntent.metadata?.trade ?? "",
          guest: paymentIntent.metadata?.guest ?? "false",
          seats: isGuest ? 2 : 1,
          source: "Real American Grit - Mastermind Landing Page",
          tags: isGuest
            ? [eventTag, "mastermind-purchased", "mastermind-plus-guest"]
            : [eventTag, "mastermind-purchased"],
          event_type: "mastermind_purchased",
          stripe_customer_id: customerId ?? "",
          amount_cents: paymentIntent.amount_received,
          amount_dollars: paymentIntent.amount_received / 100,
          currency: paymentIntent.currency,
          product_name: "2-Day Business & Sales Mastermind with Tom Howard",
        });
        break;
      }

      default:
        console.log(`[stripe] unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Webhook handler error:", err);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }
}
