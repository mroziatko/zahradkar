# 0012 – S3-compatible object storage; SeaweedFS for local Docker

Date: 2026-12-09 · Status: accepted (refines ADR-0004's plan of MinIO / Vercel Blob)

## Context
Photos and the map underlay need object storage that works on Vercel and on a plain Docker host.
MinIO no longer publishes community Docker images (`minio/minio` and `quay.io/minio/minio` can't be pulled).
Vercel Blob has its own API, so supporting it means a second storage implementation.

## Decision
- One storage module (`web/src/lib/storage.ts`) speaking the S3 API through `aws4fetch` (tiny, no AWS SDK), path-style URLs.
- Local Docker runs SeaweedFS (`chrislusf/seaweedfs`, Apache-2.0) with credentials from `AWS_ACCESS_KEY_ID/SECRET`;
  the app creates the bucket on start when `S3_CREATE_BUCKET=true`. Telemetry is off.
- Production: any S3-compatible service (AWS S3, Cloudflare R2, Backblaze B2, a self-hosted SeaweedFS). Vercel Blob is not supported.
- Files are never public: the browser gets `/files/:id`, served by the app after an access check. Uploads accept only
  JPEG, PNG and WebP, detected from the file's first bytes, up to 10 MB.

## Consequences
- Vercel deployers need an S3 bucket from another provider.
- SeaweedFS's S3 config file (`-s3.config`) was ignored in 4.x and allowed anonymous access; only the env-var
  credentials enforce auth. The integration test checks that wrong credentials are refused.
- Serving through the app costs bandwidth on the app server; fine at garden scale.
