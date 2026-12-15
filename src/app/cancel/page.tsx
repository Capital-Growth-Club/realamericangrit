"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, Check, Loader2, ShieldCheck } from "lucide-react";
import { CANCEL_REASONS } from "@/lib/cancelReasons";

const hFont = "font-[family-name:var(--font-bebas)]";

type Step = "email" | "code" | "reason" | "details" | "confirm" | "done";

type Membership = {
  id: string;
  planName: string;
  periodEnd: number | null;
  alreadyCanceling: boolean;
};

function formatDate(unix: number | null) {
  if (!unix) return "the end of your current billing period";
  return new Date(unix * 1000).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function CancelMembership() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Prefill the email from the link (e.g. ?email={{contact.email}} in GHL).
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const fromLink = p.get("email");
    if (fromLink) setEmail(fromLink.trim());
  }, []);

  const selected = memberships.find((m) => m.id === selectedId);
  const cancelable = memberships.filter((m) => !m.alreadyCanceling);

  async function post(url: string, body: object) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Try again.");
    return data;
  }

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await post("/api/cancel/send-code", { email });
      setStep("code");
      if (!e) setNotice("We sent you a new code.");
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = (await post("/api/cancel/verify", { email, code })) as {
        token: string;
        memberships: Membership[];
      };
      setToken(data.token);
      setMemberships(data.memberships);
      const first = data.memberships.find((m) => !m.alreadyCanceling);
      setSelectedId(first?.id ?? "");
      setStep("reason");
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function confirmCancel() {
    setError("");
    setBusy(true);
    try {
      const data = (await post("/api/cancel/confirm", {
        token,
        subscriptionId: selectedId,
        reason,
        details,
      })) as { endsAt: number | null };
      setEndsAt(data.endsAt ?? selected?.periodEnd ?? null);
      setStep("done");
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  const kicker = `${hFont} mb-2 text-sm font-bold uppercase tracking-[0.25em] text-[#BF0A30]`;
  const heading = `${hFont} mb-3 text-4xl font-black leading-[1.02] tracking-[0.03em] sm:text-5xl`;
  const input =
    "w-full rounded-lg border border-white/20 bg-[#06192F] px-4 py-3 text-base text-white placeholder-white/35 outline-none transition-colors focus:border-[#BF0A30] focus:ring-1 focus:ring-[#BF0A30] disabled:opacity-50";
  const primaryBtn = `${hFont} flex h-[56px] w-full items-center justify-center gap-2 rounded-full bg-[#BF0A30] px-8 text-xl tracking-[0.05em] text-white transition-colors hover:bg-[#D91C40] active:bg-[#A00928] disabled:cursor-not-allowed disabled:opacity-50`;
  const backBtn =
    "mb-4 inline-flex items-center gap-1 text-xs text-white/50 transition-colors hover:text-white";

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0B2341] text-white">
      <div className="flex h-1 shrink-0" aria-hidden="true">
        <div className="flex-1 bg-[#BF0A30]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#0B2341]" />
      </div>

      <div className="flex shrink-0 justify-center pt-8 pb-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://assets.cdn.filesafe.space/U33crx49dqSM4lE4OIY2/media/69f26d78fab44d4020b95238.png"
          alt="Real American Grit University"
          className="h-12 w-auto"
        />
      </div>

      <div className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
          {/* ── Email ── */}
          {step === "email" && (
            <form onSubmit={sendCode}>
              <p className={kicker}>Cancel Membership</p>
              <h1 className={heading}>Let&rsquo;s find your membership.</h1>
              <p className="mb-6 text-sm text-white/60">
                Enter the email you signed up with. We&rsquo;ll send a 6-digit
                code to confirm it&rsquo;s you.
              </p>
              <input
                type="email"
                className={input}
                placeholder="Email address"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
              <ErrorBox message={error} />
              <button type="submit" disabled={busy || !email.trim()} className={`${primaryBtn} mt-5`}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "Send My Code"}
              </button>
            </form>
          )}

          {/* ── Code ── */}
          {step === "code" && (
            <form onSubmit={verifyCode}>
              <button type="button" className={backBtn} onClick={() => { setStep("email"); setCode(""); setError(""); }}>
                <ArrowLeft className="h-3.5 w-3.5" /> Use a different email
              </button>
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#BF0A30]/15">
                <ShieldCheck className="h-7 w-7 text-[#BF0A30]" />
              </div>
              <h1 className={`${heading} text-center`}>Check your email</h1>
              <p className="mb-6 text-center text-sm text-white/60">
                We sent a code to <span className="font-medium text-white">{email}</span>.
                Enter it below.
              </p>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="••••••"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                disabled={busy}
                className={`${hFont} h-16 w-full rounded-lg border-2 border-white/15 bg-[#06192F] px-4 text-center text-3xl font-bold tracking-[0.5em] text-white outline-none focus:border-[#BF0A30] disabled:opacity-50`}
              />
              <ErrorBox message={error} />
              {notice && <p className="mt-3 text-center text-sm text-white/60">{notice}</p>}
              <button type="submit" disabled={busy || code.length !== 6} className={`${primaryBtn} mt-5`}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "Continue"}
              </button>
              <button
                type="button"
                onClick={() => sendCode()}
                disabled={busy}
                className="mt-4 w-full text-center text-xs text-white/50 hover:text-white"
              >
                Didn&rsquo;t get it? Resend the code
              </button>
            </form>
          )}

          {/* ── Reason ── */}
          {step === "reason" &&
            (cancelable.length === 0 ? (
              <div>
                <p className={kicker}>Already Canceled</p>
                <h1 className={heading}>You&rsquo;re all set.</h1>
                <p className="text-sm text-white/60">
                  Your membership is already set to end on{" "}
                  <span className="font-medium text-white">
                    {formatDate(memberships[0]?.periodEnd ?? null)}
                  </span>
                  . You won&rsquo;t be charged again. Questions? Reach us at{" "}
                  <a href="mailto:info@realamericangrit.com" className="text-[#ff6b81] underline">
                    info@realamericangrit.com
                  </a>
                  .
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (reason && selectedId) setStep("details");
                }}
              >
                <p className={kicker}>Step 1 of 2</p>
                <h1 className={heading}>Why are you canceling?</h1>
                <p className="mb-5 text-sm text-white/60">Pick the one that fits best.</p>

                {cancelable.length > 1 && (
                  <div className="mb-5 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-[0.15em] text-white/50">
                      Which membership?
                    </p>
                    {cancelable.map((m) => (
                      <Choice
                        key={m.id}
                        name="membership"
                        checked={selectedId === m.id}
                        onChange={() => setSelectedId(m.id)}
                        label={m.planName}
                      />
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  {CANCEL_REASONS.map((r) => (
                    <Choice
                      key={r.label}
                      name="reason"
                      checked={reason === r.label}
                      onChange={() => setReason(r.label)}
                      label={r.label}
                    />
                  ))}
                </div>
                <button type="submit" disabled={!reason || !selectedId} className={`${primaryBtn} mt-6`}>
                  Continue
                </button>
              </form>
            ))}

          {/* ── Details ── */}
          {step === "details" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep("confirm");
              }}
            >
              <button type="button" className={backBtn} onClick={() => setStep("reason")}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
              <p className={kicker}>Step 2 of 2</p>
              <h1 className={heading}>Care to give more details about your cancellation?</h1>
              <p className="mb-5 text-sm text-white/60">
                We&rsquo;re always looking to improve, and this feedback really
                helps us do so.
              </p>
              <textarea
                rows={5}
                maxLength={2000}
                className={`${input} resize-none`}
                placeholder="Optional"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
              <button type="submit" className={`${primaryBtn} mt-5`}>
                Continue
              </button>
            </form>
          )}

          {/* ── Confirm ── */}
          {step === "confirm" && selected && (
            <div>
              <button type="button" className={backBtn} onClick={() => setStep("details")} disabled={busy}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
              <p className={kicker}>Last Step</p>
              <h1 className={heading}>Confirm your cancellation</h1>
              <div className="mb-5 rounded-xl border-l-[3px] border-[#BF0A30] bg-[#06192F] px-5 py-4">
                <p className="font-semibold text-white">{selected.planName}</p>
                <p className="mt-1 text-sm text-white/60">
                  You won&rsquo;t be charged again. You keep access until{" "}
                  <span className="text-white">{formatDate(selected.periodEnd)}</span>.
                </p>
              </div>
              <ErrorBox message={error} />
              <button type="button" onClick={confirmCancel} disabled={busy} className={`${primaryBtn} mt-2`}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "Cancel My Membership"}
              </button>
              <a
                href="https://www.realamericangrit.com"
                className="mt-4 block text-center text-xs text-white/50 hover:text-white"
              >
                Never mind, keep my membership
              </a>
            </div>
          )}

          {/* ── Done ── */}
          {step === "done" && (
            <div className="text-center">
              <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[#BF0A30]">
                <Check className="h-8 w-8 text-white" strokeWidth={3} />
              </div>
              <p className={kicker}>Membership Canceled</p>
              <h1 className={heading}>We&rsquo;re sorry to see you go.</h1>
              <p className="text-sm text-white/60">
                Your membership won&rsquo;t renew, and you won&rsquo;t be charged
                again. You keep access until{" "}
                <span className="text-white">{formatDate(endsAt)}</span>.
                We&rsquo;ve sent a confirmation to your email.
              </p>
              <p className="mt-6 text-xs text-white/45">
                Thank you for the feedback. Questions? Reach us at{" "}
                <a href="mailto:info@realamericangrit.com" className="text-[#ff6b81] underline">
                  info@realamericangrit.com
                </a>
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex h-1 shrink-0" aria-hidden="true">
        <div className="flex-1 bg-[#BF0A30]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#0B2341]" />
      </div>
    </div>
  );
}

function Choice({
  name,
  label,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 text-[15px] transition-colors ${
        checked
          ? "border-[#BF0A30] bg-[#BF0A30]/10 text-white"
          : "border-white/15 bg-[#06192F] text-white/80 hover:border-white/30"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
          checked ? "border-[#BF0A30]" : "border-white/30"
        }`}
      >
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-[#BF0A30]" />}
      </span>
      {label}
    </label>
  );
}

function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#BF0A30]/30 bg-[#BF0A30]/15 p-3">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BF0A30]" />
      <p className="text-sm text-[#FFB3C0]">{message}</p>
    </div>
  );
}
