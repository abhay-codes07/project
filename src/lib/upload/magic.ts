/**
 * File type detection by magic bytes. The file name and the browser-supplied
 * MIME type are never trusted.
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type SniffedType = "application/pdf" | "image/png" | "image/jpeg";

export function sniffType(bytes: Uint8Array): SniffedType | null {
  const b = bytes;
  // %PDF-
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) {
    return "application/pdf";
  }
  // \x89PNG\r\n\x1a\n
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  return null;
}

export type FileCheck = { ok: true; type: SniffedType; bytes: Uint8Array } | { ok: false; error: string };

export async function checkFile(file: File, allowed: SniffedType[]): Promise<FileCheck> {
  if (file.size === 0) return { ok: false, error: "That file is empty." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "Files must be 5 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffType(bytes);
  if (!type || !allowed.includes(type)) {
    const names = allowed.map((t) => (t === "application/pdf" ? "PDF" : t === "image/png" ? "PNG" : "JPG"));
    return { ok: false, error: `Please upload a ${names.join(", ")} file.` };
  }
  return { ok: true, type, bytes };
}
