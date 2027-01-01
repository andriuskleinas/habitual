/** Reasons offered when reporting. Values match the CHECK on `reports.reason`. */
export const REPORT_REASONS = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "hate", label: "Hate speech" },
  { value: "sexual", label: "Sexual content" },
  { value: "self_harm", label: "Self-harm or violence" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export function isReportReason(value: unknown): value is ReportReason {
  return REPORT_REASONS.some((r) => r.value === value);
}

/** What is being reported or blocked: one reaction, or a whole challenge. */
export type ModerationTarget = {
  reactionId?: string;
  challengeId?: string;
  /** Invite token, when the viewer got here by link. */
  token?: string;
};

/** Every row in `my_blocks()`. */
export type BlockedPerson = { user_id: string; name: string; created_at: string };
