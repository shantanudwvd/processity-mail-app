"use client";

import { useMemo, useState } from "react";

import { useMailUiStore } from "@/store/mailUiStore";

function asReplySubject(subject: string): string {
  const trimmed = subject.trim();
  if (!trimmed) return "Re:";
  if (/^re:/i.test(trimmed)) return trimmed;
  return `Re: ${trimmed}`;
}

function formatHeaderDate(internalDateMs: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(internalDateMs));
  } catch {
    return "";
  }
}

export function MessageDetail() {
  const message = useMailUiStore((s) => s.messageDetail);
  const isLoading = useMailUiStore((s) => s.isLoadingDetail);
  const error = useMailUiStore((s) => s.detailError);

  const selectedMessageId = useMailUiStore((s) => s.selectedMessageId);
  const threadMessages = useMailUiStore((s) => s.threadMessages);
  const isLoadingThread = useMailUiStore((s) => s.isLoadingThread);
  const threadError = useMailUiStore((s) => s.threadError);

  const backToList = useMailUiStore((s) => s.backToList);
  const openCompose = useMailUiStore((s) => s.openCompose);

  const [manualExpandedId, setManualExpandedId] = useState<string | null>(null);

  const conversation = useMemo(() => {
    if (threadMessages?.length) return threadMessages;
    if (message) return [message];
    return null;
  }, [message, threadMessages]);

  const expandedId = useMemo(() => {
    if (!conversation?.length) return null;
    if (manualExpandedId && conversation.some((m) => m.id === manualExpandedId)) {
      return manualExpandedId;
    }
    return selectedMessageId ?? conversation[conversation.length - 1]!.id;
  }, [conversation, manualExpandedId, selectedMessageId]);

  const subject = useMemo(() => {
    const fromSelected =
      conversation?.find((m) => m.id === selectedMessageId)?.subject ?? "";
    if (fromSelected.trim()) return fromSelected;
    const last = conversation?.[conversation.length - 1];
    return last?.subject ?? "";
  }, [conversation, selectedMessageId]);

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

      {threadError ? (
        <div className="border-b border-[var(--border)] bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          Conversation view failed to load. Showing the selected email only.
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
        {isLoading ? (
          <div className="text-sm text-zinc-600 dark:text-zinc-400">
            Loading…
          </div>
        ) : null}

        {conversation ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="text-lg font-semibold leading-7">
                {subject || "(no subject)"}
              </div>
              <div className="text-xs text-zinc-600 dark:text-zinc-400">
                Conversation · {conversation.length} message{conversation.length === 1 ? "" : "s"}
              </div>
              {isLoadingThread && !threadMessages?.length ? (
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Loading full conversation…
                </div>
              ) : null}
            </div>

            <div className="space-y-3">
              {conversation.map((m) => {
                const isExpanded = expandedId === m.id;
                const isSelected = selectedMessageId === m.id;
                const hasPlain = Boolean(m.textPlain && m.textPlain.trim());
                const hasHtml = Boolean(m.textHtml && m.textHtml.trim());
                const previewText = m.textPlain?.slice(0, 700) ?? "";
                const canExpand =
                  (hasPlain && (m.textPlain?.length ?? 0) > 750) || hasHtml;

                return (
                  <div
                    key={m.id}
                    className={[
                      "rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm",
                      isSelected
                        ? "ring-2 ring-blue-500/30"
                        : "",
                    ].join(" ")}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                          {m.from || "(unknown sender)"}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-zinc-600 dark:text-zinc-400">
                          To: {m.to || "(unknown)"}
                        </div>
                      </div>
                      <div className="shrink-0 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {formatHeaderDate(m.internalDateMs)}
                      </div>
                    </div>

                    <div className="mt-3 text-sm leading-6 text-zinc-950 dark:text-zinc-50">
                      {isExpanded ? (
                        hasPlain ? (
                          <pre className="whitespace-pre-wrap font-sans">
                            {m.textPlain}
                          </pre>
                        ) : hasHtml ? (
                          <div
                            className="text-sm leading-6"
                            // Demo app: render HTML for better fidelity.
                            dangerouslySetInnerHTML={{ __html: m.textHtml! }}
                          />
                        ) : (
                          <div className="text-zinc-600 dark:text-zinc-400">
                            {m.snippet || "(No body content found)"}
                          </div>
                        )
                      ) : hasPlain ? (
                        <div className="whitespace-pre-wrap text-sm text-zinc-700 line-clamp-6 dark:text-zinc-200">
                          {previewText}
                        </div>
                      ) : (
                        <div className="text-sm text-zinc-600 line-clamp-4 dark:text-zinc-400">
                          {m.snippet || "(No body content found)"}
                        </div>
                      )}
                    </div>

                    {canExpand ? (
                      <div className="mt-3 flex items-center justify-end">
                        <button
                          type="button"
                          className="rounded-full px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-[var(--surface-2)] dark:text-zinc-200"
                          onClick={() =>
                            setManualExpandedId(isExpanded ? null : m.id)
                          }
                        >
                          {isExpanded ? "Show less" : "Show more"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

