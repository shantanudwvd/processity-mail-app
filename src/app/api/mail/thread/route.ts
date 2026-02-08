import { NextResponse } from "next/server";

import { getGmailForUser } from "@/lib/gmail/client";
import { parseMessageDetail } from "@/lib/gmail/parseMessage";
import { requireServerAuthSession } from "@/lib/serverSession";

export async function GET(req: Request) {
  try {
    const session = await requireServerAuthSession();

    const url = new URL(req.url);
    const id = url.searchParams.get("id"); // Gmail threadId
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const { gmail } = await getGmailForUser(session.user.id);

    const thread = await gmail.users.threads.get({
      userId: "me",
      id,
      format: "full",
    });

    const messages = (thread.data.messages ?? [])
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .map((m) => parseMessageDetail(m))
      .sort((a, b) => a.internalDateMs - b.internalDateMs);

    return NextResponse.json({
      threadId: thread.data.id ?? id,
      messages,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

