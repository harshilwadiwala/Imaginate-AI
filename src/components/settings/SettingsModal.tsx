"use client";

import { Eye, EyeOff, X } from "lucide-react";
import { useState } from "react";
import { useSettingsStore } from "@/store/settings-store";

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, updateSettings, clearApiKey } = useSettingsStore();
  const [showKey, setShowKey] = useState(false);
  if (!open) return null;
  return <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
    <section className="modal" role="dialog" aria-modal="true" aria-label="Settings" onMouseDown={(event) => event.stopPropagation()}>
      <div className="modal-title"><div><p className="eyebrow">Imaginate Ai</p><h2>Settings</h2></div><button className="icon-button" onClick={onClose} aria-label="Close settings"><X size={18} /></button></div>
      <label>Provider<select value="google" disabled><option value="google">Google Gemini</option></select></label>
      <label>Connection<select value={settings.keyMode} onChange={(event) => updateSettings({ keyMode: event.target.value as "server" | "byok" })}><option value="server">Use server key</option><option value="byok">Use my key (BYOK)</option></select></label>
      {settings.keyMode === "byok" && <label>Gemini API key<div className="key-input"><input type={showKey ? "text" : "password"} value={settings.googleApiKey ?? ""} onChange={(event) => updateSettings({ googleApiKey: event.target.value })} placeholder="AIza..." autoComplete="off" /><button className="icon-button" onClick={() => setShowKey(!showKey)} aria-label="Show or hide API key">{showKey ? <EyeOff size={17} /> : <Eye size={17} />}</button></div><small>Stored only in this browser local storage. A server key is safer for shared deployments.</small></label>}
      <div className="settings-grid"><label>Text model<input value={settings.textModel} onChange={(event) => updateSettings({ textModel: event.target.value })} /></label><label>Vision model<input value={settings.visionModel} onChange={(event) => updateSettings({ visionModel: event.target.value })} /></label><label>Image model<input value={settings.imageModel} onChange={(event) => updateSettings({ imageModel: event.target.value })} /></label></div>
      {settings.keyMode === "byok" && <button className="secondary-button" onClick={clearApiKey}>Clear local API key</button>}
    </section>
  </div>;
}
