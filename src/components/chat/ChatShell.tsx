"use client";

import { Download, MessageSquarePlus, Paperclip, Send, Settings, Sparkles, Square, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { UIMessage } from "ai";
import { SettingsModal } from "@/components/settings/SettingsModal";
import { useImaginateChat } from "@/hooks/useImaginateChat";
import { optimizeVisionImage } from "@/lib/files";
import { inferRequestedMode } from "@/lib/ai/modes";
import { createId, nowIso } from "@/lib/utils";
import { useChatStore } from "@/store/chat-store";
import { useSettingsStore } from "@/store/settings-store";
import type { ApiResponse, Attachment, GeneratedImagePayload, Message } from "@/types/chat";
import type { UserSettings } from "@/types/settings";

export function ChatShell() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const store = useChatStore();
  const settings = useSettingsStore((state) => state.settings);
  const theme = settings.theme ?? "dark";
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const thread = store.threads.find((item) => item.id === store.activeThreadId) ?? store.threads[0];
  if (!thread) return null;
  return <>
    <aside className="sidebar">
      <div className="brand"><Sparkles size={19} /> Imaginate <i>Ai</i></div>
      <button className="new-chat" onClick={store.createThread}><MessageSquarePlus size={17} /> New chat</button>
      <nav>{store.threads.map((item) => <button key={item.id} className={`thread ${item.id === thread.id ? "active" : ""}`} onClick={() => store.setActiveThread(item.id)}><span>{item.title}</span><Trash2 size={14} onClick={(event) => { event.stopPropagation(); store.deleteThread(item.id); }} /></button>)}</nav>
      <button className="settings-link" onClick={() => setSettingsOpen(true)}><Settings size={17} /> Settings</button>
    </aside>
    <main className="app-main"><ChatPanel key={thread.id} threadId={thread.id} initialMessages={thread.aiMessages} imageMessages={thread.messages} settings={settings} onAiMessages={(messages) => store.setAiMessages(thread.id, messages)} onImageMessage={(message) => store.appendMessage(thread.id, message)} onFirstPrompt={(prompt) => store.renameThreadFromPrompt(thread.id, prompt)} onSettings={() => setSettingsOpen(true)} /></main>
    <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
  </>;
}

type PanelProps = { threadId: string; initialMessages: UIMessage[]; imageMessages: Message[]; settings: UserSettings; onAiMessages: (messages: UIMessage[]) => void; onImageMessage: (message: Message) => void; onFirstPrompt: (prompt: string) => void; onSettings: () => void };

function ChatPanel({ threadId, initialMessages, imageMessages, settings, onAiMessages, onImageMessage, onFirstPrompt, onSettings }: PanelProps) {
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploadError, setUploadError] = useState("");
  const [generatingImage, setGeneratingImage] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const chat = useImaginateChat({ threadId, initialMessages, settings, onMessagesChange: onAiMessages });

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chat.messages, imageMessages, generatingImage]);

  async function addFile(file?: File) {
    if (!file) return;
    try { setUploadError(""); const optimized = await optimizeVisionImage(file); setAttachments((items) => [...items, optimized]); }
    catch (error) { setUploadError(error instanceof Error ? error.message : "Could not prepare image."); }
  }

  async function submit() {
    const text = prompt.trim();
    if ((!text && !attachments.length) || chat.status !== "ready" || generatingImage) return;
    const mode = inferRequestedMode(text, attachments.length > 0, settings.mode);
    setPrompt("");
    onFirstPrompt(text || "Image analysis");
    if (mode === "image") { await generateImage(text); return; }
    try { await chat.send(text, attachments); setAttachments([]); } catch { /* shown by the chat hook */ }
  }

  async function generateImage(text: string) {
    setGeneratingImage(true);
    onImageMessage({ id: createId(), role: "user", mode: "image", parts: [{ type: "text", text }], status: "complete", createdAt: nowIso() });
    try {
      const response = await fetch("/api/image", { method: "POST", headers: { "Content-Type": "application/json", "x-ai-provider": "cloudflare" }, body: JSON.stringify({ prompt: text, provider: "cloudflare", model: "@cf/black-forest-labs/flux-1-schnell", size: "1024x1024", quality: "auto" }) });
      const body = await response.json() as ApiResponse<GeneratedImagePayload>;
      if (!response.ok || !body.ok) throw new Error(body.ok ? "Image generation failed." : body.error.message);
      onImageMessage({ id: createId(), role: "assistant", mode: "image", parts: [{ type: "image", dataUrl: body.data.image.dataUrl, prompt: text, mediaType: body.data.image.mediaType, model: body.data.image.model, provider: body.data.image.provider }], status: "complete", createdAt: nowIso() });
    } catch (error) {
      onImageMessage({ id: createId(), role: "assistant", mode: "image", parts: [{ type: "text", text: "Image generation failed." }], status: "error", error: error instanceof Error ? error.message : "Unknown error", createdAt: nowIso() });
    } finally { setGeneratingImage(false); }
  }

  return <div className="chat-layout">
    <header><div><p className="eyebrow">MULTIMODAL WORKSPACE</p><h1>Imaginate Ai</h1></div><button className="icon-button header-settings" onClick={onSettings} aria-label="Open settings"><Settings size={18} /></button></header>
    <section className="messages">
      {!chat.messages.length && !imageMessages.length && <div className="empty"><Sparkles size={28} /><h2>Imagine what&apos;s next.</h2><p>Ask a question, analyze an image, or describe an image to create.</p><div className="suggestions"><button onClick={() => setPrompt("Explain quantum computing simply")}>Explain a complex idea</button><button onClick={() => setPrompt("Generate an image of a quiet future library at dusk")}>Create an image</button></div></div>}
      {chat.messages.map((message) => <AiMessage key={message.id} message={message} />)}
      {imageMessages.map((message) => <GeneratedMessage key={message.id} message={message} />)}
      {(generatingImage || chat.status !== "ready") && <LoadingIndicator label={generatingImage ? "Creating your image" : "Thinking"} />}
      {chat.error && <div className="error-banner">{chat.error.message}</div>}
      <div ref={endRef} />
    </section>
    <div className="composer-wrap">
      {attachments.length > 0 && <div className="attachment-row">{attachments.map((item) => <div className="attachment" key={item.id}><img src={item.dataUrl} alt={item.name} /><button onClick={() => setAttachments((items) => items.filter((attachment) => attachment.id !== item.id))}><X size={14} /></button></div>)}</div>}
      {uploadError && <p className="upload-error">{uploadError}</p>}
      <div className="composer"><input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => { void addFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /><button className="icon-button" onClick={() => fileRef.current?.click()} aria-label="Attach an image"><Paperclip size={19} /></button><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void submit(); } }} placeholder="Message Imaginate Ai..." rows={1} />{chat.status !== "ready" ? <button className="send-button" onClick={chat.stop} aria-label="Stop generating"><Square size={15} fill="currentColor" /></button> : <button className="send-button" onClick={() => void submit()} aria-label="Send message"><Send size={17} /></button>}</div>
      <p className="composer-note">PNG, JPEG or WebP up to 2MB after optimization · Enter to send</p>
    </div>
  </div>;
}

function AiMessage({ message }: { message: UIMessage }) {
  const text = message.parts.filter((part): part is Extract<typeof part, { type: "text" }> => part.type === "text").map((part) => part.text).join("");
  const files = message.parts.filter((part): part is Extract<typeof part, { type: "file" }> => part.type === "file");
  return <article className={`message ${message.role}`}><div className="role">{message.role === "assistant" ? "Imaginate Ai" : "You"}</div>{files.map((part, index) => <img className="message-image" key={index} src={part.url} alt="Uploaded attachment" />)}{text && <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown></div>}</article>;
}

function GeneratedMessage({ message }: { message: Message }) {
  return <article className={`message ${message.role}`}><div className="role">{message.role === "assistant" ? "Imaginate Ai · Image" : "You"}</div>{message.parts.map((part, index) => part.type === "image" ? <div key={index} className="generated"><img src={part.dataUrl} alt={part.prompt} /><div><p>{part.prompt}</p><a href={part.dataUrl} download="imaginate-ai.png"><Download size={15} /> Download</a></div></div> : <div key={index} className={message.role === "user" ? "prompt-bubble" : "error-banner"}>{part.text}</div>)}</article>;
}

function LoadingIndicator({ label }: { label: string }) {
  return <div className="ai-loading"><div className="ai-avatar"><Sparkles size={17} /></div><div><strong>Imaginate Ai</strong><span>{label}<i>.</i><i>.</i><i>.</i></span></div></div>;
}
