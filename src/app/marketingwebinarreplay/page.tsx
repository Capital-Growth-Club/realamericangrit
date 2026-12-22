"use client";

import { useEffect, useState } from "react";
import HeroVideo from "@/components/HeroVideo";
import Countdown from "@/components/Countdown";

const hFont = "font-[family-name:var(--font-bebas)]";

// Replay of the HVAC marketing live training (Jan 20, 2027). Bunny Stream HLS;
// set REPLAY_VIDEO_MP4 too if you want an mp4 fallback.
// TODO: paste the Bunny playlist.m3u8 URL once the recording is uploaded.
const REPLAY_VIDEO = "";
const REPLAY_VIDEO_MP4: string | undefined = undefined;

// Replay comes down 10 days after launch (2027-01-21) — end of day Pacific.
const REPLAY_DEADLINE = "2027-01-31T23:59:59-08:00";

// CTA goes to the webinar booking page, tagged so bookings from this replay
// page show up separately from the live-chat link.
const BOOK_CALL_URL = "https://www.realamericangrit.com/bookcallacquisitionsweb";
const BOOK_CALL_UTMS = {
  utm_source: "webinar",
  utm_medium: "replay",
  utm_campaign: "2027-marketing-webinar",
  utm_content: "replay-page",
};
// Contact details the replay emails append; passed on so the booking form
// is prefilled.
const PASSTHROUGH = ["name", "first_name", "last_name", "email", "phone", "company"];

function buildBookCallHref(search: string) {
  const incoming = new URLSearchParams(search);
  const out = new URLSearchParams(BOOK_CALL_UTMS);
  for (const key of PASSTHROUGH) {
    const v = incoming.get(key)?.trim();
    if (v) out.set(key, v);
  }
  return `${BOOK_CALL_URL}?${out.toString()}`;
}

export default function MarketingReplay() {
  const [expired, setExpired] = useState(false);
  const [bookHref, setBookHref] = useState(() =>
    buildBookCallHref(""),
  );

  useEffect(() => {
    setBookHref(buildBookCallHref(window.location.search));
  }, []);

  const ctaClass = `${hFont} inline-flex h-[64px] items-center justify-center rounded-full bg-[#BF0A30] px-12 text-2xl tracking-[0.04em] text-white shadow-lg shadow-[#BF0A30]/25 transition-colors hover:bg-[#D91C40] active:bg-[#A00928]`;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0B2341] text-white">
      {/* Top tricolor */}
      <div className="flex h-1 shrink-0" aria-hidden="true">
        <div className="flex-1 bg-[#BF0A30]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#0B2341]" />
      </div>

      {/* Logo */}
      <div className="flex shrink-0 justify-center pt-8 pb-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://assets.cdn.filesafe.space/U33crx49dqSM4lE4OIY2/media/69f26d78fab44d4020b95238.png"
          alt="Real American Grit University"
          className="h-12 w-auto"
        />
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-5">
        <div
          className="pointer-events-none absolute left-1/2 top-[8%] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[#BF0A30]/[0.07] blur-[150px]"
          aria-hidden="true"
        />

        <div className="relative mx-auto w-full max-w-3xl py-12 text-center sm:py-16">
          <p
            className={`${hFont} mb-3 text-xs font-bold uppercase tracking-[0.22em] text-[#BF0A30]`}
          >
            Full Replay
          </p>

          <h1
            className={`${hFont} mx-auto max-w-2xl text-4xl font-black leading-[0.98] tracking-[0.04em] sm:text-5xl md:text-6xl`}
          >
            Steal The Marketing Campaigns That Built A{" "}
            <span className="whitespace-nowrap text-[#BF0A30]">
              $150M-A-Year
            </span>{" "}
            HVAC Shop
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-white/70">
            The exact campaigns that grew Lee&apos;s Air from $1.6M to over
            $150M a year &mdash; and how to run them in your market.
          </p>

          {expired ? (
            <>
              <p className="mx-auto mt-8 max-w-md text-lg text-white/70">
                This replay is no longer available &mdash; the viewing window
                has closed.
              </p>
              <a href={bookHref} className={`${ctaClass} mt-8`}>
                Book My Demo Call
              </a>
            </>
          ) : (
            <>
              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.1em] text-white/50">
                This replay comes down in
              </p>
              <Countdown
                deadline={REPLAY_DEADLINE}
                onExpire={() => setExpired(true)}
                className="mt-2"
              />

              {/* Replay video */}
              <div className="mt-9">
                {REPLAY_VIDEO ? (
                  <HeroVideo
                    src={REPLAY_VIDEO}
                    mp4Fallback={REPLAY_VIDEO_MP4}
                    replayIntervalMs={36000000}
                    showSpeedControl={false}
                  />
                ) : (
                  <div className="flex aspect-video w-full items-center justify-center rounded-2xl border border-white/10 bg-black/30 px-6 text-white/60">
                    The replay will be posted here right after the live
                    training.
                  </div>
                )}
              </div>

              {/* CTA → book a demo call */}
              <a href={bookHref} className={`${ctaClass} mt-10`}>
                Book My Demo Call
              </a>
            </>
          )}
        </div>
      </div>

      {/* Bottom tricolor */}
      <div className="flex h-1 shrink-0" aria-hidden="true">
        <div className="flex-1 bg-[#BF0A30]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#0B2341]" />
      </div>
    </div>
  );
}
