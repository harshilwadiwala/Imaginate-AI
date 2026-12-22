import type { UIMessage } from "ai";

export const APP_NAME = "Imaginate Ai" as const;

export type AppName = typeof APP_NAME;

export type ModelMode = "auto" | "chat" | "image" | "vision";

export type AiProvider = "google" | "huggingface" | "pollinations" | "cloudflare";

export type Attachment = {
  id: string;
  kind: "image";
  name: string;
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  size: number;
  width?: number;
  height?: number;
  dataUrl: string;
};

export type MessagePart =
  | { type: "text"; text: string }
  | {
      type: "image";
      dataUrl: string;
      prompt: string;
      mediaType: string;
      revisedPrompt?: string;
      model?: string;
      provider?: AiProvider;
    };

export type Message = {
  id: string;
  role: "user" | "assistant" | "system";
  mode: Exclude<ModelMode, "auto">;
  parts: MessagePart[];
  attachments?: Attachment[];
  status?: "idle" | "submitted" | "streaming" | "complete" | "error";
  error?: string;
  createdAt: string;
};

export type ChatThread = {
  id: string;
  title: string;
  messages: Message[];
  aiMessages: UIMessage[];
  createdAt: string;
  updatedAt: string;
};

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

export type GeneratedImagePayload = {
  image: {
    dataUrl: string;
    base64: string;
    mediaType: string;
    prompt: string;
    revisedPrompt?: string;
    model: string;
    provider: AiProvider;
  };
};
