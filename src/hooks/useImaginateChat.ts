"use client";

import { useEffect, useMemo, useRef } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import type { Attachment } from "@/types/chat";
import type { UserSettings } from "@/types/settings";

type Options = {
  threadId: string;
  initialMessages: UIMessage[];
  settings: UserSettings;
  onMessagesChange: (messages: UIMessage[]) => void;
};

export function useImaginateChat({ threadId, initialMessages, settings, onMessagesChange }: Options) {
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/chat" }), []);
  const chat = useChat({ id: threadId, messages: initialMessages, transport });
  const onMessagesChangeRef = useRef(onMessagesChange);
  onMessagesChangeRef.current = onMessagesChange;

  useEffect(() => {
    onMessagesChangeRef.current(chat.messages);
  }, [chat.messages]);

  async function send(prompt: string, attachments: Attachment[]) {
    const headers: Record<string, string> = { "x-ai-provider": settings.provider };
    if (settings.keyMode === "byok" && settings.googleApiKey) headers["x-google-key"] = settings.googleApiKey;

    await chat.sendMessage(
      {
        parts: [
          ...(prompt ? [{ type: "text" as const, text: prompt }] : []),
          ...attachments.map((attachment) => ({
            type: "file" as const,
            mediaType: attachment.mimeType,
            url: attachment.dataUrl,
          })),
        ],
      },
      {
        headers,
        body: {
          mode: settings.mode === "vision" ? "vision" : "auto",
          settings: {
            provider: "google",
            textModel: settings.textModel,
            visionModel: settings.visionModel,
          },
        },
      },
    );
  }

  return { ...chat, send };
}
