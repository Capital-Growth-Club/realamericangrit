import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Posted AFTER the phone is verified (front-end calls this once
// /api/check-phone-verification approves the code). This is the CONFIRMED
// registration — the event GHL keys off to send the calendar invite and the
// pre-event emails.
const GHL_WEBINAR_WEBHOOK =
  "https://services.leadconnectorhq.com/hooks/U33crx49dqSM4lE4OIY2/webhook-trigger/c80c3559-c9a9-4f45-8d14-7758119580c6";

// $2M+ is the stated qualified floor — below this, the registrant still gets
// the replay but is excluded from sales follow-up and retargeting.
const QUALIFIED_REVENUE_BANDS = new Set(["$2M-$5M", "$5M-$10M", "$10M+"]);

export async function POST(request: Request) {
  const body = (await request.json()) as {
    phone?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    trade?: string;
    role?: string;
    revenueBand?: string;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_term?: string;
    utm_content?: string;
    fbclid?: string;
    gclid?: string;
  };

  const revenueBand = body.revenueBand?.trim() ?? "";
  const role = body.role?.trim() ?? "";
  const isOwnerOrPartner = role === "Owner" || role === "Partner";
  const qualified = isOwnerOrPartner && QUALIFIED_REVENUE_BANDS.has(revenueBand);

  const tags = ["marketing-webinar", "webinar-registered"];
  tags.push(qualified ? "marketing-webinar-qualified" : "marketing-webinar-unqualified");

  if (!GHL_WEBINAR_WEBHOOK) {
    console.warn("[marketing-webinar] GHL_WEBINAR_WEBHOOK not set — skipping forward.");
    return NextResponse.json({ success: true, forwarded: false });
  }

  try {
    await fetch(GHL_WEBINAR_WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        first_name: body.firstName?.trim() ?? "",
        last_name: body.lastName?.trim() ?? "",
        email: body.email?.trim() ?? "",
        phone: body.phone?.trim() ?? "",
        trade: body.trade?.trim() ?? "",
        role,
        revenue_band: revenueBand,
        qualified,
        phone_verified: true,
        tags,
        source: "Real American Grit - Marketing Webinar",
        event_type: "webinar_registered",
        utm_source: body.utm_source ?? "",
        utm_medium: body.utm_medium ?? "",
        utm_campaign: body.utm_campaign ?? "",
        utm_term: body.utm_term ?? "",
        utm_content: body.utm_content ?? "",
        fbclid: body.fbclid ?? "",
        gclid: body.gclid ?? "",
      }),
    });
  } catch (err) {
    console.error("[marketing-webinar] GHL register-forward failed:", err);
    // Don't block the thank-you redirect on a webhook hiccup.
    return NextResponse.json({ success: true, forwarded: false });
  }

  return NextResponse.json({ success: true, forwarded: true });
}
