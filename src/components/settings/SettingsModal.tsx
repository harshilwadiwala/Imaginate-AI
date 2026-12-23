"use client";

import { Eye, EyeOff, Moon, Sun, X } from "lucide-react";
import { useState } from "react";
import { useSettingsStore } from "@/store/settings-store";

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, updateSettings, clearApiKey } = useSettingsStore();
  const [showKey, setShowKey] = useState(false);
  const theme = settings.theme ?? "dark";
  if (!open) return null;
  return <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
    <section className="modal" role="dialog" aria-modal="true" aria-label="Settings" onMouseDown={(event) => event.stopPropagation()}>
      <div className="modal-title"><div><p className="eyebrow">Imaginate Ai</p><h2>Settings</h2></div><button className="icon-button" onClick={onClose} aria-label="Close settings"><X size={18} /></button></div>
      <div className="settings-section">
        <span className="settings-label">Appearance</span>
        <div className="theme-toggle" role="group" aria-label="Theme">
          <button type="button" className={theme === "dark" ? "active" : ""} onClick={() => updateSettings({ theme: "dark" })} aria-pressed={theme === "dark"}><Moon size={15} /> Dark</button>
          <button type="button" className={theme === "light" ? "active" : ""} onClick={() => updateSettings({ theme: "light" })} aria-pressed={theme === "light"}><Sun size={15} /> Light</button>
        </div>
      </div>
      <details className="settings-advanced">
        <summary>Advanced · AI models &amp; API key</summary>
        <div className="settings-advanced-body">
          <label>Chat &amp; vision provider<select value="google" disabled><option value="google">Google Gemini</option></select></label>
          <label>Image provider<select value="cloudflare" disabled><option value="cloudflare">Cloudflare Workers AI</option></select></label>
          <label>Connection<select value={settings.keyMode} onChange={(event) => updateSettings({ keyMode: event.target.value as "server" | "byok" })}><option value="server">Use server key</option><option value="byok">Use my key (BYOK)</option></select></label>
          {settings.keyMode === "byok" && <label>Gemini API key<div className="key-input"><input type={showKey ? "text" : "password"} value={settings.googleApiKey ?? ""} onChange={(event) => updateSettings({ googleApiKey: event.target.value })} placeholder="AIza..." autoComplete="off" /><button type="button" className="icon-button" onClick={() => setShowKey(!showKey)} aria-label="Show or hide API key">{showKey ? <EyeOff size={17} /> : <Eye size={17} />}</button></div><small>Stored only in this browser local storage. A server key is safer for shared deployments.</small></label>}
          <div className="settings-grid"><label>Text model<input value={settings.textModel} onChange={(event) => updateSettings({ textModel: event.target.value })} /></label><label>Vision model<input value={settings.visionModel} onChange={(event) => updateSettings({ visionModel: event.target.value })} /></label><label>Image model<input value="@cf/black-forest-labs/flux-1-schnell" readOnly disabled /></label></div>
          {settings.keyMode === "byok" && <button type="button" className="secondary-button" onClick={clearApiKey}>Clear local API key</button>}
        </div>
      </details>
    </section>
  </div>;
}
