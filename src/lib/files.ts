import type { Attachment } from "@/types/chat";
import { createId } from "./utils";

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

type AllowedMime = (typeof ALLOWED_TYPES)[number];

type OptimizeOptions = {
  maxDimension: number;
  maxBytes: number;
};

const defaultOptions: OptimizeOptions = {
  maxDimension: 1280,
  maxBytes: 2 * 1024 * 1024,
};

export function isAllowedImageType(type: string): type is AllowedMime {
  return ALLOWED_TYPES.includes(type as AllowedMime);
}

export async function optimizeVisionImage(
  file: File,
  options: OptimizeOptions = defaultOptions,
): Promise<Attachment> {
  if (!isAllowedImageType(file.type)) {
    throw new Error("Use a PNG, JPEG, or WebP image.");
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, options.maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the image for upload.");

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const outputType: AllowedMime = file.type === "image/png" && file.size <= options.maxBytes ? "image/png" : "image/jpeg";
  let quality = outputType === "image/jpeg" ? 0.86 : undefined;
  let blob = await canvasToBlob(canvas, outputType, quality);

  while (blob.size > options.maxBytes && outputType === "image/jpeg" && quality && quality > 0.48) {
    quality -= 0.08;
    blob = await canvasToBlob(canvas, outputType, quality);
  }

  if (blob.size > options.maxBytes) {
    throw new Error("Image is still larger than 2MB after compression.");
  }

  return {
    id: createId(),
    kind: "image",
    name: file.name,
    mimeType: outputType,
    size: blob.size,
    width,
    height,
    dataUrl: await blobToDataUrl(blob),
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: AllowedMime, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not encode the image."));
      },
      type,
      quality,
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the optimized image."));
    reader.readAsDataURL(blob);
  });
}
