"use client";

import { ContinueWithGoogleButton } from "@/components/auth/ContinueWithGoogleButton";
import { ThemeToggleButton } from "@/components/theme/ThemeToggleButton";

export default function SignInPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[var(--background)] px-6 font-sans text-[var(--foreground)]">
      <div className="absolute right-6 top-6">
        <ThemeToggleButton />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Connect your Gmail account to load Inbox/Sent and enable the assistant
          to draft emails and search your mailbox.
        </p>

        <div className="mt-6">
          <ContinueWithGoogleButton callbackUrl="/" />
        </div>
      </div>
    </div>
  );
}

