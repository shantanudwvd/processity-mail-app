import { NextResponse } from "next/server";

import { getGmailForUser } from "@/lib/gmail/client";
import { parseMessageDetail } from "@/lib/gmail/parseMessage";
import { requireServerAuthSession } from "@/lib/serverSession";

export async function GET(req: Request) {
  try {
    const session = await requireServerAuthSession();

    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const { gmail } = await getGmailForUser(session.user.id);

    const msg = await gmail.users.messages.get({
      userId: "me",
      id,
      format: "full",
    });

    return NextResponse.json({ message: parseMessageDetail(msg.data) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

