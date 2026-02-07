import { NextResponse } from "next/server";

import { getGmailForUser } from "@/lib/gmail/client";
import { buildGmailQuery, type Mailbox } from "@/lib/gmail/queries";
import { parseMessageSummary } from "@/lib/gmail/parseMessage";
import { requireServerAuthSession } from "@/lib/serverSession";

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let index = 0;

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (index < items.length) {
        const current = index++;
        results[current] = await fn(items[current]);
      }
    },
  );

  await Promise.all(workers);
  return results;
}

export async function GET(req: Request) {
  try {
    const session = await requireServerAuthSession();

    const url = new URL(req.url);
    const mailboxParam = url.searchParams.get("mailbox") ?? "inbox";
    const mailbox: Mailbox = mailboxParam === "sent" ? "sent" : "inbox";

    const unreadOnly = url.searchParams.get("unreadOnly") === "true";
    const from = url.searchParams.get("from") ?? undefined;
    const keyword = url.searchParams.get("keyword") ?? undefined;

    const newerThanDaysRaw = url.searchParams.get("newerThanDays");
    const newerThanDays =
      newerThanDaysRaw && Number.isFinite(Number(newerThanDaysRaw))
        ? Number(newerThanDaysRaw)
        : undefined;

    const after = url.searchParams.get("after") ?? undefined;
    const before = url.searchParams.get("before") ?? undefined;
    const pageToken = url.searchParams.get("pageToken") ?? undefined;

    const q = buildGmailQuery({
      mailbox,
      unreadOnly,
      from,
      keyword,
      newerThanDays,
      after,
      before,
    });

    const { gmail } = await getGmailForUser(session.user.id);

    const listRes = await gmail.users.messages.list({
      userId: "me",
      q,
      maxResults: 25,
      pageToken,
    });

    const ids =
      (listRes.data.messages ?? [])
        .map((m) => m.id)
        .filter((x): x is string => typeof x === "string" && x.length > 0) ??
      [];

    const messages = await mapWithConcurrency(ids, 8, async (id) => {
      const msg = await gmail.users.messages.get({
        userId: "me",
        id,
        format: "metadata",
        metadataHeaders: ["From", "To", "Subject", "Date"],
      });
      return parseMessageSummary(msg.data);
    });

    return NextResponse.json({
      q,
      mailbox,
      messages,
      nextPageToken: listRes.data.nextPageToken ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

