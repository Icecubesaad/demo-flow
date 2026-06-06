import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import fs from "node:fs";

const ACCOUNT_ID = process.env.R2_ACCOUNT_ID!;
const ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID!;
const SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY!;
const BUCKET = process.env.R2_BUCKET_NAME ?? "keystone";
const PUBLIC_URL = process.env.R2_PUBLIC_URL ?? "";

const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: ACCESS_KEY_ID,
    secretAccessKey: SECRET_ACCESS_KEY,
  },
});

export async function uploadVideoToStorage(
  localPath: string,
  key: string
): Promise<string> {
  const body = fs.readFileSync(localPath);

  await r2.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: "video/mp4",
    })
  );

  // If a public URL is configured, return the direct public URL
  if (PUBLIC_URL) {
    return `${PUBLIC_URL}/${key}`;
  }

  // Otherwise return the key for signed URL generation
  return key;
}

export async function createSignedDownloadUrl(
  key: string,
  expiresInSeconds = 3600
): Promise<string> {
  // If public URL is available, use it directly (no signing needed)
  if (PUBLIC_URL) {
    return `${PUBLIC_URL}/${key}`;
  }

  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: key,
  });

  return getSignedUrl(r2, command, { expiresIn: expiresInSeconds });
}
