import { NextResponse } from "next/server";

import { getGmailForUser } from "@/lib/gmail/client";
import { buildRawEmailBase64Url } from "@/lib/gmail/rfc822";
import { requireServerAuthSession } from "@/lib/serverSession";

type SendBody = {
  to: string;
  subject: string;
  body: string;
  threadId?: string | null;
  inReplyTo?: string | null;
  references?: string | null;
};

export async function POST(req: Request) {
  try {
    const session = await requireServerAuthSession();
    const json = (await req.json()) as Partial<SendBody>;

    const to = json.to?.trim();
    const subject = json.subject?.trim() ?? "";
    const body = json.body ?? "";

    if (!to) {
      return NextResponse.json({ error: "Missing to" }, { status: 400 });
    }

    const raw = buildRawEmailBase64Url({
      to,
      subject,
      body,
      inReplyTo: json.inReplyTo ?? undefined,
      references: json.references ?? undefined,
    });

    const { gmail } = await getGmailForUser(session.user.id);
    const res = await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw,
        threadId: json.threadId ?? undefined,
      },
    });

    return NextResponse.json({
      id: res.data.id ?? null,
      threadId: res.data.threadId ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

