import { z } from "zod";

export const MailboxSchema = z.enum(["inbox", "sent"]);

export const NavigateMailboxActionSchema = z.object({
  type: z.literal("NAVIGATE_MAILBOX"),
  mailbox: MailboxSchema,
});

export const OpenComposeActionSchema = z.object({
  type: z.literal("OPEN_COMPOSE"),
});

export const TypeComposeActionSchema = z.object({
  type: z.literal("TYPE_COMPOSE"),
  field: z.enum(["to", "cc", "bcc", "subject", "body"]),
  value: z.string(),
});

export const SetComposeMetaActionSchema = z.object({
  type: z.literal("SET_COMPOSE_META"),
  threadId: z.string().nullable().optional(),
  inReplyTo: z.string().nullable().optional(),
  references: z.string().nullable().optional(),
  pendingSendConfirmation: z.boolean().optional(),
});

export const ApplyFiltersActionSchema = z.object({
  type: z.literal("APPLY_FILTERS"),
  from: z.string().optional(),
  keyword: z.string().optional(),
  unreadOnly: z.boolean().optional(),
  newerThanDays: z.number().int().positive().optional(),
  after: z.string().optional(), // YYYY-MM-DD
  before: z.string().optional(), // YYYY-MM-DD
});

export const RefreshListActionSchema = z.object({
  type: z.literal("REFRESH_LIST"),
});

export const OpenMessageActionSchema = z.object({
  type: z.literal("OPEN_MESSAGE"),
  id: z.string().min(1),
});

export const BackToListActionSchema = z.object({
  type: z.literal("BACK_TO_LIST"),
});

export const OpenLatestMatchingActionSchema = z.object({
  type: z.literal("OPEN_LATEST_MATCHING"),
  mailbox: MailboxSchema.optional(),
  from: z.string().optional(),
  keyword: z.string().optional(),
  unreadOnly: z.boolean().optional(),
  newerThanDays: z.number().int().positive().optional(),
});

export const UiActionSchema = z.discriminatedUnion("type", [
  NavigateMailboxActionSchema,
  OpenComposeActionSchema,
  TypeComposeActionSchema,
  SetComposeMetaActionSchema,
  ApplyFiltersActionSchema,
  RefreshListActionSchema,
  OpenMessageActionSchema,
  BackToListActionSchema,
  OpenLatestMatchingActionSchema,
]);

export type UiAction = z.infer<typeof UiActionSchema>;

export const AssistantResponseSchema = z.object({
  assistantMessage: z.string(),
  actions: z.array(UiActionSchema).default([]),
});

export type AssistantResponse = z.infer<typeof AssistantResponseSchema>;

