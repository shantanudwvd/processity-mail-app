"use client";

import { useMemo } from "react";

import { useMailUiStore } from "@/store/mailUiStore";

function asReplySubject(subject: string): string {
  const trimmed = subject.trim();
  if (!trimmed) return "Re:";
  if (/^re:/i.test(trimmed)) return trimmed;
  return `Re: ${trimmed}`;
}

export function MessageDetail() {
  const message = useMailUiStore((s) => s.messageDetail);
  const isLoading = useMailUiStore((s) => s.isLoadingDetail);
  const error = useMailUiStore((s) => s.detailError);

  const backToList = useMailUiStore((s) => s.backToList);
  const openCompose = useMailUiStore((s) => s.openCompose);

  const headerDate = useMemo(() => {
    if (!message) return "";
    try {
      return new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(message.internalDateMs));
    } catch {
      return "";
    }
  }, [message]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <button
          type="button"
          className="rounded-full px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-[var(--surface-2)] dark:text-zinc-200"
          onClick={backToList}
        >
          Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-full bg-zinc-950 px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            disabled={!message}
            onClick={() => {
              if (!message) return;
              const quoted =
                message.textPlain?.trim() ||
                message.snippet ||
                "(no message body)";

              openCompose({
                to: message.from,
                subject: asReplySubject(message.subject),
                body: `\n\n---\n${quoted}\n`,
                threadId: message.threadId,
                inReplyTo: message.messageId,
                references:
                  message.references ?? message.messageId ?? message.references,
                pendingSendConfirmation: false,
              });
            }}
          >
            Reply
          </button>
        </div>
      </div>

      {error ? (
        <div className="border-b border-[var(--border)] bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
        {isLoading ? (
          <div className="text-sm text-zinc-600 dark:text-zinc-400">
            Loading…
          </div>
        ) : null}

        {!isLoading && message ? (
          <div className="space-y-4">
            <div>
              <div className="text-lg font-semibold leading-7">
                {message.subject || "(no subject)"}
              </div>
              <div className="mt-2 grid gap-1 text-sm text-zinc-700 dark:text-zinc-300">
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400">
                    From:
                  </span>{" "}
                  {message.from || "(unknown)"}
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400">To:</span>{" "}
                  {message.to || "(unknown)"}
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Date:
                  </span>{" "}
                  {headerDate}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm leading-6 shadow-sm">
              {message.textPlain ? (
                <pre className="whitespace-pre-wrap font-sans">
                  {message.textPlain}
                </pre>
              ) : message.textHtml ? (
                <div
                  className="text-sm leading-6"
                  // For the hiring task demo, we render HTML for better fidelity.
                  // In production, you'd sanitize HTML and/or render in a sandboxed iframe.
                  dangerouslySetInnerHTML={{ __html: message.textHtml }}
                />
              ) : (
                <div className="text-zinc-600 dark:text-zinc-400">
                  (No body content found)
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

