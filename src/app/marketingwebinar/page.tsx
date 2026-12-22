import type { Metadata } from "next";
import { Check, CalendarDays, Clock, ArrowDown } from "lucide-react";
import WebinarRegisterFormAcquisition from "@/components/WebinarRegisterFormAcquisition";
import { MARKETING_WEBINAR as W } from "@/lib/marketingWebinar";

const hFont = "font-[family-name:var(--font-bebas)]";

const SHARE_TITLE = "Free HVAC Marketing Webinar";
const SHARE_DESCRIPTION =
  "Steal the exact campaigns that grew Lee's Air from $1.6M to over $150M a year — a free live training for HVAC owners. Register free.";

export const metadata: Metadata = {
  title: { absolute: `${SHARE_TITLE} | Real American Grit University` },
  description: SHARE_DESCRIPTION,
  robots: { index: false, follow: false },
  openGraph: {
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    url: `https://www.realamericangrit.com${W.path}`,
    siteName: "Real American Grit University",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/og-bundle.jpg",
        width: 1500,
        height: 788,
        alt: "Free HVAC Marketing Webinar — Real American Grit University",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    images: ["/og-bundle.jpg"],
  },
};

type Point = { title: string; detail: string };

const CAMPAIGN_POINTS: Point[] = [
  {
    title: "The Top Campaigns That Actually Built $150M+",
    detail:
      "See the exact campaigns we found to consistently work growing Lee's Air from $1.6M to over $150M a year, including the top campaigns we've run over the last five years. Nothing held back.",
  },
  {
    title: "Steal Them The Moment You Know Them",
    detail:
      "Not theory and not one shiny method some coach is trying to sell you. Real campaigns we actually ran, handed straight to you so you can deploy them in your HVAC shop right away.",
  },
  {
    title: "Why Google Spend Keeps Rising While Returns Shrink",
    detail:
      "See why pouring more money into the same crowded channels stops paying back, and where your marketing dollars actually go further in 2027.",
  },
  {
    title: "Outmarket Bigger Shops Without Outspending Them",
    detail:
      "You don't beat bigger competitors by matching them dollar for dollar. You beat them by putting your budget into campaigns that actually book jobs.",
  },
  {
    title: "Know If It'll Work In Your Market Before You Spend A Dollar",
    detail:
      "Once you see why these campaigns worked for us, you'll know how to test them in your own area without gambling your budget.",
  },
];

const SEASON_POINTS: Point[] = [
  {
    title: "What Works When The Phones Slow Down",
    detail:
      "Slow months need a completely different game plan than peak season. See what to run when demand drops so your techs stay busy and your cash isn't wasted.",
  },
  {
    title: "Win The Shoulder Seasons Instead Of Starving Through Them",
    detail:
      "Stop running the same generic ads 12 months a year. Build your marketing around HVAC seasonality so you stay booked when everyone else panics.",
  },
  {
    title: "What Works When Demand Spikes",
    detail:
      "When the phones are already ringing, see how to make your marketing multiply profit instead of just adding cost.",
  },
  {
    title: "Cut Through 2027 Agency & Guru Noise",
    detail:
      "Every agency is pitching a different shiny tactic. Walk away knowing what is actually worth funding this year and what to cut immediately.",
  },
  {
    title: "Hold Every Dollar And Agency Accountable",
    detail:
      "Stop judging marketing by vanity clicks or cheap leads. See what actually matters so you can tell fast whether a campaign is putting money in your pocket.",
  },
];

function Bullets({ points }: { points: Point[] }) {
  return (
    <ul className="space-y-5">
      {points.map((p) => (
        <li key={p.title} className="flex items-start gap-3.5">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#BF0A30]">
            <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
          </span>
          <div>
            <p className="text-[1.08rem] font-bold leading-snug text-[#0B2341]">
              {p.title}
            </p>
            <p className="mt-1 text-[0.95rem] leading-relaxed text-slate-600">
              {p.detail}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function MarketingWebinar() {
  return (
    <div className="min-h-[100dvh] bg-white text-[#0B2341]">
      {/* Top tricolor */}
      <div className="flex h-1" aria-hidden="true">
        <div className="flex-1 bg-[#BF0A30]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#0B2341]" />
      </div>

      {/* ── HERO / REGISTER ── */}
      <section
        id="register"
        className="relative overflow-hidden scroll-mt-4 bg-gradient-to-b from-[#F4F7FB] to-white px-5 pb-16 pt-12 sm:pt-16"
      >
        <div className="relative mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#BF0A30]/25 bg-[#BF0A30]/[0.08] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#BF0A30]">
            <ArrowDown className="h-3.5 w-3.5" />
            Free HVAC Marketing Webinar
            <ArrowDown className="h-3.5 w-3.5" />
          </p>
          <h1
            className={`${hFont} mx-auto mt-5 max-w-2xl text-5xl font-black leading-[0.95] tracking-[0.04em] text-[#0B2341] sm:text-6xl md:text-7xl`}
          >
            Register Free To Steal The Marketing Campaigns That Built A{" "}
            <span className="whitespace-nowrap">$150M-A-Year</span> HVAC Shop
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-slate-600 sm:text-xl">
            A free live training for HVAC owners — the exact campaigns
            that grew Lee&apos;s Air from $1.6M to over $150M a year, and how to
            run them in your market.
          </p>

          {/* date/time chips */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-600">
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#BF0A30]" />
              {W.dayLong}
            </span>
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#BF0A30]" />
              {W.time}
            </span>
          </div>

          {/* the form is the hero */}
          <div className="mx-auto mt-8 max-w-md">
            <WebinarRegisterFormAcquisition
              thanksUrl={`${W.path}/thanks`}
              registerEndpoint="/api/register-marketing-webinar"
              dateLabel={W.dayShort}
            />
          </div>
        </div>
      </section>

      {/* ── THE CAMPAIGNS ── */}
      <section className="border-t border-slate-100 bg-white px-5 py-14 sm:py-20">
        <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2">
          <div className="flex justify-center md:justify-start">
            <img
              src="/marketing-playbook.webp"
              alt="Marketing Playbook"
              width={1000}
              height={1000}
              loading="lazy"
              className="w-full max-w-[340px]"
            />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#BF0A30]">
              What We&apos;ll Cover: The Campaigns
            </p>
            <h2
              className={`${hFont} mt-2 text-4xl font-black tracking-[0.04em] text-[#0B2341] sm:text-5xl`}
            >
              Steal The Marketing Campaigns That Built Lee&apos;s Air
            </h2>
            <div className="mt-6">
              <Bullets points={CAMPAIGN_POINTS} />
            </div>
          </div>
        </div>
      </section>

      {/* ── SEASONALITY & BUDGET ── */}
      <section className="border-t border-slate-100 bg-[#F6F8FB] px-5 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#BF0A30]">
            What We&apos;ll Cover: Seasonality &amp; Budget
          </p>
          <h2
            className={`${hFont} mt-2 text-4xl font-black tracking-[0.04em] text-[#0B2341] sm:text-5xl`}
          >
            Seasonality, Budget &amp; Stopping Agency BS
          </h2>
          <div className="mt-6">
            <Bullets points={SEASON_POINTS} />
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section className="border-t border-slate-100 bg-white px-5 py-16 text-center sm:py-20">
        <div className="mx-auto max-w-xl">
          <h2
            className={`${hFont} text-4xl font-black leading-none tracking-[0.04em] text-[#0B2341] sm:text-5xl`}
          >
            Stop Guessing. Start Running Campaigns That Book Jobs.
          </h2>
          <p className="mt-4 text-slate-600">
            Join us live on {W.dayLong} at {W.time}. It&apos;s free — but seats
            are limited.
          </p>
          <a
            href="#register"
            className={`${hFont} mt-7 inline-flex h-[62px] items-center justify-center rounded-full bg-[#BF0A30] px-10 text-2xl tracking-[0.04em] text-white shadow-lg shadow-[#BF0A30]/20 transition-colors hover:bg-[#D91C40] active:bg-[#A00928]`}
          >
            Register For The Live Event
          </a>
        </div>
      </section>

      {/* Bottom tricolor */}
      <div className="flex h-1" aria-hidden="true">
        <div className="flex-1 bg-[#BF0A30]" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-[#0B2341]" />
      </div>
    </div>
  );
}
