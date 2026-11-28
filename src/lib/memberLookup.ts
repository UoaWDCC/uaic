import type { Where } from "payload";

/** Trimmed string, or undefined for blank values (and the old "-1" form default). */
export function cleanIdentifier(value: unknown): string | undefined {
  const cleaned = value == null ? "" : String(value).trim();
  return cleaned && cleaned !== "-1" ? cleaned : undefined;
}

/** Emails are case-insensitive in practice, so store and compare them lowercased. */
export function normaliseEmail(value: unknown): string | undefined {
  return cleanIdentifier(value)?.toLowerCase();
}

/**
 * The lowercase form, plus the original casing if it differs, so rows saved before
 * this fix (in their original casing) still match.
 */
function caseVariants(value: string | undefined): string[] {
  if (!value) return [];
  const lower = value.toLowerCase();
  return lower === value ? [value] : [lower, value];
}

/**
 * "Does this member already exist?" query. Blank identifiers are left out, because
 * non-UoA members have no UPI or student ID and would otherwise collide with each other.
 * Email and UPI are matched case-insensitively (see caseVariants).
 * Returns null when there is nothing to match on.
 */
export function memberIdentityWhere(ids: {
  email?: unknown;
  upi?: unknown;
  studentId?: unknown;
}): Where | null {
  const email = cleanIdentifier(ids.email);
  const upi = cleanIdentifier(ids.upi);
  const studentId = cleanIdentifier(ids.studentId);

  const or: Where[] = [];
  for (const value of caseVariants(email)) or.push({ email: { equals: value } });
  for (const value of caseVariants(upi)) or.push({ upi: { equals: value } });
  if (studentId) or.push({ studentId: { equals: studentId } });

  return or.length > 0 ? { or } : null;
}
