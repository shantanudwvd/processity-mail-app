import { NextResponse } from "next/server";

import { requireServerAuthSession } from "@/lib/serverSession";
import { getGmailForUser } from "@/lib/gmail/client";
import { prisma } from "@/lib/db";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

export async function POST() {
  try {
    const session = await requireServerAuthSession();

    const gcpProjectId = requireEnv("GCP_PROJECT_ID");
    const topic = requireEnv("PUBSUB_TOPIC");
    const topicName = `projects/${gcpProjectId}/topics/${topic}`;

    const { gmail } = await getGmailForUser(session.user.id);

    const watchRes = await gmail.users.watch({
      userId: "me",
      requestBody: {
        topicName,
        labelIds: ["INBOX"],
      },
    });

    const historyId = watchRes.data.historyId ?? null;
    const expirationMs = watchRes.data.expiration
      ? Number(watchRes.data.expiration)
      : null;

    await prisma.mailboxState.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        mailboxVersion: 0,
        lastHistoryId: historyId ? String(historyId) : null,
        watchExpiration: expirationMs ? new Date(expirationMs) : null,
      },
      update: {
        lastHistoryId: historyId ? String(historyId) : undefined,
        watchExpiration: expirationMs ? new Date(expirationMs) : undefined,
      },
    });

    return NextResponse.json({
      topicName,
      historyId,
      expiration: expirationMs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

