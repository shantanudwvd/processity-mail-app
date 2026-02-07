import { NextResponse } from "next/server";

import { getGmailForUser } from "@/lib/gmail/client";
import { buildRawEmailBase64Url } from "@/lib/gmail/rfc822";
import { requireServerAuthSession } from "@/lib/serverSession";

type SendBody = {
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
};

export async function POST(req: Request) {
  try {
    const session = await requireServerAuthSession();
    const json = (await req.json()) as Partial<SendBody>;

    const to = json.to?.trim();
    const cc = json.cc?.trim() || "";
    const bcc = json.bcc?.trim() || "";
    const subject = json.subject?.trim() ?? "";
    const body = json.body ?? "";
    const bodyHtml = json.bodyHtml ?? "";
    const attachments = Array.isArray(json.attachments) ? json.attachments : [];
    const draftId = json.draftId ?? null;

    if (!to) {
      return NextResponse.json({ error: "Missing to" }, { status: 400 });
    }

    const raw = buildRawEmailBase64Url({
      to,
      cc: cc || undefined,
      bcc: bcc || undefined,
      subject,
      body,
      bodyHtml: bodyHtml || undefined,
      inReplyTo: json.inReplyTo ?? undefined,
      references: json.references ?? undefined,
      attachments:
        attachments.length > 0
          ? attachments.map((a) => ({
              filename: a.filename,
              mimeType: a.mimeType || "application/octet-stream",
              contentBase64: a.contentBase64,
              disposition: a.disposition ?? "attachment",
              contentId: a.contentId ?? null,
            }))
          : undefined,
    });

    const { gmail } = await getGmailForUser(session.user.id);
    const res = await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw,
        threadId: json.threadId ?? undefined,
      },
    });

    // If we were autosaving a draft, clean it up after sending.
    if (draftId) {
      try {
        await gmail.users.drafts.delete({ userId: "me", id: draftId });
      } catch {
        // Best-effort.
      }
    }

    return NextResponse.json({
      id: res.data.id ?? null,
      threadId: res.data.threadId ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

