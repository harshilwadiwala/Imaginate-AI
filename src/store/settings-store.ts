"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { UserSettings } from "@/types/settings";

type SettingsState = {
  settings: UserSettings;
  updateSettings: (settings: Partial<UserSettings>) => void;
  clearApiKey: () => void;
};

export const defaultSettings: UserSettings = {
  provider: "google",
  mode: "auto",
  keyMode: "server",
  theme: "dark",
  googleApiKey: "",
  textModel: "gemini-2.5-flash",
  visionModel: "gemini-2.5-flash",
  imageModel: "@cf/black-forest-labs/flux-1-schnell",
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: defaultSettings,
      updateSettings: (updates) =>
        set((state) => ({
          settings: { ...state.settings, ...updates },
        })),
      clearApiKey: () =>
        set((state) => ({
          settings: { ...state.settings, googleApiKey: "", keyMode: "server" },
        })),
    }),
    {
      name: "imaginate-ai-settings",
      partialize: (state) => ({ settings: state.settings }),
    },
  ),
);
