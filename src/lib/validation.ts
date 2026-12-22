import { z } from "zod";

export const dataUrlSchema = z
  .string()
  .regex(/^data:image\/(png|jpeg|webp);base64,/u, "Expected an image data URL.");

export const attachmentSchema = z.object({
  id: z.string(),
  kind: z.literal("image"),
  name: z.string(),
  mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]),
  size: z.number().positive().max(2 * 1024 * 1024),
  width: z.number().optional(),
  height: z.number().optional(),
  dataUrl: dataUrlSchema,
});

export const chatRequestSchema = z.object({
  mode: z.enum(["auto", "chat", "vision"]),
  messages: z.array(z.unknown()).min(1),
  settings: z.object({
    provider: z.literal("google").default("google"),
    textModel: z.string().min(1),
    visionModel: z.string().min(1),
  }),
});

export const imageRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(4000),
  provider: z.enum(["google", "huggingface", "pollinations", "cloudflare"]).default("cloudflare"),
  model: z.string().min(1).default("@cf/black-forest-labs/flux-1-schnell"),
  size: z.enum(["1024x1024", "1024x1536", "1536x1024"]).default("1024x1024"),
  quality: z.enum(["standard", "hd", "low", "medium", "high", "auto"]).default("auto"),
});
