import { NextResponse } from "next/server";

import { requireRole, toErrorResponse } from "@/lib/auth/account";
import { ensureDbReady } from "@/db/ready";
import { isMediaBucket } from "@/lib/storage/media-ref";
import { deleteObject, writeObject } from "@/lib/storage/local-fs";
import { MEDIA_MAX_BYTES } from "@/lib/storage/upload-media";

export async function POST(request: Request) {
  try {
    await ensureDbReady();
    const ctx = await requireRole("agent");
    const form = await request.formData();
    const bucket = String(form.get("bucket") || "");
    const objectPath = String(form.get("path") || "");
    const file = form.get("file");

    if (!isMediaBucket(bucket) || !objectPath || !(file instanceof File)) {
      return NextResponse.json({ error: "Invalid upload" }, { status: 400 });
    }
    if (!objectPath.startsWith(`account-${ctx.accountId}/`)) {
      return NextResponse.json({ error: "Forbidden path" }, { status: 403 });
    }
    if (file.size > MEDIA_MAX_BYTES) {
      return NextResponse.json({ error: "File too large" }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    // Writes into TinyTyke `uploads/wa-*` and returns `${S3_URL}/…`.
    const publicUrl = await writeObject(bucket, objectPath, buf);
    return NextResponse.json({
      path: objectPath,
      publicUrl,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureDbReady();
    const ctx = await requireRole("agent");
    const body = (await request.json()) as { bucket?: string; path?: string };
    if (!body.bucket || !body.path || !isMediaBucket(body.bucket)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    if (!body.path.startsWith(`account-${ctx.accountId}/`)) {
      return NextResponse.json({ error: "Forbidden path" }, { status: 403 });
    }
    await deleteObject(body.bucket, body.path);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
