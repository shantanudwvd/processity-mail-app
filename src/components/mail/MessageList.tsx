"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { listMessages } from "@/lib/mail/api";
import { useMailUiStore } from "@/store/mailUiStore";

function formatListDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return "";
  }
}

export function MessageList() {
  const mailbox = useMailUiStore((s) => s.mailbox);
  const filters = useMailUiStore((s) => s.filters);

  const messages = useMailUiStore((s) => s.messages);
  const nextPageToken = useMailUiStore((s) => s.nextPageToken);
  const isLoadingList = useMailUiStore((s) => s.isLoadingList);
  const listError = useMailUiStore((s) => s.listError);

  const openMessage = useMailUiStore((s) => s.openMessage);
  const appendMessages = useMailUiStore((s) => s.appendMessages);

  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const canLoadMore = Boolean(nextPageToken);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRef = useRef(false);

  const title = useMemo(
    () => (mailbox === "sent" ? "Sent" : "Inbox"),
    [mailbox],
  );

  const loadMore = useCallback(async () => {
    if (!nextPageToken || isLoadingList) return;
    if (loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    try {
      const res = await listMessages({
        mailbox,
        from: filters.from.trim() || undefined,
        keyword: filters.keyword.trim() || undefined,
        unreadOnly: filters.unreadOnly || undefined,
        newerThanDays: filters.newerThanDays > 0 ? filters.newerThanDays : undefined,
        after:
          filters.newerThanDays === 0 && filters.after ? filters.after : undefined,
        before:
          filters.newerThanDays === 0 && filters.before ? filters.before : undefined,
        pageToken: nextPageToken,
      });
      appendMessages(res.messages, res.nextPageToken);
    } finally {
      setIsLoadingMore(false);
      loadingMoreRef.current = false;
    }
  }, [
    appendMessages,
    filters.after,
    filters.before,
    filters.from,
    filters.keyword,
    filters.newerThanDays,
    filters.unreadOnly,
    isLoadingList,
    mailbox,
    nextPageToken,
  ]);

  useEffect(() => {
    if (!canLoadMore) return;
    const root = scrollRef.current;
    const target = sentinelRef.current;
    if (!root || !target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          void loadMore();
        }
      },
      { root, rootMargin: "240px 0px", threshold: 0 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [canLoadMore, loadMore]);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-xs text-zinc-600 dark:text-zinc-400">
            {isLoadingList ? "Loading…" : `${messages.length} emails`}
          </div>
        </div>
      </div>

      {listError ? (
        <div className="border-b border-[var(--border)] bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">
          {listError}
        </div>
      ) : null}

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
        {messages.length === 0 && !isLoadingList ? (
          <div className="px-4 py-10 text-center text-sm text-zinc-600 dark:text-zinc-400">
            No messages found for the current filters.
          </div>
        ) : null}

        <ul className="divide-y divide-[var(--border)]">
          {messages.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-[var(--surface-2)]/70"
                onClick={() => openMessage(m.id)}
              >
                <div className="h-2 w-2 shrink-0">
                  {m.isUnread ? (
                    <div className="h-2 w-2 rounded-full bg-blue-600" />
                  ) : null}
                </div>

                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div
                    className={[
                      "w-28 shrink-0 truncate text-sm sm:w-36 md:w-44",
                      m.isUnread ? "font-semibold text-zinc-950 dark:text-zinc-50" : "text-zinc-700 dark:text-zinc-200",
                    ].join(" ")}
                    title={m.from}
                  >
                    {m.from || "(unknown sender)"}
                  </div>

                  <div className="min-w-0 flex-1 truncate text-sm">
                    <span
                      className={[
                        m.isUnread ? "font-semibold text-zinc-950 dark:text-zinc-50" : "text-zinc-800 dark:text-zinc-100",
                      ].join(" ")}
                      title={m.subject}
                    >
                      {m.subject || "(no subject)"}
                    </span>
                    {m.snippet ? (
                      <span className="text-zinc-500 dark:text-zinc-400">
                        {" "}
                        — {m.snippet}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="hidden shrink-0 text-xs text-zinc-500 dark:text-zinc-400 sm:block">
                  {formatListDate(m.internalDateMs)}
                </div>
              </button>
            </li>
          ))}
        </ul>

        {canLoadMore ? (
          <div className="px-4 py-4">
            <div className="flex items-center justify-center text-xs text-zinc-600 dark:text-zinc-400">
              {isLoadingMore ? "Loading more…" : "Scroll to load more"}
            </div>
          </div>
        ) : messages.length > 0 ? (
          <div className="px-4 py-4">
            <div className="flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
              End of mailbox
            </div>
          </div>
        ) : null}

        <div ref={sentinelRef} className="h-1" />
      </div>
    </div>
  );
}

