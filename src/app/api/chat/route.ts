import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { apiError, AiHttpError } from "@/lib/ai/errors";
import { resolveChatMode } from "@/lib/ai/modes";
import { getProviderAdapter, getProviderConfigFromRequest } from "@/lib/ai/providers";
import { chatRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = chatRequestSchema.parse(await request.json());
    const mode = resolveChatMode(body.mode, hasImagePart(body.messages));

    const config = getProviderConfigFromRequest(request, {
      provider: body.settings.provider,
      textModel: body.settings.textModel || process.env.GOOGLE_TEXT_MODEL || "gemini-2.5-flash",
      visionModel: body.settings.visionModel || process.env.GOOGLE_VISION_MODEL || "gemini-2.5-flash",
      imageModel: process.env.GOOGLE_IMAGE_MODEL || "gemini-2.5-flash-image",
    });

    const adapter = getProviderAdapter(config.provider);
    const result = streamText({
      model: mode === "vision" ? adapter.getVisionModel(config) : adapter.getTextModel(config),
      messages: await convertToModelMessages(body.messages as UIMessage[]),
      system:
        "You are Imaginate Ai, a helpful multimodal assistant. Answer clearly, format code carefully, and reason from uploaded images when provided.",
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    return apiError(error);
  }
}

function hasImagePart(messages: unknown[]) {
  return messages.some((message) => {
    if (!message || typeof message !== "object") return false;
    const parts = "parts" in message ? (message as { parts?: unknown }).parts : undefined;
    if (!Array.isArray(parts)) return false;
    return parts.some((part) => {
      if (!part || typeof part !== "object") return false;
      const type = "type" in part ? (part as { type?: unknown }).type : undefined;
      return type === "file" || type === "image" || type === "input_image";
    });
  });
}
