import type { Metadata } from "next";

const TITLE = "Cancel Your Membership | Real American Grit University";
const DESCRIPTION =
  "Cancel your Real American Grit University membership. Enter the email you log in with — you keep access until the end of your billing period.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: { index: false, follow: false },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "https://www.realamericangrit.com/cancel",
    siteName: "Real American Grit University",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/Social Sharing Images.png",
        width: 1920,
        height: 1080,
        alt: "Real American Grit University — Cancel Your Membership",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/Social Sharing Images.png"],
  },
};

export default function CancelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
