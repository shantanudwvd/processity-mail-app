import { NextResponse } from "next/server";

import { getGmailForUser } from "@/lib/gmail/client";
import { buildRawEmailBase64Url } from "@/lib/gmail/rfc822";
import { requireServerAuthSession } from "@/lib/serverSession";

type DraftBody = {
  draftId?: string | null;
  to?: string;
  cc?: string;
  bcc?: string;
  subject?: string;
  body?: string;
  bodyHtml?: string;
  attachments?: {
    filename: string;
    mimeType: string;
    size: number;
    contentBase64: string;
    disposition?: "attachment" | "inline";
    contentId?: string | null;
  }[];
  threadId?: string | null;
  inReplyTo?: string | null;
  references?: string | null;
};

export async function POST(req: Request) {
  try {
    const session = await requireServerAuthSession();
    const json = (await req.json()) as Partial<DraftBody>;

    const to = json.to?.trim() || "";
    const cc = json.cc?.trim() || "";
    const bcc = json.bcc?.trim() || "";
    const subject = json.subject?.trim() ?? "";
    const body = json.body ?? "";
    const bodyHtml = json.bodyHtml ?? "";
    const attachments = Array.isArray(json.attachments) ? json.attachments : [];

    const raw = buildRawEmailBase64Url({
      to: to || "undisclosed-recipients:;",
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

    if (json.draftId) {
      const updated = await gmail.users.drafts.update({
        userId: "me",
        id: json.draftId,
        requestBody: {
          message: {
            raw,
            threadId: json.threadId ?? undefined,
          },
        },
      });

      return NextResponse.json({
        draftId: updated.data.id ?? json.draftId,
        messageId: updated.data.message?.id ?? null,
        threadId: updated.data.message?.threadId ?? null,
      });
    }

    const created = await gmail.users.drafts.create({
      userId: "me",
      requestBody: {
        message: {
          raw,
          threadId: json.threadId ?? undefined,
        },
      },
    });

    return NextResponse.json({
      draftId: created.data.id ?? null,
      messageId: created.data.message?.id ?? null,
      threadId: created.data.message?.threadId ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await requireServerAuthSession();
    const json = (await req.json()) as Partial<Pick<DraftBody, "draftId">>;

    const draftId = json.draftId ?? null;
    if (!draftId) {
      return NextResponse.json({ error: "Missing draftId" }, { status: 400 });
    }

    const { gmail } = await getGmailForUser(session.user.id);
    await gmail.users.drafts.delete({ userId: "me", id: draftId });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

