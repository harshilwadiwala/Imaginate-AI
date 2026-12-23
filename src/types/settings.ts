import type { AiProvider, ModelMode } from "./chat";

export type KeyMode = "server" | "byok";

export type ThemeMode = "dark" | "light";

export type UserSettings = {
  provider: AiProvider;
  mode: ModelMode;
  keyMode: KeyMode;
  theme?: ThemeMode;
  googleApiKey?: string;
  textModel: string;
  visionModel: string;
  imageModel: string;
};
