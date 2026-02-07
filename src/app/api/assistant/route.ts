import { NextResponse } from "next/server";
import OpenAI from "openai";

import { requireServerAuthSession } from "@/lib/serverSession";
import {
  AssistantResponseSchema,
  type AssistantResponse,
} from "@/lib/assistant/schema";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/assistant/prompt";
import { getGmailForUser } from "@/lib/gmail/client";
import { resolveUiActions } from "@/lib/assistant/execute";

type AssistantRequestBody = {
  utterance: string;
  uiContext?: unknown;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

export async function POST(req: Request) {
  try {
    const session = await requireServerAuthSession();
    const json = (await req.json()) as Partial<AssistantRequestBody>;

    const utterance = json.utterance?.trim();
    if (!utterance) {
      return NextResponse.json({ error: "Missing utterance" }, { status: 400 });
    }

    const openai = new OpenAI({ apiKey: requireEnv("OPENAI_API_KEY") });
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const completion = await openai.chat.completions.create({
      model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: buildSystemPrompt() },
        {
          role: "user",
          content: buildUserPrompt({
            utterance,
            uiContext: json.uiContext ?? {},
          }),
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return NextResponse.json(
        { error: "No assistant response" },
        { status: 500 },
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(content);
    } catch {
      return NextResponse.json(
        { error: "Assistant returned invalid JSON", raw: content },
        { status: 500 },
      );
    }

    const parsed = AssistantResponseSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Assistant response did not match schema",
          issues: parsed.error.issues,
          raw: parsedJson,
        },
        { status: 500 },
      );
    }

    let response: AssistantResponse = parsed.data;
    const needsResolve = response.actions.some(
      (a) => a.type === "OPEN_LATEST_MATCHING",
    );

    if (needsResolve) {
      const { gmail } = await getGmailForUser(session.user.id);
      const resolved = await resolveUiActions({ actions: response.actions, gmail });
      response = {
        ...response,
        actions: resolved.actions,
      };
      if (resolved.notes.length) {
        response.assistantMessage =
          response.assistantMessage +
          "\n\n" +
          resolved.notes.map((n) => `Note: ${n}`).join("\n");
      }
    }

    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

