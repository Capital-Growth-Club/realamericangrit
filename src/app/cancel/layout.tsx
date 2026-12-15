import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cancel Your Membership",
  description: "Manage or cancel your Real American Grit University membership.",
  robots: { index: false, follow: false },
};

export default function CancelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
