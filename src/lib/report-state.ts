export function reportState(statuses: (string | undefined)[]) {
  if (statuses.length === 3 && statuses.every((s) => s === "COMPLETED")) return "APPROVED";
  if (statuses.includes("REJECTED")) return "REJECTED";
  if (statuses.includes("FORWARDED_TO_ADMIN")) return "ADMIN_REVIEW";
  if (statuses.includes("FORWARDED_TO_STATE")) return "STATE_LEADER_REVIEW";
  if (statuses.includes("SUBMITTED")) return "SUBMITTED";
  return "DRAFT";
}
