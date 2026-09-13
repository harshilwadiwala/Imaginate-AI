import type { AiProvider, ModelMode } from "./chat";

export type KeyMode = "server" | "byok";

export type UserSettings = {
  provider: AiProvider;
  mode: ModelMode;
  keyMode: KeyMode;
  googleApiKey?: string;
  textModel: string;
  visionModel: string;
  imageModel: string;
};
