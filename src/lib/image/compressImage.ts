// Client-side WebP compression (<150 KB target for rare photos on BD 3G/4G)

export interface CompressedPhoto {
  dataUrl: string;
  base64: string;
  mimeType: string;
  kb: number;
  width: number;
  height: number;
}

export async function compressImageToWebP(file: File, maxDim = 1280, quality = 0.78): Promise<CompressedPhoto> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let q = quality;
  let dataUrl = canvas.toDataURL("image/webp", q);
  // Fallback if browser doesn't support WebP encoding
  const mimeType = dataUrl.startsWith("data:image/webp") ? "image/webp" : "image/jpeg";

  // Keep payload strictly under 150 KB when possible
  while (dataUrl.length * 0.75 > 150 * 1024 && q > 0.4) {
    q = Number((q - 0.12).toFixed(2));
    dataUrl = canvas.toDataURL(mimeType, q);
  }

  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const kb = Math.max(1, Math.round((base64.length * 0.75) / 1024));
  return { dataUrl, base64, mimeType, kb, width, height };
}
