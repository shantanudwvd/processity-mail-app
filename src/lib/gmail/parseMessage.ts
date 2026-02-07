import type { gmail_v1 } from "googleapis";

export type MessageHeaderName =
  | "From"
  | "To"
  | "Cc"
  | "Bcc"
  | "Subject"
  | "Date"
  | "Message-ID"
  | "In-Reply-To"
  | "References";

export type MessageSummary = {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  snippet: string;
  internalDateMs: number;
  labelIds: string[];
  isUnread: boolean;
};

export type MessageDetail = MessageSummary & {
  textPlain: string | null;
  textHtml: string | null;
  messageId: string | null;
  references: string | null;
};

function normalizeBase64Url(data: string): string {
  const base64 = data.replaceAll("-", "+").replaceAll("_", "/");
  const padLength = (4 - (base64.length % 4)) % 4;
  return base64 + "=".repeat(padLength);
}

function decodeBase64UrlToUtf8(data: string): string {
  const normalized = normalizeBase64Url(data);
  return Buffer.from(normalized, "base64").toString("utf8");
}

function getHeader(
  headers: gmail_v1.Schema$MessagePartHeader[] | undefined,
  name: MessageHeaderName,
): string | null {
  if (!headers?.length) return null;
  const found = headers.find((h) => h.name?.toLowerCase() === name.toLowerCase());
  return found?.value ?? null;
}

export function parseMessageSummary(
  message: gmail_v1.Schema$Message,
): MessageSummary {
  const id = message.id ?? "";
  const threadId = message.threadId ?? "";
  const headers = message.payload?.headers ?? [];

  const from = getHeader(headers, "From") ?? "";
  const to = getHeader(headers, "To") ?? "";
  const subject = getHeader(headers, "Subject") ?? "";
  const date = getHeader(headers, "Date") ?? "";

  const internalDateMs = message.internalDate
    ? Number(message.internalDate)
    : Date.now();

  const labelIds = (message.labelIds ?? []).filter(
    (x): x is string => typeof x === "string",
  );
  const isUnread = labelIds.includes("UNREAD");

  return {
    id,
    threadId,
    from,
    to,
    subject,
    date,
    snippet: message.snippet ?? "",
    internalDateMs,
    labelIds,
    isUnread,
  };
}

function walkParts(
  part: gmail_v1.Schema$MessagePart | undefined,
  out: { textPlain: string | null; textHtml: string | null },
) {
  if (!part) return;

  const mime = part.mimeType ?? "";
  const data = part.body?.data;

  if (data && mime.startsWith("text/plain") && out.textPlain == null) {
    out.textPlain = decodeBase64UrlToUtf8(data);
  }

  if (data && mime.startsWith("text/html") && out.textHtml == null) {
    out.textHtml = decodeBase64UrlToUtf8(data);
  }

  for (const p of part.parts ?? []) walkParts(p, out);
}

export function parseMessageDetail(
  message: gmail_v1.Schema$Message,
): MessageDetail {
  const summary = parseMessageSummary(message);
  const headers = message.payload?.headers ?? [];

  const out = { textPlain: null as string | null, textHtml: null as string | null };
  walkParts(message.payload, out);

  return {
    ...summary,
    textPlain: out.textPlain,
    textHtml: out.textHtml,
    messageId: getHeader(headers, "Message-ID"),
    references: getHeader(headers, "References"),
  };
}

