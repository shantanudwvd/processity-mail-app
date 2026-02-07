import { describe, expect, it } from "vitest";

import { buildGmailQuery } from "@/lib/gmail/queries";

describe("buildGmailQuery", () => {
  it("builds basic inbox query with newerThanDays", () => {
    expect(
      buildGmailQuery({
        mailbox: "inbox",
        newerThanDays: 10,
      }),
    ).toBe("in:inbox newer_than:10d");
  });

  it("builds sent query with from + unread", () => {
    expect(
      buildGmailQuery({
        mailbox: "sent",
        from: "sarah@example.com",
        unreadOnly: true,
        newerThanDays: 7,
      }),
    ).toBe("in:sent is:unread from:sarah@example.com newer_than:7d");
  });

  it("supports after/before date range when newerThanDays is not provided", () => {
    expect(
      buildGmailQuery({
        mailbox: "inbox",
        after: "2026-02-01",
        before: "2026-02-07",
      }),
    ).toBe("in:inbox after:2026/02/01 before:2026/02/07");
  });

  it("quotes keyword phrases with whitespace", () => {
    expect(
      buildGmailQuery({
        mailbox: "inbox",
        keyword: "project update",
        newerThanDays: 30,
      }),
    ).toBe('in:inbox newer_than:30d "project update"');
  });
});

