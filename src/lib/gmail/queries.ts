export type Mailbox = "inbox" | "sent";

export type MailFilters = {
  mailbox: Mailbox;
  from?: string;
  keyword?: string;
  unreadOnly?: boolean;
  /** Preferred, if present */
  newerThanDays?: number;
  /** YYYY-MM-DD */
  after?: string;
  /** YYYY-MM-DD */
  before?: string;
};

function quoteIfNeeded(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/\s/.test(trimmed)) return `"${trimmed.replaceAll('"', '\\"')}"`;
  return trimmed;
}

function toGmailDate(dateIso: string): string {
  // Gmail search supports YYYY/MM/DD.
  // Accept YYYY-MM-DD and convert.
  const [y, m, d] = dateIso.split("-");
  if (!y || !m || !d) return dateIso;
  return `${y}/${m}/${d}`;
}

export function buildGmailQuery(filters: MailFilters): string {
  const parts: string[] = [];

  parts.push(filters.mailbox === "sent" ? "in:sent" : "in:inbox");

  if (filters.unreadOnly) parts.push("is:unread");

  if (filters.from) {
    const from = quoteIfNeeded(filters.from);
    if (from) parts.push(`from:${from}`);
  }

  if (filters.newerThanDays && filters.newerThanDays > 0) {
    parts.push(`newer_than:${Math.floor(filters.newerThanDays)}d`);
  } else {
    if (filters.after) parts.push(`after:${toGmailDate(filters.after)}`);
    if (filters.before) parts.push(`before:${toGmailDate(filters.before)}`);
  }

  if (filters.keyword) {
    const kw = quoteIfNeeded(filters.keyword);
    if (kw) parts.push(kw);
  }

  return parts.join(" ").trim();
}

