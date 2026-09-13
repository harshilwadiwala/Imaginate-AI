import type { ModelMode } from "@/types/chat";

export function resolveChatMode(mode: "auto" | "chat" | "vision", hasImage: boolean): "chat" | "vision" {
  if (mode === "auto") return hasImage ? "vision" : "chat";
  return mode;
}

export function inferRequestedMode(prompt: string, hasImage: boolean, mode: ModelMode): ModelMode {
  if (mode !== "auto") return mode;
  if (hasImage) return "vision";

  const normalized = prompt.toLowerCase();
  const imageIntent = /\b(generate|create|draw|make|render)\b.*\b(image|picture|photo|illustration|logo|poster)\b/u;
  return imageIntent.test(normalized) ? "image" : "chat";
}
