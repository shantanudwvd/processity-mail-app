"use client";

import { useMemo, useState, type ReactNode } from "react";

import { useMailUiStore } from "@/store/mailUiStore";
import { IconInbox, IconPlus, IconSend } from "@/components/ui/Icons";

function NavButton({
  label,
  icon,
  right,
  active,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  right?: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={[
        "flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2 text-sm",
        active
          ? "bg-[var(--surface-2)] text-zinc-950 dark:text-zinc-50"
          : "text-zinc-700 hover:bg-[var(--surface-2)]/70 dark:text-zinc-200",
      ].join(" ")}
      onClick={onClick}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="text-zinc-500 dark:text-zinc-400">{icon}</span>
        <span className="min-w-0 truncate font-medium">{label}</span>
      </span>
      {right ? <span className="shrink-0">{right}</span> : null}
    </button>
  );
}

export function MailboxNav() {
  const mailbox = useMailUiStore((s) => s.mailbox);
  const setMailbox = useMailUiStore((s) => s.setMailbox);
  const openCompose = useMailUiStore((s) => s.openCompose);
  const messages = useMailUiStore((s) => s.messages);

  const [syncState, setSyncState] = useState<
    "idle" | "enabling" | "enabled" | "error"
  >("idle");

  const unreadCount = useMemo(
    () => messages.reduce((sum, m) => sum + (m.isUnread ? 1 : 0), 0),
    [messages],
  );

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-sm hover:bg-zinc-50 dark:text-zinc-50 dark:hover:bg-zinc-900"
        onClick={() => openCompose()}
      >
        <IconPlus className="h-4 w-4" />
        Compose
      </button>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
              Realtime sync
            </div>
            <div className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
              Gmail watch → push → UI refresh
            </div>
          </div>
          <button
            type="button"
            disabled={syncState === "enabling"}
            className="inline-flex items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-semibold text-zinc-800 shadow-sm hover:bg-zinc-50 disabled:opacity-50 dark:text-zinc-100 dark:hover:bg-zinc-900"
            onClick={async () => {
              setSyncState("enabling");
              try {
                const res = await fetch("/api/gmail/watch", { method: "POST" });
                if (!res.ok) throw new Error("Failed to enable sync");
                setSyncState("enabled");
              } catch {
                setSyncState("error");
              }
            }}
          >
            {syncState === "enabling"
              ? "Enabling…"
              : syncState === "enabled"
                ? "Enabled"
                : "Enable"}
          </button>
        </div>

        {syncState === "error" ? (
          <div className="mt-2 text-[11px] text-red-600 dark:text-red-300">
            Failed to enable sync. Check server logs/env vars.
          </div>
        ) : null}
      </div>

      <NavButton
        label="Inbox"
        active={mailbox === "inbox"}
        onClick={() => setMailbox("inbox")}
        icon={<IconInbox className="h-4 w-4" />}
        right={
          mailbox === "inbox" && unreadCount > 0 ? (
            <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
              {unreadCount}
            </span>
          ) : null
        }
      />
      <NavButton
        label="Sent"
        active={mailbox === "sent"}
        onClick={() => setMailbox("sent")}
        icon={<IconSend className="h-4 w-4" />}
      />
    </div>
  );
}

