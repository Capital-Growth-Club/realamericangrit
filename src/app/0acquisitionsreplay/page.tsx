"use client";

import { useState } from "react";
import HeroVideo from "@/components/HeroVideo";
import Countdown from "@/components/Countdown";
import DemoBookingModal from "@/components/DemoBookingModal";

const hFont = "font-[family-name:var(--font-bebas)]";

// Replay of The $0 Acquisition live training (Dec 2, 2026). Bunny Stream HLS;
// set REPLAY_VIDEO_MP4 too if you want an mp4 fallback.
const REPLAY_VIDEO =
  "https://vz-e88dba28-7f3.b-cdn.net/a42c422d-980e-4efb-a70e-3e0fdb4f1c38/playlist.m3u8";
const REPLAY_VIDEO_MP4: string | undefined = undefined;

// Replay comes down 10 days after launch (2026-12-03) — end of day Pacific.
const REPLAY_DEADLINE = "2026-12-13T23:59:59-08:00";

export default function AcquisitionReplay() {
  const [expired, setExpired] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const openModal = () => setModalOpen(true);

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
            How To Buy The Competitor Down The Street For Close To{" "}
            <span className="text-[#BF0A30]">$0</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-white/70">
            Stop renting customers with ads and skip years of slow growth
            &mdash; the playbook behind 40+ acquisitions and a $150M-a-year
            home service company.
          </p>

          {expired ? (
            <>
              <p className="mx-auto mt-8 max-w-md text-lg text-white/70">
                This replay is no longer available &mdash; the viewing window
                has closed.
              </p>
              <button
                type="button"
                onClick={openModal}
                className={`${hFont} mt-8 inline-flex h-[64px] items-center justify-center rounded-full bg-[#BF0A30] px-12 text-2xl tracking-[0.04em] text-white shadow-lg shadow-[#BF0A30]/25 transition-colors hover:bg-[#D91C40] active:bg-[#A00928]`}
              >
                Book My Demo Call
              </button>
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
                <HeroVideo
                  src={REPLAY_VIDEO}
                  mp4Fallback={REPLAY_VIDEO_MP4}
                  replayIntervalMs={36000000}
                  showSpeedControl={false}
                />
              </div>

              {/* CTA → book a demo call */}
              <button
                type="button"
                onClick={openModal}
                className={`${hFont} mt-10 inline-flex h-[64px] items-center justify-center rounded-full bg-[#BF0A30] px-12 text-2xl tracking-[0.04em] text-white shadow-lg shadow-[#BF0A30]/25 transition-colors hover:bg-[#D91C40] active:bg-[#A00928]`}
              >
                Book My Demo Call
              </button>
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

      <DemoBookingModal
        contactOnly
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
