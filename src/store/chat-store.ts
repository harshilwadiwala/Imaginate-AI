"use client";

import type { UIMessage } from "ai";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ChatThread, Message } from "@/types/chat";
import { createId, nowIso, summarizeTitle } from "@/lib/utils";

type ChatState = {
  threads: ChatThread[];
  activeThreadId: string;
  createThread: () => string;
  setActiveThread: (threadId: string) => void;
  deleteThread: (threadId: string) => void;
  appendMessage: (threadId: string, message: Message) => void;
  updateMessage: (threadId: string, messageId: string, updates: Partial<Message>) => void;
  setAiMessages: (threadId: string, messages: UIMessage[]) => void;
  renameThreadFromPrompt: (threadId: string, prompt: string) => void;
};

function createEmptyThread(): ChatThread {
  const now = nowIso();
  return {
    id: createId(),
    title: "New chat",
    messages: [],
    aiMessages: [],
    createdAt: now,
    updatedAt: now,
  };
}

const initialThread = createEmptyThread();

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      threads: [initialThread],
      activeThreadId: initialThread.id,
      createThread: () => {
        const thread = createEmptyThread();
        set((state) => ({
          threads: [thread, ...state.threads],
          activeThreadId: thread.id,
        }));
        return thread.id;
      },
      setActiveThread: (threadId) => set({ activeThreadId: threadId }),
      deleteThread: (threadId) =>
        set((state) => {
          const threads = state.threads.filter((thread) => thread.id !== threadId);
          const fallback = threads[0] ?? createEmptyThread();
          return {
            threads: threads.length ? threads : [fallback],
            activeThreadId: state.activeThreadId === threadId ? fallback.id : state.activeThreadId,
          };
        }),
      appendMessage: (threadId, message) =>
        set((state) => ({
          threads: state.threads.map((thread) =>
            thread.id === threadId
              ? { ...thread, messages: [...thread.messages, message], updatedAt: nowIso() }
              : thread,
          ),
        })),
      updateMessage: (threadId, messageId, updates) =>
        set((state) => ({
          threads: state.threads.map((thread) =>
            thread.id === threadId
              ? {
                  ...thread,
                  messages: thread.messages.map((message) =>
                    message.id === messageId ? { ...message, ...updates } : message,
                  ),
                  updatedAt: nowIso(),
                }
              : thread,
          ),
        })),
      setAiMessages: (threadId, messages) =>
        set((state) => ({
          threads: state.threads.map((thread) =>
            thread.id === threadId ? { ...thread, aiMessages: messages, updatedAt: nowIso() } : thread,
          ),
        })),
      renameThreadFromPrompt: (threadId, prompt) =>
        set((state) => ({
          threads: state.threads.map((thread) =>
            thread.id === threadId && thread.title === "New chat"
              ? { ...thread, title: summarizeTitle(prompt), updatedAt: nowIso() }
              : thread,
          ),
        })),
    }),
    {
      name: "imaginate-ai-threads",
      partialize: (state) => ({
        threads: state.threads,
        activeThreadId: state.activeThreadId,
      }),
    },
  ),
);
