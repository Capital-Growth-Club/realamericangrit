import type { Metadata } from "next";

const DESCRIPTION =
  "Watch the full replay of The $0 Acquisition — how you can buy the competitor down the street for close to $0, from the owner behind a $150M-a-year home service company.";

export const metadata: Metadata = {
  title: "The $0 Acquisition — Training Replay",
  description: DESCRIPTION,
  openGraph: {
    title: "The $0 Acquisition — Live Training Replay | Real American Grit University",
    description: DESCRIPTION,
    url: "https://www.realamericangrit.com/0acquisitionsreplay",
    siteName: "Real American Grit University",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/og-bundle.jpg",
        width: 1500,
        height: 788,
        alt: "The $0 Acquisition Live Training Replay — Real American Grit University",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "The $0 Acquisition — Live Training Replay",
    description: DESCRIPTION,
    images: ["/og-bundle.jpg"],
  },
};

export default function AcquisitionReplayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
