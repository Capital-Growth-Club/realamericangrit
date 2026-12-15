import { NextResponse } from "next/server";
import twilio from "twilio";
import {
  findMemberships,
  getStripe,
  normalizeEmail,
} from "@/lib/cancelMembership";

export const dynamic = "force-dynamic";

// Step 1 of /cancel: make sure there's a live membership on this email, then
// email a 6-digit code. Checking Stripe first means a mistyped email gets told
// right away instead of the cancel silently doing nothing.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: unknown };
  const email = normalizeEmail(body.email);
  if (!email) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  try {
    const memberships = await findMemberships(getStripe(), email);
    if (memberships.length === 0) {
      return NextResponse.json(
        {
          error:
            "We couldn't find an active membership for that email. Double-check it's the email you signed up with, or reach us at info@realamericangrit.com.",
        },
        { status: 404 },
      );
    }
  } catch (err) {
    console.error("[cancel] Stripe lookup failed:", err);
    return NextResponse.json(
      { error: "Something went wrong looking up your membership. Try again." },
      { status: 500 },
    );
  }

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!sid || !token || !serviceSid) {
    return NextResponse.json(
      { error: "Verification service not configured." },
      { status: 500 },
    );
  }

  try {
    await twilio(sid, token)
      .verify.v2.services(serviceSid)
      .verifications.create({ to: email, channel: "email" });
  } catch (err) {
    console.error("[cancel] Twilio email send failed:", err);
    return NextResponse.json(
      { error: "Failed to send the code. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true });
}
