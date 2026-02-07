"use client";

import { useEffect, useRef } from "react";

import { useMailUiStore } from "@/store/mailUiStore";

export function useMailboxVersion(args: { enabled: boolean; intervalMs?: number }) {
  const bumpListRefreshNonce = useMailUiStore((s) => s.bumpListRefreshNonce);
  const intervalMs = args.intervalMs ?? 3000;

  const lastVersionRef = useRef<number | null>(null);

  useEffect(() => {
    if (!args.enabled) return;

    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch("/api/mail/version", { method: "GET" });
        if (!res.ok) return;
        const json = (await res.json()) as { mailboxVersion: number };
        if (cancelled) return;

        const current = lastVersionRef.current;
        if (current == null) {
          lastVersionRef.current = json.mailboxVersion;
          return;
        }

        if (json.mailboxVersion > current) {
          lastVersionRef.current = json.mailboxVersion;
          bumpListRefreshNonce();
        }
      } catch {
        // Ignore transient errors.
      }
    };

    void poll();
    const id = setInterval(() => void poll(), intervalMs);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [args.enabled, bumpListRefreshNonce, intervalMs]);
}

