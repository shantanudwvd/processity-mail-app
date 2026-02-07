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

export type ComposeDraft = {
  to: string;
  subject: string;
  body: string;
  threadId: string | null;
  inReplyTo: string | null;
  references: string | null;
  pendingSendConfirmation: boolean;
};

export type MailUiState = {
  mailbox: Mailbox;
  mode: "list" | "detail" | "compose";
  listRefreshNonce: number;

  filters: MailFiltersState;

  messages: MessageSummary[];
  nextPageToken: string | null;
  isLoadingList: boolean;
  listError: string | null;

  selectedMessageId: string | null;
  messageDetail: MessageDetail | null;
  isLoadingDetail: boolean;
  detailError: string | null;

  compose: ComposeDraft;
};

export type MailUiActions = {
  setMailbox: (mailbox: Mailbox) => void;
  backToList: () => void;
  openMessage: (id: string) => void;
  openCompose: (preset?: Partial<ComposeDraft>) => void;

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

  setCompose: (partial: Partial<ComposeDraft>) => void;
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
  subject: "",
  body: "",
  threadId: null,
  inReplyTo: null,
  references: null,
  pendingSendConfirmation: false,
};

export const useMailUiStore = create<MailUiState & MailUiActions>((set) => ({
  mailbox: "inbox",
  mode: "list",
  listRefreshNonce: 0,

  filters: defaultFilters,

  messages: [],
  nextPageToken: null,
  isLoadingList: false,
  listError: null,

  selectedMessageId: null,
  messageDetail: null,
  isLoadingDetail: false,
  detailError: null,

  compose: defaultCompose,

  setMailbox: (mailbox) =>
    set({
      mailbox,
      mode: "list",
      selectedMessageId: null,
      messageDetail: null,
      detailError: null,
    }),

  backToList: () =>
    set({
      mode: "list",
      selectedMessageId: null,
      messageDetail: null,
      detailError: null,
    }),

  openMessage: (id) =>
    set({
      mode: "detail",
      selectedMessageId: id,
      messageDetail: null,
      detailError: null,
    }),

  openCompose: (preset) =>
    set({
      mode: "compose",
      selectedMessageId: null,
      messageDetail: null,
      detailError: null,
      compose: { ...defaultCompose, ...preset },
    }),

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
    set((s) => ({
      compose: { ...s.compose, ...partial },
    })),

  resetCompose: () => set({ compose: defaultCompose }),
}));

