import { generateImage, NoImageGeneratedError } from "ai";
import { InferenceClient } from "@huggingface/inference";
import type { ApiResponse, GeneratedImagePayload } from "@/types/chat";
import { apiError, AiHttpError } from "@/lib/ai/errors";
import { getProviderAdapter, getProviderConfigFromRequest } from "@/lib/ai/providers";
import { imageRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = imageRequestSchema.parse(await request.json());
    if (body.provider === "cloudflare") {
      return await generateCloudflareImage(body);
    }
    if (body.provider === "pollinations") {
      return await generatePollinationsImage(body);
    }
    if (body.provider === "huggingface") {
      return await generateHuggingFaceImage(request, body);
    }
    const config = getProviderConfigFromRequest(request, {
      provider: body.provider,
      textModel: process.env.GOOGLE_TEXT_MODEL || "gemini-2.5-flash",
      visionModel: process.env.GOOGLE_VISION_MODEL || "gemini-2.5-flash",
      imageModel: body.model || process.env.GOOGLE_IMAGE_MODEL || "gemini-2.5-flash-image",
    });

    const adapter = getProviderAdapter(config.provider);
    const model = adapter.getImageModel?.(config);
    if (!model) {
      throw new AiHttpError("unsupported_image_provider", `${config.provider} image generation is not implemented.`, 501);
    }

    const result = await generateImage({
      model,
      prompt: body.prompt,
      aspectRatio: body.size === "1024x1536" ? "2:3" : body.size === "1536x1024" ? "3:2" : "1:1",
      maxRetries: 0,
    });

    const base64 = result.image.base64;
    const mediaType = result.image.mediaType || "image/png";
    if (!base64) {
      throw new AiHttpError("empty_image", "The provider did not return image bytes.", 502);
    }

    const response: ApiResponse<GeneratedImagePayload> = {
      ok: true,
      data: {
        image: {
          base64,
          mediaType,
          dataUrl: base64.startsWith("data:") ? base64 : `data:${mediaType};base64,${base64}`,
          prompt: body.prompt,
          model: config.imageModel,
          provider: config.provider,
        },
      },
    };

    return Response.json(response);
  } catch (error) {
    if (NoImageGeneratedError.isInstance(error)) {
      return apiError(new AiHttpError("no_image_generated", "No image was generated for that prompt.", 502));
    }
    return apiError(error);
  }
}

async function generateCloudflareImage(
  body: { prompt: string; model: string; size: "1024x1024" | "1024x1536" | "1536x1024" },
) {
  const accountId = process.env.CF_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) {
    throw new AiHttpError(
      "missing_cloudflare_config",
      "Add CF_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to .env.local to use Cloudflare Workers AI image generation.",
      401,
    );
  }

  const model = body.model || process.env.CLOUDFLARE_IMAGE_MODEL || "@cf/black-forest-labs/flux-1-schnell";
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
  const upstream = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt: body.prompt, steps: 4 }),
  });

  if (!upstream.ok) {
    let errText = "";
    try {
      const errJson = (await upstream.json()) as { errors?: { message?: string }[] };
      errText = errJson?.errors?.map((e) => e.message).filter(Boolean).join("; ") || "";
    } catch {
      // keep fallback
    }
    throw new AiHttpError(
      "cloudflare_error",
      errText || `Cloudflare Workers AI failed (${upstream.status}).`,
      upstream.status === 429 ? 429 : 502,
    );
  }

  const contentType = upstream.headers.get("content-type")?.split(";")[0]?.trim() || "";
  let base64 = "";
  let mediaType = "image/jpeg";

  if (contentType.startsWith("image/")) {
    mediaType = contentType;
    const bytes = Buffer.from(await upstream.arrayBuffer());
    base64 = bytes.toString("base64");
  } else {
    const json = (await upstream.json()) as { result?: { image?: string }; success?: boolean };
    base64 = json?.result?.image || "";
  }

  if (!base64) {
    throw new AiHttpError("empty_image", "Cloudflare Workers AI did not return image data.", 502);
  }

  const response: ApiResponse<GeneratedImagePayload> = {
    ok: true,
    data: {
      image: {
        base64,
        mediaType,
        dataUrl: base64.startsWith("data:") ? base64 : `data:${mediaType};base64,${base64}`,
        prompt: body.prompt,
        model,
        provider: "cloudflare",
      },
    },
  };
  return Response.json(response);
}

async function generatePollinationsImage(
  body: { prompt: string; model: string; size: "1024x1024" | "1024x1536" | "1536x1024" },
) {
  const [width, height] =
    body.size === "1024x1536" ? [832, 1248] : body.size === "1536x1024" ? [1248, 832] : [1024, 1024];
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const apiKey = process.env.POLLINATIONS_API_KEY?.trim();
  const baseUrl = apiKey
    ? `https://gen.pollinations.ai/image/${encodeURIComponent(body.prompt)}`
    : `https://image.pollinations.ai/prompt/${encodeURIComponent(body.prompt)}`;
  const url = `${baseUrl}?width=${width}&height=${height}&nologo=true&seed=${seed}`;
  const headers: Record<string, string> = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};

  const upstream = await fetch(url, { headers });
  if (!upstream.ok) {
    let upstreamMessage = "";
    try {
      const errorJson = (await upstream.json()) as { error?: { message?: string }; message?: string };
      upstreamMessage = errorJson?.error?.message || errorJson?.message || "";
    } catch {
      // keep fallback message
    }
    const retryAfter = upstream.headers.get("retry-after");
    if (upstream.status === 402 || upstream.status === 429) {
      throw new AiHttpError(
        "pollinations_free_limit",
        upstreamMessage ||
          `Free limit reached (1 image every 45 seconds per network).${retryAfter ? ` Try again in ${retryAfter}s.` : " Please wait a moment and try again."} Or add a free POLLINATIONS_API_KEY from https://enter.pollinations.ai to .env.local.`,
        429,
      );
    }
    throw new AiHttpError(
      "pollinations_error",
      upstreamMessage || `Pollinations image generation failed (${upstream.status}). Please try again in a moment.`,
      502,
    );
  }

  const mediaType = upstream.headers.get("content-type")?.split(";")[0]?.trim() || "image/jpeg";
  if (!mediaType.startsWith("image/")) {
    throw new AiHttpError("empty_image", "Pollinations did not return an image.", 502);
  }

  const bytes = Buffer.from(await upstream.arrayBuffer());
  if (!bytes.length) {
    throw new AiHttpError("empty_image", "Pollinations returned no image bytes.", 502);
  }

  const base64 = bytes.toString("base64");
  const response: ApiResponse<GeneratedImagePayload> = {
    ok: true,
    data: {
      image: {
        base64,
        mediaType,
        dataUrl: `data:${mediaType};base64,${base64}`,
        prompt: body.prompt,
        model: body.model || "flux",
        provider: "pollinations",
      },
    },
  };
  return Response.json(response);
}

async function generateHuggingFaceImage(
  request: Request,
  body: { prompt: string; model: string; size: "1024x1024" | "1024x1536" | "1536x1024" },
) {
  const token = request.headers.get("x-huggingface-key")?.trim() || process.env.HF_TOKEN;
  if (!token) {
    throw new AiHttpError(
      "missing_huggingface_token",
      "Add an HF_TOKEN to .env.local. Hugging Face uses a separate token for image generation.",
      401,
    );
  }

  const client = new InferenceClient(token);
  const [width, height] = body.size === "1024x1536" ? [832, 1248] : body.size === "1536x1024" ? [1248, 832] : [1024, 1024];
  const image = await client.textToImage({
    model: body.model || process.env.HUGGINGFACE_IMAGE_MODEL || "black-forest-labs/FLUX.1-schnell",
    inputs: body.prompt,
    parameters: { width, height },
  }, { outputType: "blob" });
  const bytes = Buffer.from(await image.arrayBuffer());
  if (!bytes.length) throw new AiHttpError("empty_image", "Hugging Face returned no image bytes.", 502);
  const mediaType = image.type || "image/png";
  const base64 = bytes.toString("base64");
  const response: ApiResponse<GeneratedImagePayload> = {
    ok: true,
    data: {
      image: {
        base64,
        mediaType,
        dataUrl: `data:${mediaType};base64,${base64}`,
        prompt: body.prompt,
        model: body.model,
        provider: "huggingface",
      },
    },
  };
  return Response.json(response);
}
