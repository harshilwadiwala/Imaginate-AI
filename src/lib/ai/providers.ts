import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { ImageModel, LanguageModel } from "ai";
import type { AiProvider } from "@/types/chat";
import { AiHttpError } from "./errors";

export type ProviderRuntimeConfig = {
  provider: AiProvider;
  apiKey?: string;
  textModel: string;
  visionModel: string;
  imageModel: string;
};

export type AiProviderAdapter = {
  id: AiProvider;
  getTextModel(config: ProviderRuntimeConfig): LanguageModel;
  getVisionModel(config: ProviderRuntimeConfig): LanguageModel;
  getImageModel?(config: ProviderRuntimeConfig): ImageModel;
};

function requireKey(config: ProviderRuntimeConfig) {
  if (!config.apiKey) {
    throw new AiHttpError(
      "missing_api_key",
      "Add a Gemini API key in Settings or configure GOOGLE_GENERATIVE_AI_API_KEY on the server.",
      401,
    );
  }
  return config.apiKey;
}

const googleAdapter: AiProviderAdapter = {
  id: "google",
  getTextModel(config) {
    return createGoogleGenerativeAI({ apiKey: requireKey(config) })(config.textModel);
  },
  getVisionModel(config) {
    return createGoogleGenerativeAI({ apiKey: requireKey(config) })(config.visionModel);
  },
  getImageModel(config) {
    return createGoogleGenerativeAI({ apiKey: requireKey(config) }).image(config.imageModel);
  },
};

const adapters: Partial<Record<AiProvider, AiProviderAdapter>> = { google: googleAdapter };

export function getProviderAdapter(provider: AiProvider) {
  const adapter = adapters[provider];
  if (!adapter) throw new AiHttpError("unsupported_provider", `${provider} is only supported for image generation through its dedicated adapter.`, 501);
  return adapter;
}

export function getProviderConfigFromRequest(
  request: Request,
  overrides: Omit<ProviderRuntimeConfig, "apiKey">,
): ProviderRuntimeConfig {
  const byokKey = request.headers.get("x-google-key")?.trim();
  return {
    ...overrides,
    apiKey: byokKey || process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  };
}
