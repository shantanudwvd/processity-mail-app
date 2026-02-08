"use client";

import type { Mailbox } from "@/lib/gmail/queries";
import type { MessageDetail, MessageSummary } from "@/lib/gmail/parseMessage";

export type ListMessagesResponse = {
  q: string;
  mailbox: Mailbox;
  messages: MessageSummary[];
  nextPageToken: string | null;
};

export async function listMessages(params: {
  mailbox: Mailbox;
  from?: string;
  keyword?: string;
  unreadOnly?: boolean;
  newerThanDays?: number;
  after?: string;
  before?: string;
  pageToken?: string | null;
}): Promise<ListMessagesResponse> {
  const sp = new URLSearchParams();
  sp.set("mailbox", params.mailbox);

  if (params.from) sp.set("from", params.from);
  if (params.keyword) sp.set("keyword", params.keyword);
  if (params.unreadOnly) sp.set("unreadOnly", "true");

  if (params.newerThanDays && params.newerThanDays > 0) {
    sp.set("newerThanDays", String(params.newerThanDays));
  }

  if (params.after) sp.set("after", params.after);
  if (params.before) sp.set("before", params.before);
  if (params.pageToken) sp.set("pageToken", params.pageToken);

  const res = await fetch(`/api/mail/messages?${sp.toString()}`, {
    method: "GET",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || "Failed to load messages");
  }

  return (await res.json()) as ListMessagesResponse;
}

export async function getMessageDetail(id: string): Promise<MessageDetail> {
  const res = await fetch(`/api/mail/message?id=${encodeURIComponent(id)}`, {
    method: "GET",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || "Failed to load message");
  }
  const json = (await res.json()) as { message: MessageDetail };
  return json.message;
}

export type ThreadDetailResponse = {
  threadId: string;
  messages: MessageDetail[];
};

export async function getThreadDetail(id: string): Promise<ThreadDetailResponse> {
  const res = await fetch(`/api/mail/thread?id=${encodeURIComponent(id)}`, {
    method: "GET",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || "Failed to load thread");
  }
  return (await res.json()) as ThreadDetailResponse;
}

export async function sendEmail(input: {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  bodyHtml?: string;
  attachments?: {
    filename: string;
    mimeType: string;
    size: number;
    contentBase64: string;
    disposition?: "attachment" | "inline";
    contentId?: string | null;
  }[];
  draftId?: string | null;
  threadId?: string | null;
  inReplyTo?: string | null;
  references?: string | null;
}) {
  const res = await fetch("/api/mail/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || "Failed to send email");
  }
  return (await res.json()) as { id: string | null; threadId: string | null };
}

