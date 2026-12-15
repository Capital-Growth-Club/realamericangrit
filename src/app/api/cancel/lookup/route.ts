import { NextResponse } from "next/server";
import {
  findMemberships,
  getStripe,
  normalizeEmail,
  signCancelToken,
} from "@/lib/cancelMembership";

export const dynamic = "force-dynamic";

// Step 1 of /cancel: find the live membership(s) on this email in Stripe.
// A mistyped email gets told right away instead of the cancel silently doing
// nothing. Returns a short-lived token tying the cancel request to this email.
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
            "We couldn't find an active membership for that email. Double-check it's the email you signed up with and use to log in to Real American Grit, or reach us at info@realamericangrit.com.",
        },
        { status: 404 },
      );
    }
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
