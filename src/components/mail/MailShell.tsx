"use client";

import { useEffect, useRef, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";

import { listMessages, getMessageDetail, getThreadDetail } from "@/lib/mail/api";
import { useMailboxVersion } from "@/lib/hooks/useMailboxVersion";
import { MailboxNav } from "@/components/mail/MailboxNav";
import { FiltersBar } from "@/components/mail/FiltersBar";
import { MessageList } from "@/components/mail/MessageList";
import { MessageDetail } from "@/components/mail/MessageDetail";
import { ComposeForm } from "@/components/mail/ComposeForm";
import { AssistantPanel } from "@/components/assistant/AssistantPanel";
import { useMailUiStore } from "@/store/mailUiStore";
import { IconLogOut, IconMenu, IconSearch, IconSliders } from "@/components/ui/Icons";
import { ThemeToggleButton } from "@/components/theme/ThemeToggleButton";

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [delayMs, value]);

  return debounced;
}

export function MailShell() {
  const { data: session, status } = useSession();

  const mailbox = useMailUiStore((s) => s.mailbox);
  const mode = useMailUiStore((s) => s.mode);
  const composeOpen = useMailUiStore((s) => s.composeOpen);
  const filters = useMailUiStore((s) => s.filters);
  const setFilters = useMailUiStore((s) => s.setFilters);
  const listRefreshNonce = useMailUiStore((s) => s.listRefreshNonce);
  const detailRefreshNonce = useMailUiStore((s) => s.detailRefreshNonce);

  const selectedMessageId = useMailUiStore((s) => s.selectedMessageId);
  const messageDetail = useMailUiStore((s) => s.messageDetail);
  const threadId = useMailUiStore((s) => s.threadId);
  const threadMessages = useMailUiStore((s) => s.threadMessages);

  const setMessages = useMailUiStore((s) => s.setMessages);
  const setIsLoadingList = useMailUiStore((s) => s.setIsLoadingList);
  const setListError = useMailUiStore((s) => s.setListError);

  const setMessageDetail = useMailUiStore((s) => s.setMessageDetail);
  const setIsLoadingDetail = useMailUiStore((s) => s.setIsLoadingDetail);
  const setDetailError = useMailUiStore((s) => s.setDetailError);

  const setThread = useMailUiStore((s) => s.setThread);
  const setIsLoadingThread = useMailUiStore((s) => s.setIsLoadingThread);
  const setThreadError = useMailUiStore((s) => s.setThreadError);

  const [showFilters, setShowFilters] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const lastDetailIdRef = useRef<string | null>(null);

  useMailboxVersion({ enabled: status === "authenticated", intervalMs: 3000 });

  const debouncedFrom = useDebouncedValue(filters.from, 250);
  const debouncedKeyword = useDebouncedValue(filters.keyword, 250);

  useEffect(() => {
    if (status !== "authenticated") return;

    let cancelled = false;

    const run = async () => {
      setIsLoadingList(true);
      setListError(null);
      try {
        const res = await listMessages({
          mailbox,
          from: debouncedFrom.trim() || undefined,
          keyword: debouncedKeyword.trim() || undefined,
          unreadOnly: filters.unreadOnly || undefined,
          newerThanDays: filters.newerThanDays > 0 ? filters.newerThanDays : undefined,
          after: filters.newerThanDays === 0 && filters.after ? filters.after : undefined,
          before: filters.newerThanDays === 0 && filters.before ? filters.before : undefined,
          pageToken: null,
        });

        if (cancelled) return;
        setMessages(res.messages, res.nextPageToken);
      } catch (err) {
        if (cancelled) return;
        setListError(err instanceof Error ? err.message : "Failed to load messages");
      } finally {
        if (cancelled) return;
        setIsLoadingList(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    status,
    mailbox,
    debouncedFrom,
    debouncedKeyword,
    filters.unreadOnly,
    filters.newerThanDays,
    filters.after,
    filters.before,
    listRefreshNonce,
    setIsLoadingList,
    setListError,
    setMessages,
  ]);

  useEffect(() => {
    if (status !== "authenticated") return;
    if (mode !== "detail" || !selectedMessageId) return;

    let cancelled = false;

    const run = async () => {
      const isNewSelection = lastDetailIdRef.current !== selectedMessageId;
      lastDetailIdRef.current = selectedMessageId;

      setIsLoadingDetail(true);
      setDetailError(null);
      // Only clear the current message when the selection changes. This prevents
      // "re-opening" the same message (e.g. from Assistant actions) from
      // blanking the detail pane.
      if (isNewSelection) setMessageDetail(null);
      try {
        const message = await getMessageDetail(selectedMessageId);
        if (cancelled) return;
        setMessageDetail(message);
      } catch (err) {
        if (cancelled) return;
        setDetailError(err instanceof Error ? err.message : "Failed to load message");
      } finally {
        if (cancelled) return;
        setIsLoadingDetail(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    status,
    mode,
    selectedMessageId,
    detailRefreshNonce,
    setDetailError,
    setIsLoadingDetail,
    setMessageDetail,
  ]);

  useEffect(() => {
    if (status !== "authenticated") return;
    if (mode !== "detail") return;
    const openThreadId = messageDetail?.threadId;
    if (!openThreadId) return;

    // If we already have the thread loaded, don't refetch.
    if (threadId === openThreadId && threadMessages?.length) return;

    let cancelled = false;

    const run = async () => {
      setIsLoadingThread(true);
      setThreadError(null);
      setThread(openThreadId, null);
      try {
        const res = await getThreadDetail(openThreadId);
        if (cancelled) return;
        setThread(res.threadId, res.messages);
      } catch (err) {
        if (cancelled) return;
        setThreadError(err instanceof Error ? err.message : "Failed to load thread");
      } finally {
        if (cancelled) return;
        setIsLoadingThread(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    status,
    mode,
    messageDetail?.threadId,
    threadId,
    threadMessages?.length,
    setIsLoadingThread,
    setThread,
    setThreadError,
  ]);

  if (status === "loading") {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[var(--background)] px-6 font-sans text-[var(--foreground)]">
        <div className="absolute right-6 top-6">
          <ThemeToggleButton />
        </div>
        <div className="text-sm text-zinc-600 dark:text-zinc-400">Loading…</div>
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[var(--background)] px-6 font-sans text-[var(--foreground)]">
        <div className="absolute right-6 top-6">
          <ThemeToggleButton />
        </div>
        <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h1 className="text-xl font-semibold tracking-tight">
            Processity Mail App
          </h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Sign in to connect Gmail and enable the AI assistant to drive the
            interface.
          </p>
          <button
            type="button"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            onClick={() => void signIn("google", { callbackUrl: "/" })}
          >
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-[var(--background)] font-sans text-zinc-950 dark:text-zinc-50">
      <header className="flex h-14 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)]/85 px-4 backdrop-blur">
        <button
          type="button"
          className="inline-flex rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900 md:hidden"
          aria-label="Menu"
          title="Menu"
          onClick={() => setMobileNavOpen(true)}
        >
          <IconMenu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <div className="text-sm font-semibold tracking-tight">Processity Mail</div>
        </div>

        <div className="flex flex-1 items-center justify-center">
          <div className="flex w-full max-w-2xl items-center gap-2 rounded-full bg-[var(--surface-2)] px-4 py-2 text-sm text-zinc-900 shadow-sm dark:text-zinc-50">
            <IconSearch className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
            <input
              value={filters.keyword}
              onChange={(e) => setFilters({ keyword: e.target.value })}
              placeholder="Search mail"
              className="w-full bg-transparent outline-none placeholder:text-zinc-500 dark:placeholder:text-zinc-400"
              aria-label="Search mail"
            />
            <button
              type="button"
              className="rounded-full p-1.5 text-zinc-600 hover:bg-white/60 dark:text-zinc-300 dark:hover:bg-black/30"
              aria-label={showFilters ? "Hide filters" : "Show filters"}
              title={showFilters ? "Hide filters" : "Show filters"}
              onClick={() => setShowFilters((v) => !v)}
            >
              <IconSliders className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden max-w-[280px] truncate text-xs text-zinc-600 dark:text-zinc-300 md:block">
            {session.user?.email ?? ""}
          </div>
          <ThemeToggleButton />
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-zinc-700 shadow-sm hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-900"
            onClick={() => void signOut({ callbackUrl: "/" })}
          >
            <IconLogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close menu"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="absolute left-0 top-0 h-full w-80 max-w-[85vw] overflow-auto bg-[var(--background)] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">Mail</div>
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-[var(--surface-2)] dark:text-zinc-200"
                onClick={() => setMobileNavOpen(false)}
              >
                Close
              </button>
            </div>
            <div className="mt-4 flex flex-col gap-3">
              <MailboxNav />
              <FiltersBar />
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 gap-4 px-4 py-4">
        <aside className="hidden w-72 shrink-0 flex-col gap-3 md:flex">
          <MailboxNav />
          {showFilters ? <FiltersBar /> : null}
        </aside>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-[1fr_380px]">
          <section className="relative min-h-0 min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
            {mode === "list" && <MessageList />}
            {mode === "detail" && <MessageDetail />}
            {composeOpen && <ComposeForm />}
          </section>

          <aside className="hidden min-h-0 md:block">
            <AssistantPanel />
          </aside>
        </div>
      </div>
    </div>
  );
}

