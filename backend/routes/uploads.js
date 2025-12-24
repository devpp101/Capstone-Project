const express = require('express');
const multer = require('multer');
const { PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const crypto = require('crypto');
const sharp = require('sharp');
const { s3Client, bucketName, bucketRegion } = require('../config/s3');
const { verifyToken } = require('./auth');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8MB default limit
  },
});

const sanitizeSegment = (segment) => segment.replace(/[^a-zA-Z0-9/_-]/g, '');
const sanitizeFileName = (name) => name.replace(/[^a-zA-Z0-9_.-]/g, '_');

// POST /api/uploads - multipart form-data with field 'file'
router.post('/', verifyToken, upload.single('file'), async (req, res) => {
  try {
    if (!s3Client || !bucketName) {
      return res.status(500).json({ error: 'S3 storage not configured' });
    }

    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const { buffer, mimetype, originalname = 'upload.bin' } = req.file;
    const requestedFolder =
      typeof req.body?.folder === 'string' && req.body.folder.trim().length
        ? req.body.folder.trim()
        : 'uploads';

    const sanitizedFolder = sanitizeSegment(requestedFolder)
      .replace(/^\/+/, '')
      .replace(/\/+$/, '');
    const safeFolder = sanitizedFolder || 'uploads';
    const randomId = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');

    const fallbackName = sanitizeFileName(originalname) || 'upload.bin';
    const needsExtension = !/\.[A-Za-z0-9]+$/.test(fallbackName);
    let safeName = needsExtension ? `${fallbackName}.bin` : fallbackName;

    let uploadBuffer = buffer;
    let uploadMime = mimetype || 'application/octet-stream';

    const lowerMime = (mimetype || '').toLowerCase();
    const lowerName = (originalname || '').toLowerCase();
    const isHeic = /image\/hei(c|f)/.test(lowerMime) || /\.(heic|heif)$/.test(lowerName);

    if (isHeic) {
      try {
        uploadBuffer = await sharp(buffer).rotate().jpeg({ quality: 90 }).toBuffer();
        uploadMime = 'image/jpeg';
        const baseName = sanitizeFileName((originalname || '').replace(/\.[^/.]+$/, '')) || 'photo';
        safeName = `${baseName}.jpg`;
      } catch (conversionErr) {
        console.error('HEIC conversion failed', conversionErr);
        return res.status(400).json({ error: 'Failed to convert HEIC image. Please upload JPG/PNG.' });
      }
    }

    const key = `${safeFolder}/${Date.now()}_${randomId}_${safeName}`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: uploadBuffer,
        ContentType: uploadMime,
        Metadata: {
          uploadedBy: req.userId || 'unknown',
        },
      })
    );

    const signedUrl = await getSignedUrl(
      s3Client,
      new GetObjectCommand({
        Bucket: bucketName,
        Key: key,
      }),
      { expiresIn: 60 * 60 * 24 * 7 } // 7 days
    );

    const regionSegment =
      bucketRegion && bucketRegion !== 'us-east-1' ? `.${bucketRegion}` : '';
    const encodedKey = key
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    const publicUrl = `https://${bucketName}.s3${regionSegment}.amazonaws.com/${encodedKey}`;

    res.status(201).json({
      key,
      url: signedUrl,
      publicUrl,
      bucket: bucketName,
    });
  } catch (err) {
    console.error('Upload error', err);
    res.status(500).json({ error: 'Server upload error' });
  }
});

module.exports = router;
