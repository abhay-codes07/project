import "server-only";
import { createHmac } from "node:crypto";
import { del, get } from "@vercel/blob";
import { env } from "@/env";
import { MAX_UPLOAD_BYTES } from "./magic";

/**
 * Uploads go straight from the browser to Vercel Blob (private access), so a
 * 5 MB PDF never has to pass through a serverless function body (Vercel caps
 * those at 4.5 MB). Each blob path is bound to its owner without revealing
 * the user id:  uploads/<ownerTag>/<uuid>.<ext>  where ownerTag = HMAC(userId).
 */

export function ownerTag(userId: string): string {
  return createHmac("sha256", env.AUTH_SECRET ?? "dev")
    .update(`blob-owner:${userId}`)
    .digest("hex")
    .slice(0, 24);
}

const PATH_RE = /^uploads\/([a-f0-9]{24})\/[0-9a-f-]{36}\.(pdf|png|jpg)$/;

/** Path the client is allowed to request a token for. */
export function isAllowedClientPath(pathname: string, userId: string): boolean {
  const m = PATH_RE.exec(pathname);
  return !!m && m[1] === ownerTag(userId);
}

/** A blob URL is accepted only if it is in a Vercel Blob store AND owned by this user. */
export function ownedBlobPathname(url: string, userId: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !u.hostname.endsWith(".blob.vercel-storage.com")) return null;
    const pathname = decodeURIComponent(u.pathname.replace(/^\//, ""));
    // addRandomSuffix appends "-<suffix>" before the extension.
    const normalised = pathname.replace(/-[A-Za-z0-9]{20,40}(\.(pdf|png|jpg))$/, "$1");
    const m = PATH_RE.exec(normalised);
    return m && m[1] === ownerTag(userId) ? pathname : null;
  } catch {
    return null;
  }
}

/** Read a private blob into memory, refusing anything over the size cap. */
export async function readPrivateBlob(url: string): Promise<Uint8Array | null> {
  const res = await get(url, { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) return null;
  const reader = res.stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_UPLOAD_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

export async function deleteBlob(url: string) {
  await del(url).catch(() => undefined);
}
