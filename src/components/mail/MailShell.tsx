"use client";

import { useEffect } from "react";
import { signIn, signOut, useSession } from "next-auth/react";

import { listMessages, getMessageDetail } from "@/lib/mail/api";
import { useMailboxVersion } from "@/lib/hooks/useMailboxVersion";
import { MailboxNav } from "@/components/mail/MailboxNav";
import { FiltersBar } from "@/components/mail/FiltersBar";
import { MessageList } from "@/components/mail/MessageList";
import { MessageDetail } from "@/components/mail/MessageDetail";
import { ComposeForm } from "@/components/mail/ComposeForm";
import { AssistantPanel } from "@/components/assistant/AssistantPanel";
import { useMailUiStore } from "@/store/mailUiStore";

export function MailShell() {
  const { data: session, status } = useSession();

  const mailbox = useMailUiStore((s) => s.mailbox);
  const mode = useMailUiStore((s) => s.mode);
  const composeOpen = useMailUiStore((s) => s.composeOpen);
  const filters = useMailUiStore((s) => s.filters);
  const listRefreshNonce = useMailUiStore((s) => s.listRefreshNonce);

  const selectedMessageId = useMailUiStore((s) => s.selectedMessageId);

  const setMessages = useMailUiStore((s) => s.setMessages);
  const setIsLoadingList = useMailUiStore((s) => s.setIsLoadingList);
  const setListError = useMailUiStore((s) => s.setListError);

  const setMessageDetail = useMailUiStore((s) => s.setMessageDetail);
  const setIsLoadingDetail = useMailUiStore((s) => s.setIsLoadingDetail);
  const setDetailError = useMailUiStore((s) => s.setDetailError);

  useMailboxVersion({ enabled: status === "authenticated", intervalMs: 3000 });

  useEffect(() => {
    if (status !== "authenticated") return;

    let cancelled = false;

    const run = async () => {
      setIsLoadingList(true);
      setListError(null);
      try {
        const res = await listMessages({
          mailbox,
          from: filters.from.trim() || undefined,
          keyword: filters.keyword.trim() || undefined,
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
    filters.from,
    filters.keyword,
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
      setIsLoadingDetail(true);
      setDetailError(null);
      setMessageDetail(null);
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
    setDetailError,
    setIsLoadingDetail,
    setMessageDetail,
  ]);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 font-sans text-zinc-950 dark:bg-black dark:text-zinc-50">
        <div className="text-sm text-zinc-600 dark:text-zinc-400">Loading…</div>
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 font-sans text-zinc-950 dark:bg-black dark:text-zinc-50">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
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
    <div className="flex h-screen overflow-hidden bg-zinc-50 font-sans text-zinc-950 dark:bg-black dark:text-zinc-50">
      <aside className="hidden w-72 shrink-0 flex-col border-r border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950 md:flex">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">Mail</div>
            <div className="text-xs text-zinc-600 dark:text-zinc-400">
              {session.user?.email ?? ""}
            </div>
          </div>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            onClick={() => void signOut({ callbackUrl: "/" })}
          >
            Sign out
          </button>
        </div>

        <div className="mt-4">
          <MailboxNav />
        </div>

        <div className="mt-4">
          <FiltersBar />
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950 md:hidden">
          <div className="text-sm font-semibold">Mail</div>
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            onClick={() => void signOut({ callbackUrl: "/" })}
          >
            Sign out
          </button>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-0 md:grid-cols-[1fr_360px]">
          <section className="relative min-h-0 min-w-0 border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
            {mode === "list" && <MessageList />}
            {mode === "detail" && <MessageDetail />}
            {composeOpen && <ComposeForm />}
          </section>

          <aside className="hidden min-h-0 bg-zinc-50 p-4 dark:bg-black md:block">
            <AssistantPanel />
          </aside>
        </div>
      </main>
    </div>
  );
}

