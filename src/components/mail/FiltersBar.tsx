"use client";

import { useMailUiStore } from "@/store/mailUiStore";

export function FiltersBar() {
  const filters = useMailUiStore((s) => s.filters);
  const setFilters = useMailUiStore((s) => s.setFilters);
  const resetFilters = useMailUiStore((s) => s.resetFilters);
  const bumpListRefreshNonce = useMailUiStore((s) => s.bumpListRefreshNonce);

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">Filters</div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-full px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-[var(--surface-2)] dark:text-zinc-300"
            onClick={resetFilters}
          >
            Reset
          </button>
          <button
            type="button"
            className="rounded-full px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-[var(--surface-2)] dark:text-zinc-300"
            onClick={bumpListRefreshNonce}
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3">
        <label className="grid gap-1">
          <span className="text-xs text-zinc-600 dark:text-zinc-400">From</span>
          <input
            className="h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
            value={filters.from}
            onChange={(e) => setFilters({ from: e.target.value })}
            placeholder="sarah@example.com"
          />
        </label>

        <label className="grid gap-1">
          <span className="text-xs text-zinc-600 dark:text-zinc-400">
            Keyword
          </span>
          <input
            className="h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
            value={filters.keyword}
            onChange={(e) => setFilters({ keyword: e.target.value })}
            placeholder="project update"
          />
        </label>

        <label className="grid gap-1">
          <span className="text-xs text-zinc-600 dark:text-zinc-400">
            Date range
          </span>
          <select
            className="h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
            value={filters.newerThanDays}
            onChange={(e) =>
              setFilters({
                newerThanDays: Number(e.target.value),
                ...(Number(e.target.value) > 0 ? { after: "", before: "" } : {}),
              })
            }
          >
            <option value={10}>Last 10 days</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={0}>Custom (after/before)</option>
          </select>
        </label>

        {filters.newerThanDays === 0 ? (
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                After
              </span>
              <input
                type="date"
                className="h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
                value={filters.after}
                onChange={(e) => setFilters({ after: e.target.value })}
              />
            </label>
            <label className="grid gap-1">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                Before
              </span>
              <input
                type="date"
                className="h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/30"
                value={filters.before}
                onChange={(e) => setFilters({ before: e.target.value })}
              />
            </label>
          </div>
        ) : null}

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-zinc-300 bg-white text-blue-600 dark:border-zinc-700 dark:bg-zinc-950"
            checked={filters.unreadOnly}
            onChange={(e) => setFilters({ unreadOnly: e.target.checked })}
          />
          <span className="text-zinc-700 dark:text-zinc-300">
            Unread only
          </span>
        </label>
      </div>
    </div>
  );
}

