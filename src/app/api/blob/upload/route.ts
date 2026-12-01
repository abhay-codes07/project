import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/guards";
import { isAllowedClientPath } from "@/lib/upload/blob";
import { MAX_UPLOAD_BYTES } from "@/lib/upload/magic";
import { rateLimit } from "@/lib/ratelimit";

/**
 * Issues short-lived client tokens for direct-to-Blob uploads.
 * Checks: signed-in user, path bound to that user, PDF/PNG/JPG only, 5 MB cap,
 * 10 uploads/hour. The real file type is re-checked by magic bytes on the
 * server before anything reads the file (see uploadAndExtractAction).
 */
export async function POST(request: Request) {
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const user = await getSessionUser();
        if (!user) throw new Error("UNAUTHENTICATED");
        if (!isAllowedClientPath(pathname, user.id)) throw new Error("BAD_PATH");
        const rl = await rateLimit("upload", user.id);
        if (!rl.success) throw new Error("RATE_LIMITED");
        return {
          allowedContentTypes: ["application/pdf", "image/png", "image/jpeg"],
          maximumSizeInBytes: MAX_UPLOAD_BYTES,
          addRandomSuffix: true,
          validUntil: Date.now() + 5 * 60 * 1000,
        };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    const code = (e as Error)?.message;
    const message =
      code === "UNAUTHENTICATED"
        ? "Please sign in again."
        : code === "RATE_LIMITED"
          ? "Upload limit reached (10 per hour). Please try again later."
          : "Upload not allowed.";
    return NextResponse.json(
      { error: message },
      { status: code === "UNAUTHENTICATED" ? 401 : code === "RATE_LIMITED" ? 429 : 400 },
    );
  }
}
