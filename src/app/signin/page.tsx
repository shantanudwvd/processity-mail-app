"use client";

import { ContinueWithGoogleButton } from "@/components/auth/ContinueWithGoogleButton";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 font-sans text-zinc-950 dark:bg-black dark:text-zinc-50">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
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

