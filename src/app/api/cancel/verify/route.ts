import { NextResponse } from "next/server";
import twilio from "twilio";
import {
  findMemberships,
  getStripe,
  normalizeEmail,
  signCancelToken,
} from "@/lib/cancelMembership";

export const dynamic = "force-dynamic";

// Step 2 of /cancel: check the emailed code. On success, return a short-lived
// token for the cancel request plus the memberships we'd be canceling.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    email?: unknown;
    code?: unknown;
  };
  const email = normalizeEmail(body.email);
  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (!email || !/^\d{4,10}$/.test(code)) {
    return NextResponse.json(
      { error: "Enter the code from your email." },
      { status: 400 },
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
    const check = await twilio(sid, token)
      .verify.v2.services(serviceSid)
      .verificationChecks.create({ to: email, code });
    if (check.status !== "approved") {
      return NextResponse.json(
        { error: "That code is wrong or expired. Try again or resend it." },
        { status: 400 },
      );
    }
  } catch (err) {
    console.error("[cancel] Twilio check failed:", err);
    return NextResponse.json(
      { error: "That code is wrong or expired. Try again or resend it." },
      { status: 400 },
    );
  }

  try {
    const memberships = await findMemberships(getStripe(), email);
    return NextResponse.json({
      token: signCancelToken(email),
      memberships: memberships.map((m) => ({
        id: m.id,
        planName: m.planName,
        periodEnd: m.periodEnd,
        alreadyCanceling: m.alreadyCanceling,
      })),
    });
  } catch (err) {
    console.error("[cancel] Stripe lookup failed:", err);
    return NextResponse.json(
      { error: "Something went wrong looking up your membership. Try again." },
      { status: 500 },
    );
  }
}
