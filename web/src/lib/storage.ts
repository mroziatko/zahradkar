import { AwsClient } from "aws4fetch";

// S3-compatible object storage (SeaweedFS locally; AWS S3, Cloudflare R2, … in production). See ADR-0012.
// Env is read per call so `next build` needs none of it.
function client() {
  const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY, S3_REGION } = process.env;
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY || !S3_SECRET_KEY) throw new Error("S3_* env is not configured");
  const aws = new AwsClient({ accessKeyId: S3_ACCESS_KEY, secretAccessKey: S3_SECRET_KEY, service: "s3", region: S3_REGION || "auto" });
  // Path-style URLs work on every S3-compatible server.
  const url = (key = "") => `${S3_ENDPOINT.replace(/\/$/, "")}/${S3_BUCKET}${key ? "/" + encodeURIComponent(key) : ""}`;
  return { aws, url };
}

async function check(res: Response, what: string) {
  if (!res.ok) throw new Error(`S3 ${what} failed: ${res.status} ${await res.text()}`);
  return res;
}

export async function putObject(key: string, body: ArrayBuffer, contentType: string) {
  const { aws, url } = client();
  await check(await aws.fetch(url(key), { method: "PUT", body, headers: { "content-type": contentType } }), "put");
}

export async function getObject(key: string) {
  const { aws, url } = client();
  return check(await aws.fetch(url(key)), "get");
}

export async function deleteObject(key: string) {
  const { aws, url } = client();
  const res = await aws.fetch(url(key), { method: "DELETE" });
  if (!res.ok && res.status !== 404) await check(res, "delete");
}

/** Creates the bucket if missing. Called on server start when S3_CREATE_BUCKET=true (local Docker). */
export async function ensureBucket() {
  const { aws, url } = client();
  const res = await aws.fetch(url(), { method: "PUT" });
  // 409 = already exists (BucketAlreadyOwnedByYou / BucketAlreadyExists).
  if (!res.ok && res.status !== 409) await check(res, "create bucket");
}
