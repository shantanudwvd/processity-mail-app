import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { requireServerAuthSession } from "@/lib/serverSession";

export async function GET() {
  try {
    const session = await requireServerAuthSession();

    const state = await prisma.mailboxState.findUnique({
      where: { userId: session.user.id },
      select: {
        mailboxVersion: true,
        lastHistoryId: true,
        watchExpiration: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      mailboxVersion: state?.mailboxVersion ?? 0,
      lastHistoryId: state?.lastHistoryId ?? null,
      watchExpiration: state?.watchExpiration?.toISOString() ?? null,
      updatedAt: state?.updatedAt?.toISOString() ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

