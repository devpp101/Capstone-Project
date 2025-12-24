// backend/config/s3.js
// Centralized AWS S3 client configuration. Reads credentials from environment variables.

const { S3Client } = require('@aws-sdk/client-s3');

const {
  AWS_ACCESS_KEY_ID,
  AWS_SECRET_ACCESS_KEY,
  AWS_REGION,
  S3_BUCKET,
} = process.env;

const missing = [];
if (!AWS_ACCESS_KEY_ID) missing.push('AWS_ACCESS_KEY_ID');
if (!AWS_SECRET_ACCESS_KEY) missing.push('AWS_SECRET_ACCESS_KEY');
if (!AWS_REGION) missing.push('AWS_REGION');
if (!S3_BUCKET) missing.push('S3_BUCKET');

if (missing.length) {
  console.warn(
    `[S3] Missing required environment variables: ${missing.join(
      ', '
    )}. Upload routes will fail until they are provided.`
  );
}

const s3Client =
  missing.length === 0
    ? new S3Client({
        region: AWS_REGION,
        credentials: {
          accessKeyId: AWS_ACCESS_KEY_ID,
          secretAccessKey: AWS_SECRET_ACCESS_KEY,
        },
      })
    : null;

module.exports = {
  s3Client,
  bucketName: S3_BUCKET,
  bucketRegion: AWS_REGION,
};

