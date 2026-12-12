import { env } from "cloudflare:workers";

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};
export const MAX_UPLOAD = 10 * 1024 * 1024;

export type Stored = { key: string; width: number | null; height: number | null };

function bucket(): R2Bucket {
  const b = (env as any).MEDIA as R2Bucket | undefined;
  if (!b) throw new Error("R2 binding MEDIA is missing");
  return b;
}

/** Reads the pixel size from the start of a PNG, JPEG, GIF or WebP file. */
export function imageSize(bytes: Uint8Array): { width: number; height: number } | null {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50) return { width: dv.getUint32(16), height: dv.getUint32(20) };
  if (bytes.length > 10 && bytes[0] === 0x47 && bytes[1] === 0x49) return { width: dv.getUint16(6, true), height: dv.getUint16(8, true) };
  if (bytes.length > 30 && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") {
    const kind = String.fromCharCode(...bytes.slice(12, 16));
    if (kind === "VP8X") return { width: 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)), height: 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)) };
    if (kind === "VP8 ") return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff };
    if (kind === "VP8L") {
      const b = dv.getUint32(21, true);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) { i++; continue; }
      const marker = bytes[i + 1];
      const len = dv.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: dv.getUint16(i + 7), height: dv.getUint16(i + 5) };
      }
      i += 2 + len;
    }
  }
  return null;
}

/**
 * Checks and stores an uploaded file in the media bucket under prefix/YYYY/.
 * Returns null when no file was chosen, or an error message.
 */
export async function storeUpload(
  file: FormDataEntryValue | null,
  prefix: string,
  accept: "image" | "pdf" | "image-or-pdf",
): Promise<Stored | string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  const ext = TYPES[file.type];
  const isPdf = file.type === "application/pdf";
  if (!ext || (accept === "image" && isPdf) || (accept === "pdf" && !isPdf)) {
    return accept === "pdf" ? "That file isn't a PDF." : "Please choose a JPEG, PNG, WebP or GIF picture" + (accept === "image-or-pdf" ? ", or a PDF." : ".");
  }
  if (file.size > MAX_UPLOAD) return "That file is larger than 10 MB. Please make it smaller and try again.";
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (isPdf && String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") return "That file isn't a PDF.";
  const size = isPdf ? null : imageSize(bytes);
  if (!isPdf && !size) return "That picture couldn't be read. Please save it as JPEG or PNG and try again.";
  const year = new Date().getUTCFullYear();
  const id = crypto.randomUUID().slice(0, 8);
  const base = file.name.replace(/\.[^.]+$/, "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "file";
  const key = `${prefix}/${year}/${id}-${base}.${ext}`;
  await bucket().put(key, bytes, { httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" } });
  return { key, width: size?.width ?? null, height: size?.height ?? null };
}

export async function deleteMedia(key: string | null | undefined): Promise<void> {
  if (!key || /^https?:|^\//.test(key)) return;
  try { await bucket().delete(key); } catch {}
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

/** Copies a picture from another site into the media bucket. Returns its key, or null if it isn't a usable picture. */
export async function copyRemoteImage(src: string, prefix: string, name: string): Promise<Stored | null> {
  let res: Response;
  try {
    res = await fetch(src, { signal: AbortSignal.timeout(10000), headers: { accept: "image/*" }, redirect: "follow" });
  } catch { return null; }
  if (!res.ok) return null;
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const ext = EXT[type];
  if (!ext) return null;
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > MAX_UPLOAD) return null;
  const size = imageSize(bytes);
  if (!size || size.width < 120 || size.height < 80) return null; // tracking pixels and icons
  const year = new Date().getUTCFullYear();
  const base = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "image";
  const key = `${prefix}/${year}/${crypto.randomUUID().slice(0, 8)}-${base}.${ext}`;
  await bucket().put(key, bytes, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" } });
  return { key, width: size.width, height: size.height };
}
