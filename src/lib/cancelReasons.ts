// Reasons shown on /cancel, in order. `feedback` is Stripe's built-in reason
// code, so each reason also shows up in Stripe's own cancellation reports.
// Plain data only — imported by both the page and the API.
export const CANCEL_REASONS = [
  { label: "Too expensive", feedback: "too_expensive" },
  { label: "Not using it enough", feedback: "unused" },
  { label: "Didn't get the results I expected", feedback: "low_quality" },
  { label: "Business changes (sold, slowed down, etc.)", feedback: "other" },
  { label: "Something else", feedback: "other" },
] as const;
