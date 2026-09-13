import type { ApiResponse } from "@/types/chat";

export class AiHttpError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
  ) {
    super(message);
  }
}

export function apiError(error: unknown): Response {
  const providerMessage = error instanceof Error ? error.message : "";
  if (/quota exceeded|resource_exhausted|rate limit/iu.test(providerMessage)) {
    const body: ApiResponse<never> = {
      ok: false,
      error: {
        code: "gemini_image_quota_unavailable",
        message:
          "Gemini image generation is unavailable for this API project because its image quota is 0. Enable billing for the Gemini API project, then try again.",
      },
    };
    return Response.json(body, { status: 429 });
  }

  const status = error instanceof AiHttpError ? error.status : 500;
  const code = error instanceof AiHttpError ? error.code : "server_error";
  const message = providerMessage || "Something went wrong while contacting the AI provider.";

  const body: ApiResponse<never> = { ok: false, error: { code, message } };
  return Response.json(body, { status });
}
