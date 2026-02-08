import { MailShell } from "@/components/mail/MailShell";
import { ContinueWithGoogleButton } from "@/components/auth/ContinueWithGoogleButton";
import { ThemeToggleButton } from "@/components/theme/ThemeToggleButton";
import { getServerAuthSession } from "@/lib/serverSession";

export default async function Home() {
  const session = await getServerAuthSession();
  if (session?.user?.email) {
    return <MailShell />;
  }

  return (
    <div className="relative min-h-screen bg-[var(--background)] font-sans text-[var(--foreground)]">
      <div className="absolute right-6 top-6">
        <ThemeToggleButton />
      </div>
      <main className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-14">
        <header className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs text-zinc-700 shadow-sm dark:text-zinc-200">
            <span className="font-semibold">Processity</span>
            <span className="text-zinc-500 dark:text-zinc-400">AI‑Powered Mail</span>
          </div>
          <h1 className="text-balance text-4xl font-semibold tracking-tight md:text-5xl">
            Your Gmail inbox, with an assistant that drives the UI.
          </h1>
          <p className="max-w-2xl text-pretty text-base leading-7 text-zinc-600 dark:text-zinc-400">
            Connect Gmail to browse Inbox/Sent, open messages, compose and send,
            and let the assistant draft replies, apply filters, and navigate your
            mailbox in real time.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <div className="text-sm font-semibold">Assistant actions</div>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Compose, search/filter, open latest matching emails, and prefill
              context‑aware replies.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <div className="text-sm font-semibold">Real‑time sync</div>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Gmail watch → Pub/Sub push → mailbox version bump → UI refresh,
              built for serverless deployments.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
            <div className="text-sm font-semibold">Gmail‑native search</div>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Filters map cleanly to Gmail query language for fast, expressive
              retrieval.
            </p>
          </div>
        </section>

        <section className="max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="text-sm font-semibold">Sign in</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Continue with Google to connect your Gmail account.
          </p>
          <div className="mt-5">
            <ContinueWithGoogleButton callbackUrl="/" />
          </div>
          <p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            We request Gmail permissions to read, modify, and send mail on your
            behalf.
          </p>
        </section>
      </main>
    </div>
  );
}
