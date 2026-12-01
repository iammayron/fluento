import "server-only";
import { DeleteObjectCommand, DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, NoSuchKey, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/** Private S3-compatible bucket (RustFS locally, see docker-compose.yml). Reads go through our routes, never straight to the bucket. */
const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? "us-east-1",
  forcePathStyle: true, // RustFS/MinIO and most S3-compatibles
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" },
});
const Bucket = process.env.S3_BUCKET ?? "fluento";

export async function putObject(key: string, body: Buffer | Uint8Array, contentType: string) {
  await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
}

/** The object's bytes and type, or null when the key doesn't exist. */
export async function getObject(key: string): Promise<{ data: Buffer; contentType: string } | null> {
  try {
    const r = await s3.send(new GetObjectCommand({ Bucket, Key: key }));
    return { data: Buffer.from(await r.Body!.transformToByteArray()), contentType: r.ContentType ?? "application/octet-stream" };
  } catch (e) {
    if (e instanceof NoSuchKey || (e as { name?: string }).name === "NoSuchKey") return null;
    throw e;
  }
}

export async function deleteObject(key: string) {
  await s3.send(new DeleteObjectCommand({ Bucket, Key: key }));
}

/** Deletes every object under `prefix` (e.g. "rec/<userId>/"), 1000 per request. */
export async function deletePrefix(prefix: string) {
  let token: string | undefined;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken: token }));
    const keys = (page.Contents ?? []).map((o) => ({ Key: o.Key! }));
    if (keys.length) await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: keys } }));
    token = page.NextContinuationToken;
  } while (token);
}
