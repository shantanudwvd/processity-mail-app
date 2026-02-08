"use client";

import { useMemo } from "react";

import type { UiAction } from "@/lib/assistant/schema";
import { runActions } from "@/lib/uiAutomation/runActions";
import { useMailUiStore } from "@/store/mailUiStore";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function Chip(props: { children: React.ReactNode; tone?: "default" | "blue" }) {
  const tone = props.tone ?? "default";
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
        tone === "blue"
          ? "bg-blue-600 text-white"
          : "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200",
      )}
    >
      {props.children}
    </span>
  );
}

function Card(props: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-black">
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
          {props.title}
        </div>
        {props.right ? <div className="shrink-0">{props.right}</div> : null}
      </div>
      <div className="mt-2">{props.children}</div>
    </div>
  );
}

function formatTimestamp(ms: number) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

function FiltersSummaryCard() {
  const mailbox = useMailUiStore((s) => s.mailbox);
  const filters = useMailUiStore((s) => s.filters);
  const messages = useMailUiStore((s) => s.messages);
  const isLoadingList = useMailUiStore((s) => s.isLoadingList);

  const chips = useMemo(() => {
    const out: Array<{ key: string; label: string; tone?: "default" | "blue" }> =
      [];

    out.push({
      key: "mailbox",
      label: mailbox === "inbox" ? "Inbox" : "Sent",
      tone: "blue",
    });

    if (filters.unreadOnly) out.push({ key: "unread", label: "Unread only" });

    if (filters.from.trim()) out.push({ key: "from", label: `From: ${filters.from}` });
    if (filters.keyword.trim())
      out.push({ key: "keyword", label: `Keyword: ${filters.keyword}` });

    if (filters.newerThanDays > 0) {
      out.push({
        key: "days",
        label: `Last ${filters.newerThanDays} days`,
      });
    } else if (filters.after || filters.before) {
      if (filters.after) out.push({ key: "after", label: `After: ${filters.after}` });
      if (filters.before) out.push({ key: "before", label: `Before: ${filters.before}` });
    }

    return out;
  }, [
    mailbox,
    filters.after,
    filters.before,
    filters.from,
    filters.keyword,
    filters.newerThanDays,
    filters.unreadOnly,
  ]);

  return (
    <Card
      title="Mailbox & filters"
      right={
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
          {isLoadingList ? "Refreshing…" : `${messages.length} results`}
        </span>
      }
    >
      <div className="flex flex-wrap gap-2">
        {chips.map((c) => (
          <Chip key={c.key} tone={c.tone}>
            {c.label}
          </Chip>
        ))}
      </div>

      {messages.length > 0 ? (
        <div className="mt-3 grid gap-2">
          {messages.slice(0, 3).map((m) => (
            <button
              key={m.id}
              type="button"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:bg-zinc-900"
              onClick={() => void runActions([{ type: "OPEN_MESSAGE", id: m.id }])}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                    {m.subject || "(no subject)"}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-zinc-600 dark:text-zinc-400">
                    {m.from || "(unknown sender)"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {m.isUnread ? <Chip tone="blue">UNREAD</Chip> : null}
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {formatTimestamp(m.internalDateMs)}
                  </span>
                </div>
              </div>
              {m.snippet ? (
                <div className="mt-1 line-clamp-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                  {m.snippet}
                </div>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </Card>
  );
}

function EmailPreviewCard(props: { id: string }) {
  const messages = useMailUiStore((s) => s.messages);
  const selectedMessageId = useMailUiStore((s) => s.selectedMessageId);
  const messageDetail = useMailUiStore((s) => s.messageDetail);
  const isLoadingDetail = useMailUiStore((s) => s.isLoadingDetail);

  const listItem = useMemo(
    () => messages.find((m) => m.id === props.id) ?? null,
    [messages, props.id],
  );
  const detail = messageDetail && messageDetail.id === props.id ? messageDetail : null;

  const subject = detail?.subject ?? listItem?.subject ?? "";
  const from = detail?.from ?? listItem?.from ?? "";
  const internalDateMs = detail?.internalDateMs ?? listItem?.internalDateMs ?? null;
  const snippet = detail?.snippet ?? listItem?.snippet ?? "";

  const isCurrentlyOpen = selectedMessageId === props.id;
  const canOpen = !isCurrentlyOpen || !detail;
  const buttonLabel = isCurrentlyOpen ? (detail ? "Opened" : "Open") : "Open";

  return (
    <Card
      title="Email preview"
      right={
        <button
          type="button"
          className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
          disabled={!canOpen}
          onClick={() => void runActions([{ type: "OPEN_MESSAGE", id: props.id }])}
        >
          {buttonLabel}
        </button>
      }
    >
      {isLoadingDetail && isCurrentlyOpen && !detail ? (
        <div className="text-xs text-zinc-600 dark:text-zinc-400">Loading…</div>
      ) : detail || listItem ? (
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {subject || "(no subject)"}
              </div>
              <div className="mt-0.5 truncate text-xs text-zinc-600 dark:text-zinc-400">
                {from || "(unknown sender)"}
              </div>
            </div>
            <div className="shrink-0 text-[11px] text-zinc-500 dark:text-zinc-400">
              {internalDateMs ? formatTimestamp(internalDateMs) : ""}
            </div>
          </div>

          {detail?.textPlain ? (
            <div className="line-clamp-4 whitespace-pre-wrap rounded-lg border border-zinc-200 bg-white p-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
              {detail.textPlain.slice(0, 700)}
            </div>
          ) : snippet ? (
            <div className="line-clamp-3 text-xs text-zinc-600 dark:text-zinc-400">
              {snippet}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="text-xs text-zinc-600 dark:text-zinc-400">
          (Email not found in current list.)
        </div>
      )}
    </Card>
  );
}

function DraftPreviewCard() {
  const compose = useMailUiStore((s) => s.compose);
  const composeOpen = useMailUiStore((s) => s.composeOpen);
  const composeMinimized = useMailUiStore((s) => s.composeMinimized);

  const hasAny =
    !!compose.to.trim() ||
    !!compose.cc.trim() ||
    !!compose.bcc.trim() ||
    !!compose.subject.trim() ||
    !!compose.body.trim() ||
    compose.attachments.length > 0;

  if (!hasAny) {
    return (
      <Card title="Draft preview">
        <div className="text-xs text-zinc-600 dark:text-zinc-400">
          (Draft is empty.)
        </div>
      </Card>
    );
  }

  const headerChips: React.ReactNode[] = [];
  if (compose.threadId) headerChips.push(<Chip key="reply">Reply</Chip>);
  if (compose.pendingSendConfirmation)
    headerChips.push(
      <Chip key="confirm" tone="blue">
        Confirm send
      </Chip>,
    );

  return (
    <Card
      title="Draft preview"
      right={
        <div className="flex items-center gap-2">
          {headerChips.length ? (
            <div className="hidden gap-2 md:flex">{headerChips}</div>
          ) : null}
          <button
            type="button"
            className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
            onClick={() => void runActions([{ type: "OPEN_COMPOSE" }])}
          >
            {composeOpen && !composeMinimized ? "Open" : "Edit"}
          </button>
        </div>
      }
    >
      <div className="space-y-2 text-xs text-zinc-700 dark:text-zinc-200">
        {compose.to.trim() ? (
          <div className="truncate">
            <span className="text-zinc-500 dark:text-zinc-400">To:</span>{" "}
            {compose.to}
          </div>
        ) : null}
        {compose.cc.trim() ? (
          <div className="truncate">
            <span className="text-zinc-500 dark:text-zinc-400">Cc:</span>{" "}
            {compose.cc}
          </div>
        ) : null}
        {compose.bcc.trim() ? (
          <div className="truncate">
            <span className="text-zinc-500 dark:text-zinc-400">Bcc:</span>{" "}
            {compose.bcc}
          </div>
        ) : null}
        {compose.subject.trim() ? (
          <div className="truncate">
            <span className="text-zinc-500 dark:text-zinc-400">Subject:</span>{" "}
            {compose.subject}
          </div>
        ) : null}

        {compose.body.trim() ? (
          <div className="line-clamp-6 whitespace-pre-wrap rounded-lg border border-zinc-200 bg-white p-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
            {compose.body.slice(0, 900)}
          </div>
        ) : null}

        {compose.attachments.length ? (
          <div className="flex flex-wrap gap-2">
            {compose.attachments.slice(0, 6).map((a) => (
              <Chip key={a.id}>{a.filename}</Chip>
            ))}
            {compose.attachments.length > 6 ? (
              <Chip key="more">+{compose.attachments.length - 6} more</Chip>
            ) : null}
          </div>
        ) : null}
      </div>
    </Card>
  );
}

export function AssistantRichBlocks(props: { actions: UiAction[] }) {
  const plan = useMemo(() => {
    const hasFilters = props.actions.some(
      (a) =>
        a.type === "APPLY_FILTERS" ||
        a.type === "NAVIGATE_MAILBOX" ||
        a.type === "REFRESH_LIST",
    );

    const openMessageId = (() => {
      for (let i = props.actions.length - 1; i >= 0; i -= 1) {
        const a = props.actions[i];
        if (a.type === "OPEN_MESSAGE") return a.id;
      }
      return null;
    })();

    const hasDraft = props.actions.some(
      (a) => a.type === "OPEN_COMPOSE" || a.type === "TYPE_COMPOSE" || a.type === "SET_COMPOSE_META",
    );

    return { hasFilters, openMessageId, hasDraft };
  }, [props.actions]);

  if (!plan.hasFilters && !plan.openMessageId && !plan.hasDraft) return null;

  return (
    <div className="space-y-2">
      {plan.hasFilters ? <FiltersSummaryCard /> : null}
      {plan.openMessageId ? <EmailPreviewCard id={plan.openMessageId} /> : null}
      {plan.hasDraft ? <DraftPreviewCard /> : null}
    </div>
  );
}

