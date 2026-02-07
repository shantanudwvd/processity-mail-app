import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";

type PubSubPushBody = {
  message?: {
    data?: string;
    messageId?: string;
    publishTime?: string;
    attributes?: Record<string, string>;
  };
  subscription?: string;
};

type GmailPushPayload = {
  emailAddress?: unknown;
  historyId?: unknown;
};

function base64ToUtf8(data: string): string {
  return Buffer.from(data, "base64").toString("utf8");
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const token = url.searchParams.get("token");
    const expected = requireEnv("PUBSUB_VERIFICATION_TOKEN");

    if (!token || token !== expected) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as PubSubPushBody;
    const data = body.message?.data;

    if (!data) {
      // Ack anyway to avoid retries.
      return NextResponse.json({ ok: true });
    }

    let decoded: unknown;
    try {
      decoded = JSON.parse(base64ToUtf8(data));
    } catch {
      return NextResponse.json({ ok: true });
    }

    const payload =
      typeof decoded === "object" && decoded !== null
        ? (decoded as GmailPushPayload)
        : null;

    const emailAddress =
      payload && typeof payload.emailAddress === "string"
        ? payload.emailAddress
        : null;

    const historyId =
      payload &&
      (typeof payload.historyId === "number" || typeof payload.historyId === "string")
        ? String(payload.historyId)
        : null;

    if (!emailAddress) {
      return NextResponse.json({ ok: true });
    }

    const user = await prisma.user.findUnique({
      where: { email: emailAddress },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ ok: true });
    }

    await prisma.mailboxState.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        mailboxVersion: 1,
        lastHistoryId: historyId,
      },
      update: {
        mailboxVersion: { increment: 1 },
        lastHistoryId: historyId ?? undefined,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

