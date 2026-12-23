import { mkdir, writeFile, unlink, access, readFile } from "fs/promises";
import path from "path";
import { constants, existsSync } from "fs";

/** Disk folder names under TinyTyke uploads/ (same layout S3 mirrors). */
export const BUCKET_DIRS: Record<string, string> = {
  avatars: "wa-avatars",
  "chat-media": "wa-chat-media",
  "flow-media": "wa-flow-media",
};

const FOLDER_TO_BUCKET: Record<string, string> = Object.fromEntries(
  Object.entries(BUCKET_DIRS).map(([bucket, folder]) => [folder, bucket]),
);

export function diskFolderForBucket(bucket: string): string {
  return BUCKET_DIRS[bucket] ?? `wa-${bucket}`;
}

export function bucketForDiskFolder(folder: string): string | null {
  return FOLDER_TO_BUCKET[folder] ?? null;
}

/**
 * Prefer TinyTyke backend uploads/ when WACRM sits next to it so files
 * land in the same tree that S3 /api/img already serves.
 */
function defaultUploadsRoot(): string {
  const siblingBackend = path.resolve(process.cwd(), "../tinytyke_backend");
  if (existsSync(siblingBackend)) {
    return path.join(siblingBackend, "uploads");
  }
  return path.join(process.cwd(), "uploads");
}

export function uploadsRoot(): string {
  return process.env.WA_UPLOADS_DIR || defaultUploadsRoot();
}

export function bucketDir(bucket: string): string {
  return path.join(uploadsRoot(), diskFolderForBucket(bucket));
}

export function absoluteObjectPath(bucket: string, objectPath: string): string {
  const safe = objectPath.replace(/^[/\\]+/, "").replace(/\.\./g, "");
  return path.join(bucketDir(bucket), safe);
}

/** Public URL stored in DB — TinyTyke convention S3_URL + wa folder + path. */
export function publicObjectUrl(bucket: string, objectPath: string): string {
  const base = (process.env.S3_URL || "").replace(/\/$/, "");
  const folder = diskFolderForBucket(bucket);
  const safe = objectPath.replace(/^[/\\]+/, "");
  if (base) return `${base}/${folder}/${safe}`;
  return `/api/media/${bucket}/${safe}`;
}

export async function writeObject(
  bucket: string,
  objectPath: string,
  data: Buffer,
): Promise<string> {
  const full = absoluteObjectPath(bucket, objectPath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
  return publicObjectUrl(bucket, objectPath);
}

export async function readObject(
  bucket: string,
  objectPath: string,
): Promise<Buffer | null> {
  const full = absoluteObjectPath(bucket, objectPath);
  try {
    await access(full, constants.R_OK);
    return readFile(full);
  } catch {
    return null;
  }
}

export async function deleteObject(
  bucket: string,
  objectPath: string,
): Promise<void> {
  const full = absoluteObjectPath(bucket, objectPath);
  try {
    await unlink(full);
  } catch {
    // ignore missing
  }
}

export async function objectExists(
  bucket: string,
  objectPath: string,
): Promise<boolean> {
  try {
    await access(absoluteObjectPath(bucket, objectPath), constants.R_OK);
    return true;
  } catch {
    return false;
  }
}
