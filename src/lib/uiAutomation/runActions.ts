"use client";

import type { UiAction } from "@/lib/assistant/schema";
import { useMailUiStore } from "@/store/mailUiStore";

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

async function typeComposeField(
  field: "to" | "cc" | "bcc" | "subject" | "body",
  value: string,
) {
  const store = useMailUiStore.getState();
  store.setCompose({ [field]: "" } as never);

  const maxSlowChars = field === "body" ? 140 : 80;
  const slowText = value.slice(0, maxSlowChars);
  const rest = value.slice(maxSlowChars);

  let current = "";
  for (const ch of slowText) {
    current += ch;
    store.setCompose({ [field]: current } as never);
    await sleep(12);
  }

  if (rest) {
    store.setCompose({ [field]: current + rest } as never);
  }
}

export async function runActions(actions: UiAction[]) {
  const store = useMailUiStore.getState();

  for (const action of actions) {
    switch (action.type) {
      case "NAVIGATE_MAILBOX": {
        store.setMailbox(action.mailbox);
        break;
      }
      case "BACK_TO_LIST": {
        store.backToList();
        break;
      }
      case "APPLY_FILTERS": {
        const next: Record<string, unknown> = {};

        if (typeof action.from === "string") next.from = action.from;
        if (typeof action.keyword === "string") next.keyword = action.keyword;
        if (typeof action.unreadOnly === "boolean") next.unreadOnly = action.unreadOnly;

        if (typeof action.newerThanDays === "number") {
          next.newerThanDays = action.newerThanDays;
          next.after = "";
          next.before = "";
        } else if (typeof action.after === "string" || typeof action.before === "string") {
          next.newerThanDays = 0;
          if (typeof action.after === "string") next.after = action.after;
          if (typeof action.before === "string") next.before = action.before;
        }

        store.setFilters(next as never);
        break;
      }
      case "REFRESH_LIST": {
        store.bumpListRefreshNonce();
        break;
      }
      case "OPEN_MESSAGE": {
        store.openMessage(action.id);
        break;
      }
      case "OPEN_COMPOSE": {
        // OPEN_COMPOSE should start from a clean draft to avoid reusing stale
        // recipients/attachments from a previously closed compose window.
        store.openCompose({});
        break;
      }
      case "TYPE_COMPOSE": {
        await typeComposeField(action.field, action.value);
        break;
      }
      case "SET_COMPOSE_META": {
        store.setCompose({
          threadId:
            action.threadId === undefined ? store.compose.threadId : action.threadId,
          inReplyTo:
            action.inReplyTo === undefined ? store.compose.inReplyTo : action.inReplyTo,
          references:
            action.references === undefined ? store.compose.references : action.references,
          pendingSendConfirmation:
            action.pendingSendConfirmation === undefined
              ? store.compose.pendingSendConfirmation
              : action.pendingSendConfirmation,
        });
        break;
      }
      case "OPEN_LATEST_MATCHING": {
        // Server should resolve this into OPEN_MESSAGE; ignore if it reaches the client.
        break;
      }
      default: {
        // Exhaustive check
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const _never: never = action;
      }
    }

    // Small yield so UI updates are visible even for instant actions.
    await sleep(40);
  }
}

