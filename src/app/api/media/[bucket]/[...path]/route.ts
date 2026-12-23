import { NextResponse } from "next/server";
import path from "path";

import { getCurrentAccount, toErrorResponse } from "@/lib/auth/account";
import { requireApiKey } from "@/lib/auth/api-context";
import { toApiErrorResponse } from "@/lib/api/v1/respond";
import { getT } from "@/lib/i18n/translate";
import { parseMediaObject } from "@/lib/storage/media-ref";
import {
  accountOwnsMedia,
  adminMediaAccessDeps,
} from "@/lib/storage/media-access";
import { readObject } from "@/lib/storage/local-fs";
import { ensureDbReady } from "@/db/ready";

const t = getT("Api");

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".pdf": "application/pdf",
  ".bin": "application/octet-stream",
};

function notFound(): NextResponse {
  return NextResponse.json({ error: t("media.notFound") }, { status: 404 });
}

async function callerAccountId(
  request: Request,
): Promise<{ accountId: string } | { response: NextResponse }> {
  if (request.headers.get("authorization")?.startsWith("Bearer wa_")) {
    try {
      const ctx = await requireApiKey(request, "messages:read");
      return { accountId: ctx.accountId };
    } catch (err) {
      return { response: toApiErrorResponse(err) };
    }
  }
  try {
    const ctx = await getCurrentAccount();
    return { accountId: ctx.accountId };
  } catch (err) {
    return { response: toErrorResponse(err) };
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ bucket: string; path: string[] }> },
) {
  await ensureDbReady();
  const { bucket, path: segments } = await params;

  const caller = await callerAccountId(request);
  if ("response" in caller) return caller.response;

  const ref = parseMediaObject(bucket, segments ?? []);
  if (!ref) return notFound();

  if (
    !(await accountOwnsMedia(ref.owner, caller.accountId, adminMediaAccessDeps))
  ) {
    return notFound();
  }

  const data = await readObject(ref.bucket, ref.path);
  if (!data) return notFound();

  const ext = path.extname(ref.path).toLowerCase();
  const contentType = CONTENT_TYPES[ext] || "application/octet-stream";
  return new NextResponse(new Uint8Array(data), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=300",
      "Referrer-Policy": "no-referrer",
    },
  });
}
