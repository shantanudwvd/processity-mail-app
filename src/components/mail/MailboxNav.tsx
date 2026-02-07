"use client";

import { useState } from "react";

import { useMailUiStore } from "@/store/mailUiStore";

function NavButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={[
        "flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm",
        active
          ? "bg-zinc-100 text-zinc-950 dark:bg-zinc-900 dark:text-zinc-50"
          : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900",
      ].join(" ")}
      onClick={onClick}
    >
      <span className="font-medium">{label}</span>
    </button>
  );
}

export function MailboxNav() {
  const mailbox = useMailUiStore((s) => s.mailbox);
  const mode = useMailUiStore((s) => s.mode);
  const setMailbox = useMailUiStore((s) => s.setMailbox);
  const openCompose = useMailUiStore((s) => s.openCompose);

  const [syncState, setSyncState] = useState<
    "idle" | "enabling" | "enabled" | "error"
  >("idle");

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="inline-flex w-full items-center justify-center rounded-xl bg-zinc-950 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
        onClick={() => openCompose()}
      >
        Compose
      </button>

      <button
        type="button"
        disabled={syncState === "enabling"}
        className="inline-flex w-full items-center justify-center rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-950 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:hover:bg-zinc-900"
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
          ? "Enabling sync…"
          : syncState === "enabled"
            ? "Realtime sync enabled"
            : "Enable realtime sync"}
      </button>

      <NavButton
        label="Inbox"
        active={mode === "list" && mailbox === "inbox"}
        onClick={() => setMailbox("inbox")}
      />
      <NavButton
        label="Sent"
        active={mode === "list" && mailbox === "sent"}
        onClick={() => setMailbox("sent")}
      />
    </div>
  );
}

