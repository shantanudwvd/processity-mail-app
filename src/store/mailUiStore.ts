import { create } from "zustand";

import type { Mailbox } from "@/lib/gmail/queries";
import type { MessageDetail, MessageSummary } from "@/lib/gmail/parseMessage";

export type MailFiltersState = {
  from: string;
  keyword: string;
  unreadOnly: boolean;
  newerThanDays: number; // 0 = disabled
  after: string; // YYYY-MM-DD or ""
  before: string; // YYYY-MM-DD or ""
};

export type ComposeAttachment = {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  contentBase64: string;
  disposition: "attachment" | "inline";
  contentId: string | null;
};

export type ComposeDraft = {
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  bodyHtml: string;
  attachments: ComposeAttachment[];
  threadId: string | null;
  inReplyTo: string | null;
  references: string | null;
  pendingSendConfirmation: boolean;
  draftId: string | null;
  draftStatus: "idle" | "saving" | "saved" | "error";
  draftError: string | null;
  draftLastSavedAtMs: number | null;
};

export type MailUiState = {
  mailbox: Mailbox;
  mode: "list" | "detail";
  listRefreshNonce: number;
  detailRefreshNonce: number;

  filters: MailFiltersState;

  messages: MessageSummary[];
  nextPageToken: string | null;
  isLoadingList: boolean;
  listError: string | null;

  selectedMessageId: string | null;
  messageDetail: MessageDetail | null;
  isLoadingDetail: boolean;
  detailError: string | null;

  threadId: string | null;
  threadMessages: MessageDetail[] | null;
  isLoadingThread: boolean;
  threadError: string | null;

  compose: ComposeDraft;
  composeOpen: boolean;
  composeMinimized: boolean;
};

export type MailUiActions = {
  setMailbox: (mailbox: Mailbox) => void;
  backToList: () => void;
  openMessage: (id: string) => void;
  openCompose: (preset?: Partial<ComposeDraft>) => void;
  minimizeCompose: () => void;
  restoreCompose: () => void;
  hideCompose: () => void;
  discardCompose: () => void;

  setFilters: (partial: Partial<MailFiltersState>) => void;
  resetFilters: () => void;

  setMessages: (messages: MessageSummary[], nextPageToken: string | null) => void;
  appendMessages: (messages: MessageSummary[], nextPageToken: string | null) => void;
  setIsLoadingList: (isLoading: boolean) => void;
  setListError: (error: string | null) => void;
  bumpListRefreshNonce: () => void;

  setMessageDetail: (detail: MessageDetail | null) => void;
  setIsLoadingDetail: (isLoading: boolean) => void;
  setDetailError: (error: string | null) => void;

  setThread: (threadId: string | null, messages: MessageDetail[] | null) => void;
  setIsLoadingThread: (isLoading: boolean) => void;
  setThreadError: (error: string | null) => void;

  setCompose: (partial: Partial<ComposeDraft>) => void;
  addComposeAttachments: (attachments: ComposeAttachment[]) => void;
  removeComposeAttachment: (id: string) => void;
  resetCompose: () => void;
};

const defaultFilters: MailFiltersState = {
  from: "",
  keyword: "",
  unreadOnly: false,
  newerThanDays: 10,
  after: "",
  before: "",
};

const defaultCompose: ComposeDraft = {
  to: "",
  cc: "",
  bcc: "",
  subject: "",
  body: "",
  bodyHtml: "",
  attachments: [],
  threadId: null,
  inReplyTo: null,
  references: null,
  pendingSendConfirmation: false,
  draftId: null,
  draftStatus: "idle",
  draftError: null,
  draftLastSavedAtMs: null,
};

function textToHtml(text: string): string {
  const escaped = text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  return escaped.replaceAll("\n", "<br>");
}

export const useMailUiStore = create<MailUiState & MailUiActions>((set) => ({
  mailbox: "inbox",
  mode: "list",
  listRefreshNonce: 0,
  detailRefreshNonce: 0,

  filters: defaultFilters,

  messages: [],
  nextPageToken: null,
  isLoadingList: false,
  listError: null,

  selectedMessageId: null,
  messageDetail: null,
  isLoadingDetail: false,
  detailError: null,

  threadId: null,
  threadMessages: null,
  isLoadingThread: false,
  threadError: null,

  compose: defaultCompose,
  composeOpen: false,
  composeMinimized: false,

  setMailbox: (mailbox) =>
    set({
      mailbox,
      mode: "list",
      selectedMessageId: null,
      messageDetail: null,
      detailError: null,
      detailRefreshNonce: 0,
      threadId: null,
      threadMessages: null,
      isLoadingThread: false,
      threadError: null,
    }),

  backToList: () =>
    set({
      mode: "list",
      selectedMessageId: null,
      messageDetail: null,
      detailError: null,
      detailRefreshNonce: 0,
      threadId: null,
      threadMessages: null,
      isLoadingThread: false,
      threadError: null,
    }),

  openMessage: (id) =>
    set((s) => {
      const isSameMessage = s.selectedMessageId === id;
      return {
        mode: "detail" as const,
        selectedMessageId: id,
        // If we're "opening" the same message again, keep the detail around so we
        // don't blank the pane. A refresh nonce will still trigger a refetch.
        messageDetail:
          s.messageDetail && s.messageDetail.id === id ? s.messageDetail : null,
        detailError: null,
        detailRefreshNonce: s.detailRefreshNonce + 1,
        threadId: isSameMessage ? s.threadId : null,
        threadMessages: isSameMessage ? s.threadMessages : null,
        isLoadingThread: isSameMessage ? s.isLoadingThread : false,
        threadError: isSameMessage ? s.threadError : null,
      };
    }),

  setThread: (threadId, messages) =>
    set({
      threadId,
      threadMessages: messages,
    }),
  setIsLoadingThread: (isLoading) => set({ isLoadingThread: isLoading }),
  setThreadError: (error) => set({ threadError: error }),

  openCompose: (preset) =>
    set((s) => ({
      composeOpen: true,
      composeMinimized: false,
      compose: preset ? { ...defaultCompose, ...preset } : s.compose,
    })),

  minimizeCompose: () => set({ composeOpen: true, composeMinimized: true }),
  restoreCompose: () => set({ composeOpen: true, composeMinimized: false }),
  hideCompose: () => set({ composeOpen: false, composeMinimized: false }),
  discardCompose: () =>
    set({ composeOpen: false, composeMinimized: false, compose: defaultCompose }),

  setFilters: (partial) =>
    set((s) => ({
      filters: { ...s.filters, ...partial },
    })),

  resetFilters: () => set({ filters: defaultFilters }),

  setMessages: (messages, nextPageToken) =>
    set({ messages, nextPageToken, listError: null }),

  appendMessages: (messages, nextPageToken) =>
    set((s) => ({
      messages: [...s.messages, ...messages],
      nextPageToken,
      listError: null,
    })),

  setIsLoadingList: (isLoading) => set({ isLoadingList: isLoading }),
  setListError: (error) => set({ listError: error }),
  bumpListRefreshNonce: () =>
    set((s) => ({ listRefreshNonce: s.listRefreshNonce + 1 })),

  setMessageDetail: (detail) => set({ messageDetail: detail }),
  setIsLoadingDetail: (isLoading) => set({ isLoadingDetail: isLoading }),
  setDetailError: (error) => set({ detailError: error }),

  setCompose: (partial) =>
    set((s) => {
      const next = { ...s.compose, ...partial };
      if (partial.body !== undefined && partial.bodyHtml === undefined) {
        next.bodyHtml = textToHtml(partial.body);
      }
      return { compose: next };
    }),

  addComposeAttachments: (attachments) =>
    set((s) => ({
      compose: {
        ...s.compose,
        attachments: [...s.compose.attachments, ...attachments],
      },
    })),

  removeComposeAttachment: (id) =>
    set((s) => ({
      compose: {
        ...s.compose,
        attachments: s.compose.attachments.filter((a) => a.id !== id),
      },
    })),

  resetCompose: () => set({ compose: defaultCompose }),
}));

