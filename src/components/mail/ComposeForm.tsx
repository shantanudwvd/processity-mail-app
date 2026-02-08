"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { sendEmail } from "@/lib/mail/api";
import { useMailUiStore } from "@/store/mailUiStore";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const rounded = unit === 0 ? Math.round(size) : Math.round(size * 10) / 10;
  return `${rounded} ${units[unit]}`;
}

function makeId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
  }
}

async function readFileAsDataUrl(file: File): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read attachment"));
    reader.readAsDataURL(file);
  });
}

function formatDraftSavedAt(ms: number | null): string {
  if (!ms) return "";
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return "";
  }
}

function escapeHtmlText(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizeLinkUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:")) return null;

  let url = trimmed;
  if (url.startsWith("//")) url = `https:${url}`;
  else if (
    !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(url) &&
    url.includes("@") &&
    !url.includes(" ") &&
    !url.includes("/")
  ) {
    url = `mailto:${url}`;
  } else if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(url)) {
    url = `https://${url}`;
  }

  try {
    new URL(url);
    return url;
  } catch {
    return null;
  }
}

export function ComposeForm() {
  const compose = useMailUiStore((s) => s.compose);
  const setCompose = useMailUiStore((s) => s.setCompose);
  const resetCompose = useMailUiStore((s) => s.resetCompose);
  const composeMinimized = useMailUiStore((s) => s.composeMinimized);
  const minimizeCompose = useMailUiStore((s) => s.minimizeCompose);
  const restoreCompose = useMailUiStore((s) => s.restoreCompose);
  const hideCompose = useMailUiStore((s) => s.hideCompose);
  const discardCompose = useMailUiStore((s) => s.discardCompose);
  const addComposeAttachments = useMailUiStore((s) => s.addComposeAttachments);
  const removeComposeAttachment = useMailUiStore((s) => s.removeComposeAttachment);
  const bumpListRefreshNonce = useMailUiStore((s) => s.bumpListRefreshNonce);

  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkDialogText, setLinkDialogText] = useState("");
  const [linkDialogUrl, setLinkDialogUrl] = useState("");
  const [linkDialogError, setLinkDialogError] = useState<string | null>(null);
  const attachInputRef = useRef<HTMLInputElement | null>(null);
  const inlineImageInputRef = useRef<HTMLInputElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const linkUrlInputRef = useRef<HTMLInputElement | null>(null);
  const linkSelectionRangeRef = useRef<Range | null>(null);
  const linkSelectionTextRef = useRef<string>("");
  const lastAppliedHtmlRef = useRef<string>("");
  const saveAbortRef = useRef<AbortController | null>(null);
  const [editorEmpty, setEditorEmpty] = useState(true);

  useEffect(() => {
    if (!linkDialogOpen) return;
    requestAnimationFrame(() => linkUrlInputRef.current?.focus());
  }, [linkDialogOpen]);

  useEffect(() => {
    if (compose.cc.trim()) setShowCc(true);
    if (compose.bcc.trim()) setShowBcc(true);
  }, [compose.bcc, compose.cc]);

  const title = useMemo(() => compose.subject.trim() || "New message", [compose.subject]);
  const subtitle = useMemo(
    () => (compose.to.trim() ? `To: ${compose.to.trim()}` : ""),
    [compose.to],
  );
  const attachmentsTotalBytes = useMemo(
    () => compose.attachments.reduce((sum, a) => sum + (a.size || 0), 0),
    [compose.attachments],
  );

  const syncEditorToStore = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const text = el.innerText;
    const html = el.innerHTML;
    setEditorEmpty(!text.trim());
    setCompose({ body: text, bodyHtml: html });
    lastAppliedHtmlRef.current = html;
  }, [setCompose]);

  const exec = useCallback(
    (command: string, value?: string) => {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      document.execCommand(command, false, value);
      syncEditorToStore();
    },
    [syncEditorToStore],
  );

  const openLinkDialog = useCallback(() => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    let selectedText = "";
    let range: Range | null = null;

    if (editor && sel && sel.rangeCount > 0) {
      const next = sel.getRangeAt(0);
      if (editor.contains(next.commonAncestorContainer)) {
        range = next.cloneRange();
        selectedText = sel.toString();
      }
    }

    linkSelectionRangeRef.current = range;
    linkSelectionTextRef.current = selectedText;
    setLinkDialogText(selectedText);
    setLinkDialogUrl("");
    setLinkDialogError(null);
    setLinkDialogOpen(true);
  }, []);

  const applyLink = useCallback(() => {
    const normalized = normalizeLinkUrl(linkDialogUrl);
    if (!normalized) {
      setLinkDialogError("Enter a valid URL (https://…, mailto:…, tel:…)");
      return;
    }

    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      if (linkSelectionRangeRef.current) sel.addRange(linkSelectionRangeRef.current);
    }

    const selectedText = linkSelectionTextRef.current.trim();
    const requestedText = linkDialogText.trim();
    const range = linkSelectionRangeRef.current;
    const canWrapSelection =
      Boolean(range) && !range!.collapsed && requestedText === selectedText && selectedText.length > 0;

    if (canWrapSelection) {
      exec("createLink", normalized);
    } else {
      const displayText = requestedText || selectedText || normalized;
      exec(
        "insertHTML",
        `<a href="${escapeHtmlText(normalized)}">${escapeHtmlText(displayText)}</a>`,
      );
    }

    setLinkDialogOpen(false);
    setLinkDialogUrl("");
    setLinkDialogError(null);
    linkSelectionRangeRef.current = null;
    linkSelectionTextRef.current = "";
  }, [exec, linkDialogText, linkDialogUrl]);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const nextHtml = compose.bodyHtml || "";
    if (nextHtml === lastAppliedHtmlRef.current) return;
    if (document.activeElement === el) return;
    el.innerHTML = nextHtml;
    lastAppliedHtmlRef.current = nextHtml;
    setEditorEmpty(!el.innerText.trim());
  }, [compose.bodyHtml]);

  useEffect(() => {
    const hasContent =
      Boolean(compose.to.trim()) ||
      Boolean(compose.cc.trim()) ||
      Boolean(compose.bcc.trim()) ||
      Boolean(compose.subject.trim()) ||
      Boolean(compose.body.trim()) ||
      Boolean(compose.bodyHtml.trim()) ||
      compose.attachments.length > 0;

    if (!hasContent) return;

    const handle = window.setTimeout(() => {
      saveAbortRef.current?.abort();
      const controller = new AbortController();
      saveAbortRef.current = controller;

      setCompose({ draftStatus: "saving", draftError: null });

      void (async () => {
        const res = await fetch("/api/mail/draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            draftId: compose.draftId,
            to: compose.to,
            cc: compose.cc,
            bcc: compose.bcc,
            subject: compose.subject,
            body: compose.body,
            bodyHtml: compose.bodyHtml,
            attachments: compose.attachments.map((a) => ({
              filename: a.filename,
              mimeType: a.mimeType,
              size: a.size,
              contentBase64: a.contentBase64,
              disposition: a.disposition,
              contentId: a.contentId,
            })),
            threadId: compose.threadId,
            inReplyTo: compose.inReplyTo,
            references: compose.references,
          }),
          signal: controller.signal,
        });

        const json = (await res.json()) as
          | { draftId: string | null; messageId: string | null; threadId: string | null }
          | { error: string };

        if (!res.ok) {
          const msg = "error" in json ? json.error : "Failed to save draft";
          throw new Error(msg);
        }

        setCompose({
          draftId: "draftId" in json ? json.draftId : compose.draftId,
          draftStatus: "saved",
          draftError: null,
          draftLastSavedAtMs: Date.now(),
        });
      })().catch((err) => {
        if (controller.signal.aborted) return;
        setCompose({
          draftStatus: "error",
          draftError: err instanceof Error ? err.message : "Failed to save draft",
        });
      });
    }, 900);

    return () => window.clearTimeout(handle);
  }, [
    compose.attachments,
    compose.bcc,
    compose.body,
    compose.bodyHtml,
    compose.cc,
    compose.draftId,
    compose.inReplyTo,
    compose.references,
    compose.subject,
    compose.threadId,
    compose.to,
    setCompose,
  ]);

  const attachFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setError(null);

      const next: {
        id: string;
        filename: string;
        mimeType: string;
        size: number;
        contentBase64: string;
        disposition: "attachment" | "inline";
        contentId: string | null;
      }[] = [];

      for (const file of files) {
        const dataUrl = await readFileAsDataUrl(file);
        const match = /^data:(.*?);base64,(.*)$/.exec(dataUrl);
        const mimeType = match?.[1] || file.type || "application/octet-stream";
        const contentBase64 = match?.[2] || "";

        next.push({
          id: makeId(),
          filename: file.name || "attachment",
          mimeType,
          size: file.size,
          contentBase64,
          disposition: "attachment",
          contentId: null,
        });
      }

      if (next.length > 0) addComposeAttachments(next);
    },
    [addComposeAttachments],
  );

  const insertInlineImages = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setError(null);

      const next: {
        id: string;
        filename: string;
        mimeType: string;
        size: number;
        contentBase64: string;
        disposition: "attachment" | "inline";
        contentId: string | null;
      }[] = [];

      for (const file of files) {
        const dataUrl = await readFileAsDataUrl(file);
        const match = /^data:(.*?);base64,(.*)$/.exec(dataUrl);
        const mimeType = match?.[1] || file.type || "application/octet-stream";
        const contentBase64 = match?.[2] || "";

        const contentId = `${makeId()}@processity.local`;
        next.push({
          id: makeId(),
          filename: file.name || "image",
          mimeType,
          size: file.size,
          contentBase64,
          disposition: "inline",
          contentId,
        });

        exec(
          "insertHTML",
          `<img src="cid:${contentId}" alt="${(file.name || "image")
            .replaceAll('"', "&quot;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")}" style="max-width: 100%; height: auto;" />`,
        );
      }

      if (next.length > 0) addComposeAttachments(next);
      syncEditorToStore();
    },
    [addComposeAttachments, exec, syncEditorToStore],
  );

  if (composeMinimized) {
    return (
      <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-30 flex sm:left-auto sm:right-4 sm:w-[420px]">
        <div className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2 shadow-lg dark:border-zinc-800 dark:bg-zinc-950">
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left text-sm font-medium text-zinc-900 hover:underline dark:text-zinc-100"
            onClick={restoreCompose}
            title={subtitle ? `${title} — ${subtitle}` : title}
          >
            <span className="truncate">{title}</span>
            {subtitle ? (
              <span className="ml-2 truncate text-xs font-normal text-zinc-500 dark:text-zinc-400">
                {subtitle}
              </span>
            ) : null}
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="rounded-lg px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
              onClick={hideCompose}
              aria-label="Close (keep draft)"
              title="Close (keeps draft locally)"
            >
              Close
            </button>
            <button
              type="button"
              className="rounded-lg px-2 py-1 text-xs text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/30"
              onClick={() => {
                void (async () => {
                  setError(null);
                  if (compose.draftId) {
                    try {
                      await fetch("/api/mail/draft", {
                        method: "DELETE",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ draftId: compose.draftId }),
                      });
                    } catch {
                      // best-effort
                    }
                  }
                  discardCompose();
                })();
              }}
              aria-label="Discard draft"
              title="Discard draft"
            >
              Discard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-30 flex sm:left-auto sm:right-4 sm:w-[560px]">
      <div className="pointer-events-auto relative flex h-[520px] w-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{title}</div>
            {subtitle ? (
              <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                {subtitle}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              className="rounded-lg px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
              onClick={minimizeCompose}
              aria-label="Minimize"
              title="Minimize"
            >
              Minimize
            </button>
            <button
              type="button"
              className="rounded-lg px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
              onClick={hideCompose}
              aria-label="Close (keep draft)"
              title="Close (keeps draft locally)"
            >
              Close
            </button>
            <button
              type="button"
              className="rounded-lg px-2 py-1 text-xs text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/30"
              onClick={() => {
                void (async () => {
                  setError(null);
                  if (compose.draftId) {
                    try {
                      await fetch("/api/mail/draft", {
                        method: "DELETE",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ draftId: compose.draftId }),
                      });
                    } catch {
                      // best-effort
                    }
                  }
                  discardCompose();
                })();
              }}
              aria-label="Discard draft"
              title="Discard draft"
            >
              Discard
            </button>
          </div>
        </div>

        {linkDialogOpen ? (
          <div className="absolute inset-0 z-50">
            <button
              type="button"
              className="absolute inset-0 bg-black/40"
              aria-label="Close link dialog"
              onClick={() => {
                setLinkDialogOpen(false);
                setLinkDialogUrl("");
                setLinkDialogError(null);
                linkSelectionRangeRef.current = null;
                linkSelectionTextRef.current = "";
              }}
            />
            <div className="relative flex h-full items-center justify-center p-4">
              <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl">
                <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Insert link
                </div>
                <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  Add a URL and optional display text.
                </div>

                <form
                  className="mt-4 grid gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    applyLink();
                  }}
                >
                  <label className="grid gap-1">
                    <span className="text-xs text-zinc-600 dark:text-zinc-400">
                      Text
                    </span>
                    <input
                      className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
                      value={linkDialogText}
                      onChange={(e) => setLinkDialogText(e.target.value)}
                      placeholder="e.g. Project doc"
                    />
                  </label>

                  <label className="grid gap-1">
                    <span className="text-xs text-zinc-600 dark:text-zinc-400">
                      Link
                    </span>
                    <input
                      ref={linkUrlInputRef}
                      className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
                      value={linkDialogUrl}
                      onChange={(e) => setLinkDialogUrl(e.target.value)}
                      placeholder="https://example.com"
                    />
                  </label>

                  {linkDialogError ? (
                    <div className="text-xs text-red-700 dark:text-red-300">
                      {linkDialogError}
                    </div>
                  ) : null}

                  <div className="mt-1 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-zinc-950 hover:bg-zinc-50 dark:text-zinc-50 dark:hover:bg-zinc-900"
                      onClick={() => {
                        setLinkDialogOpen(false);
                        setLinkDialogUrl("");
                        setLinkDialogError(null);
                        linkSelectionRangeRef.current = null;
                        linkSelectionTextRef.current = "";
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                    >
                      Insert
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="border-b border-zinc-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-zinc-800 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        ) : null}

        {compose.pendingSendConfirmation ? (
          <div className="border-b border-zinc-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-zinc-800 dark:bg-amber-950/30 dark:text-amber-200">
            The assistant prepared this draft. Review it and click <b>Send</b>{" "}
            when ready.
          </div>
        ) : null}

        <form
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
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
                  cc: compose.cc.trim() || undefined,
                  bcc: compose.bcc.trim() || undefined,
                  subject: compose.subject,
                  body: compose.body,
                  bodyHtml: compose.bodyHtml || undefined,
                  attachments: compose.attachments.map((a) => ({
                    filename: a.filename,
                    mimeType: a.mimeType,
                    size: a.size,
                    contentBase64: a.contentBase64,
                    disposition: a.disposition,
                    contentId: a.contentId,
                  })),
                  draftId: compose.draftId,
                  threadId: compose.threadId,
                  inReplyTo: compose.inReplyTo,
                  references: compose.references,
                });

                resetCompose();
                hideCompose();
                bumpListRefreshNonce();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed to send.");
              } finally {
                setIsSending(false);
              }
            })();
          }}
        >
          <div className="px-4 py-4">
            <div className="grid gap-3">
              <label className="grid gap-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">
                    To
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="text-xs text-zinc-600 hover:underline dark:text-zinc-400"
                      onClick={() => setShowCc((v) => !v)}
                    >
                      Cc
                    </button>
                    <button
                      type="button"
                      className="text-xs text-zinc-600 hover:underline dark:text-zinc-400"
                      onClick={() => setShowBcc((v) => !v)}
                    >
                      Bcc
                    </button>
                  </div>
                </div>
                <input
                  className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
                  value={compose.to}
                  onChange={(e) => setCompose({ to: e.target.value })}
                  placeholder="john@example.com"
                  autoFocus
                />
              </label>

              {showCc ? (
                <label className="grid gap-1">
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">
                    Cc
                  </span>
                  <input
                    className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
                    value={compose.cc}
                    onChange={(e) => setCompose({ cc: e.target.value })}
                    placeholder="cc@example.com"
                  />
                </label>
              ) : null}

              {showBcc ? (
                <label className="grid gap-1">
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">
                    Bcc
                  </span>
                  <input
                    className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
                    value={compose.bcc}
                    onChange={(e) => setCompose({ bcc: e.target.value })}
                    placeholder="bcc@example.com"
                  />
                </label>
              ) : null}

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
            </div>
          </div>

          <div className="border-y border-zinc-200 px-4 py-2 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                onClick={() => exec("bold")}
                title="Bold"
              >
                <span className="font-semibold">B</span>
              </button>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                onClick={() => exec("italic")}
                title="Italic"
              >
                <span className="italic">I</span>
              </button>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                onClick={() => exec("underline")}
                title="Underline"
              >
                <span className="underline">U</span>
              </button>
              <div className="mx-1 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                onClick={() => exec("insertUnorderedList")}
                title="Bulleted list"
              >
                • List
              </button>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                onClick={() => exec("insertOrderedList")}
                title="Numbered list"
              >
                1. List
              </button>
              <div className="mx-1 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                onMouseDown={(e) => {
                  e.preventDefault();
                  openLinkDialog();
                }}
                onClick={(e) => {
                  // Open on keyboard activation (click.detail === 0), but don't clobber
                  // selection captured in onMouseDown for mouse clicks.
                  if (e.detail === 0) openLinkDialog();
                }}
                title="Insert link"
              >
                Link
              </button>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                onClick={() => exec("unlink")}
                title="Remove link"
              >
                Unlink
              </button>
              <div className="mx-1 h-4 w-px bg-zinc-200 dark:bg-zinc-800" />
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                onClick={() => exec("removeFormat")}
                title="Clear formatting"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
            <div className="grid gap-1">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                Body
              </span>
              <div className="relative">
                {editorEmpty ? (
                  <div className="pointer-events-none absolute left-3 top-2 text-sm text-zinc-400">
                    Write your message…
                  </div>
                ) : null}
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  className="min-h-[240px] rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
                  onInput={syncEditorToStore}
                  onBlur={syncEditorToStore}
                />
              </div>
            </div>
          </div>

          {compose.attachments.length > 0 ? (
            <div className="border-t border-zinc-200 px-4 py-2 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-zinc-600 dark:text-zinc-400">
                  Attachments ({compose.attachments.length},{" "}
                  {formatBytes(attachmentsTotalBytes)})
                </div>
              </div>
              <ul className="mt-2 max-h-28 space-y-2 overflow-auto">
                {compose.attachments.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-black"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="truncate text-xs font-medium text-zinc-950 dark:text-zinc-50">
                          {a.filename}
                        </div>
                        {a.disposition === "inline" ? (
                          <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                            INLINE
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-zinc-600 dark:text-zinc-400">
                        {a.mimeType} • {formatBytes(a.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="shrink-0 rounded-lg px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                      onClick={() => removeComposeAttachment(a.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <input
                    ref={attachInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      e.target.value = "";
                      void attachFiles(files);
                    }}
                  />
                  <input
                    ref={inlineImageInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      e.target.value = "";
                      void insertInlineImages(files);
                    }}
                  />

                  <button
                    type="button"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-950 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:hover:bg-zinc-900"
                    onClick={() => attachInputRef.current?.click()}
                    disabled={isSending}
                  >
                    Attach
                  </button>
                  <button
                    type="button"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-950 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:hover:bg-zinc-900"
                    onClick={() => inlineImageInputRef.current?.click()}
                    disabled={isSending}
                  >
                    Inline image
                  </button>

                  <div className="hidden text-xs text-zinc-500 dark:text-zinc-400 sm:block">
                    {compose.draftStatus === "saving"
                      ? "Saving…"
                      : compose.draftStatus === "saved"
                        ? `Saved ${formatDraftSavedAt(compose.draftLastSavedAtMs)}`
                        : compose.draftStatus === "error"
                          ? "Draft not saved"
                          : ""}
                    {compose.draftStatus === "error" && compose.draftError ? (
                      <span className="ml-2" title={compose.draftError}>
                        (details)
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                {isSending ? "Sending…" : "Send"}
              </button>
            </div>

            <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-400 sm:hidden">
              {compose.draftStatus === "saving"
                ? "Saving…"
                : compose.draftStatus === "saved"
                  ? `Saved ${formatDraftSavedAt(compose.draftLastSavedAtMs)}`
                  : compose.draftStatus === "error"
                    ? "Draft not saved"
                    : ""}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

