import { describe, expect, it } from "vitest";

import { AssistantResponseSchema } from "@/lib/assistant/schema";

describe("AssistantResponseSchema", () => {
  it("accepts a compose draft response", () => {
    const parsed = AssistantResponseSchema.safeParse({
      assistantMessage: "Drafting an email.",
      actions: [
        { type: "OPEN_COMPOSE" },
        { type: "TYPE_COMPOSE", field: "to", value: "john@example.com" },
        { type: "TYPE_COMPOSE", field: "subject", value: "Meeting Tomorrow" },
        { type: "TYPE_COMPOSE", field: "body", value: "Let’s meet at 3pm" },
        { type: "SET_COMPOSE_META", pendingSendConfirmation: true },
      ],
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects unknown action types", () => {
    const parsed = AssistantResponseSchema.safeParse({
      assistantMessage: "Nope",
      actions: [{ type: "DO_SOMETHING_UNSUPPORTED" }],
    });

    expect(parsed.success).toBe(false);
  });
});

