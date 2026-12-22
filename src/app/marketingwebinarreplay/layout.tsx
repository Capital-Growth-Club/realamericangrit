import type { Metadata } from "next";

const DESCRIPTION =
  "Watch the full replay of the free HVAC marketing training — the exact campaigns that grew Lee's Air from $1.6M to over $150M a year.";

export const metadata: Metadata = {
  title: "HVAC Marketing Webinar — Training Replay",
  description: DESCRIPTION,
  openGraph: {
    title: "HVAC Marketing Webinar — Live Training Replay | Real American Grit University",
    description: DESCRIPTION,
    url: "https://www.realamericangrit.com/marketingwebinarreplay",
    siteName: "Real American Grit University",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/og-bundle.jpg",
        width: 1500,
        height: 788,
        alt: "HVAC Marketing Webinar Live Training Replay — Real American Grit University",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "HVAC Marketing Webinar — Live Training Replay",
    description: DESCRIPTION,
    images: ["/og-bundle.jpg"],
  },
};

export default function MarketingReplayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
