"use client";

import { useMemo, useRef, useState } from "react";

import type { UiAction } from "@/lib/assistant/schema";
import { runActions } from "@/lib/uiAutomation/runActions";
import { AssistantRichBlocks } from "@/components/assistant/AssistantRichBlocks";
import { useMailUiStore } from "@/store/mailUiStore";

type ChatEntry =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; actions: UiAction[] };

export function AssistantPanel() {
  const mailbox = useMailUiStore((s) => s.mailbox);
  const mode = useMailUiStore((s) => s.mode);
  const filters = useMailUiStore((s) => s.filters);
  const compose = useMailUiStore((s) => s.compose);
  const messageDetail = useMailUiStore((s) => s.messageDetail);
  const messages = useMailUiStore((s) => s.messages);

  const [chat, setChat] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  const uiContext = useMemo(() => {
    return {
      mailbox,
      mode,
      filters,
      compose: {
        to: compose.to,
        cc: compose.cc,
        bcc: compose.bcc,
        subject: compose.subject,
        bodyPreview: compose.body.slice(0, 1200),
        attachments: compose.attachments.map((a) => ({
          id: a.id,
          filename: a.filename,
          mimeType: a.mimeType,
          size: a.size,
        })),
        threadId: compose.threadId,
        inReplyTo: compose.inReplyTo,
        references: compose.references,
        pendingSendConfirmation: compose.pendingSendConfirmation,
      },
      openMessage: messageDetail
        ? {
            id: messageDetail.id,
            from: messageDetail.from,
            to: messageDetail.to,
            subject: messageDetail.subject,
            snippet: messageDetail.snippet,
            threadId: messageDetail.threadId,
            messageId: messageDetail.messageId,
            references: messageDetail.references,
            textPlainPreview: messageDetail.textPlain?.slice(0, 800) ?? null,
          }
        : null,
      visibleMessagesPreview: messages.slice(0, 10).map((m) => ({
        id: m.id,
        from: m.from,
        subject: m.subject,
        internalDateMs: m.internalDateMs,
        isUnread: m.isUnread,
      })),
    };
  }, [compose, filters, mailbox, messageDetail, messages, mode]);

  async function onSubmit() {
    const utterance = input.trim();
    if (!utterance || isSending) return;

    setError(null);
    setIsSending(true);
    setInput("");
    setChat((prev) => [...prev, { role: "user", content: utterance }]);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ utterance, uiContext }),
      });

      const json = (await res.json()) as
        | { assistantMessage: string; actions: UiAction[] }
        | { error: string };

      if (!res.ok) {
        const msg = "error" in json ? json.error : "Assistant request failed";
        throw new Error(msg);
      }

      if (!("assistantMessage" in json) || !Array.isArray(json.actions)) {
        throw new Error("Assistant returned an unexpected response");
      }

      setChat((prev) => [
        ...prev,
        { role: "assistant", content: json.assistantMessage, actions: json.actions },
      ]);

      // Execute actions asynchronously so the UI updates remain responsive.
      void runActions(json.actions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsSending(false);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: "smooth",
        });
      });
    }
  }

  return (
    <div className="flex h-full flex-col rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div className="text-sm font-semibold">Assistant</div>
        <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          Ask in natural language. I will update the UI (compose, filter, open,
          reply).
        </div>

        {messages.length > 0 ? (
          <details className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">
            <summary className="cursor-pointer select-none">
              Mailbox preview ({messages.length})
            </summary>
            <div className="mt-2 grid gap-2">
              {messages.slice(0, 5).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-left hover:bg-zinc-100 dark:border-zinc-800 dark:bg-black dark:hover:bg-zinc-900"
                  onClick={() =>
                    void runActions([{ type: "OPEN_MESSAGE", id: m.id }])
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate font-medium text-zinc-950 dark:text-zinc-50">
                      {m.from || "(unknown)"}
                    </div>
                    {m.isUnread ? (
                      <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        UNREAD
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 truncate text-[11px] text-zinc-700 dark:text-zinc-200">
                    {m.subject || "(no subject)"}
                  </div>
                  <div className="mt-1 line-clamp-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {m.snippet}
                  </div>
                </button>
              ))}
            </div>
          </details>
        ) : null}
      </div>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 space-y-3 overflow-auto px-4 py-4"
      >
        {chat.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-black dark:text-zinc-300">
            Try:
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-zinc-600 dark:text-zinc-400">
              <li>
                Send an email to john@example.com with subject “Meeting Tomorrow”
                and body “Let’s meet at 3pm”
              </li>
              <li>Show me emails from the last 10 days</li>
              <li>Open the latest email from David</li>
              <li>Show only unread emails from this week</li>
              <li>Reply to this (while reading an email)</li>
            </ul>
          </div>
        ) : null}

        {chat.map((m, idx) => (
          <div key={idx} className="space-y-2">
            <div
              className={[
                "rounded-2xl px-3 py-2 text-sm leading-6",
                m.role === "user"
                  ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                  : "bg-zinc-100 text-zinc-950 dark:bg-zinc-900 dark:text-zinc-50",
              ].join(" ")}
            >
              <div className="whitespace-pre-wrap">{m.content}</div>
            </div>

            {m.role === "assistant" && m.actions.length > 0 ? (
              <AssistantRichBlocks actions={m.actions} />
            ) : null}

            {m.role === "assistant" && m.actions.length > 0 ? (
              <details className="text-xs text-zinc-600 dark:text-zinc-400">
                <summary className="cursor-pointer select-none">
                  Debug actions ({m.actions.length})
                </summary>
                <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-black">
                  {JSON.stringify(m.actions, null, 2)}
                </pre>
              </details>
            ) : null}
          </div>
        ))}
      </div>

      {error ? (
        <div className="border-t border-zinc-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-zinc-800 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <form
        className="border-t border-zinc-200 p-3 dark:border-zinc-800"
        onSubmit={(e) => {
          e.preventDefault();
          void onSubmit();
        }}
      >
        <div className="flex items-end gap-2">
          <textarea
            className="min-h-[44px] flex-1 resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. Show only unread emails from this week"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {isSending ? "…" : "Send"}
          </button>
        </div>
      </form>
    </div>
  );
}

