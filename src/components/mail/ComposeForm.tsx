"use client";

import { useState } from "react";

import { sendEmail } from "@/lib/mail/api";
import { useMailUiStore } from "@/store/mailUiStore";

export function ComposeForm() {
  const compose = useMailUiStore((s) => s.compose);
  const setCompose = useMailUiStore((s) => s.setCompose);
  const resetCompose = useMailUiStore((s) => s.resetCompose);
  const backToList = useMailUiStore((s) => s.backToList);
  const bumpListRefreshNonce = useMailUiStore((s) => s.bumpListRefreshNonce);

  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <button
          type="button"
          className="rounded-lg px-2 py-1 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
          onClick={() => {
            resetCompose();
            backToList();
          }}
        >
          Back
        </button>
        <div className="text-sm font-semibold">Compose</div>
        <div className="w-10" />
      </div>

      {error ? (
        <div className="border-b border-zinc-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-zinc-800 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      ) : null}

      {compose.pendingSendConfirmation ? (
        <div className="border-b border-zinc-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-zinc-800 dark:bg-amber-950/30 dark:text-amber-200">
          The assistant prepared this draft. Review it and click <b>Send</b> when
          ready.
        </div>
      ) : null}

      <form
        className="min-h-0 flex-1 overflow-auto px-4 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          void (async () => {
            setError(null);
            const to = compose.to.trim();
            if (!to) {
              setError("To is required.");
              return;
            }
            setIsSending(true);
            try {
              await sendEmail({
                to,
                subject: compose.subject,
                body: compose.body,
                threadId: compose.threadId,
                inReplyTo: compose.inReplyTo,
                references: compose.references,
              });

              resetCompose();
              backToList();
              bumpListRefreshNonce();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Failed to send.");
            } finally {
              setIsSending(false);
            }
          })();
        }}
      >
        <div className="grid gap-3">
          <label className="grid gap-1">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">To</span>
            <input
              className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
              value={compose.to}
              onChange={(e) => setCompose({ to: e.target.value })}
              placeholder="john@example.com"
              autoFocus
            />
          </label>

          <label className="grid gap-1">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              Subject
            </span>
            <input
              className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
              value={compose.subject}
              onChange={(e) => setCompose({ subject: e.target.value })}
              placeholder="Meeting Tomorrow"
            />
          </label>

          <label className="grid gap-1">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">Body</span>
            <textarea
              className="min-h-[240px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
              value={compose.body}
              onChange={(e) => setCompose({ body: e.target.value })}
              placeholder="Write your message…"
            />
          </label>

          <button
            type="submit"
            disabled={isSending}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {isSending ? "Sending…" : "Send"}
          </button>
        </div>
      </form>
    </div>
  );
}

