import type { gmail_v1 } from "googleapis";

import type { UiAction } from "@/lib/assistant/schema";
import { buildGmailQuery } from "@/lib/gmail/queries";

export async function resolveUiActions(args: {
  actions: UiAction[];
  gmail: gmail_v1.Gmail;
}): Promise<{ actions: UiAction[]; notes: string[] }> {
  const resolved: UiAction[] = [];
  const notes: string[] = [];

  for (const action of args.actions) {
    if (action.type !== "OPEN_LATEST_MATCHING") {
      resolved.push(action);
      continue;
    }

    const mailbox = action.mailbox ?? "inbox";
    const q = buildGmailQuery({
      mailbox,
      from: action.from,
      keyword: action.keyword,
      unreadOnly: action.unreadOnly,
      newerThanDays: action.newerThanDays ?? 30,
    });

    const listRes = await args.gmail.users.messages.list({
      userId: "me",
      q,
      maxResults: 1,
    });

    const id = listRes.data.messages?.[0]?.id ?? null;
    if (!id) {
      notes.push(
        `No matching emails found for query: ${q || "(empty query)"}`,
      );
      // Keep the UI stable: navigate + apply filters anyway.
      resolved.push({ type: "NAVIGATE_MAILBOX", mailbox });
      resolved.push({
        type: "APPLY_FILTERS",
        from: action.from,
        keyword: action.keyword,
        unreadOnly: action.unreadOnly,
        newerThanDays: action.newerThanDays ?? 30,
      });
      resolved.push({ type: "REFRESH_LIST" });
      continue;
    }

    resolved.push({ type: "NAVIGATE_MAILBOX", mailbox });
    resolved.push({
      type: "APPLY_FILTERS",
      from: action.from,
      keyword: action.keyword,
      unreadOnly: action.unreadOnly,
      newerThanDays: action.newerThanDays ?? 30,
    });
    resolved.push({ type: "REFRESH_LIST" });
    resolved.push({ type: "OPEN_MESSAGE", id });
  }

  return { actions: resolved, notes };
}

