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
