"use client";

import { signIn } from "next-auth/react";

export function ContinueWithGoogleButton(props: { callbackUrl?: string }) {
  const callbackUrl = props.callbackUrl ?? "/";

  return (
    <button
      type="button"
      className="inline-flex w-full items-center justify-center rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
      onClick={() => void signIn("google", { callbackUrl })}
    >
      Continue with Google
    </button>
  );
}

