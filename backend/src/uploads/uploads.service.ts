import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { UploadBusinessAssetDto } from './dto/upload-business-asset.dto';

export const MAX_BUSINESS_ASSET_BYTES = 2 * 1024 * 1024;
export const UPLOADS_ASSET_FILENAME_REGEX = /^[a-f0-9]{24}\.(png|jpg|webp|svg)$/;
const DATA_URI_REGEX = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=\r\n]+)$/;

const FORBIDDEN_SVG_PATTERNS: readonly { pattern: RegExp; label: string }[] = [
  { pattern: /<\s*script\b/i, label: '<script>' },
  { pattern: /\bon[a-z]+\s*=/i, label: 'inline event handler (on*=)' },
  { pattern: /javascript\s*:/i, label: 'javascript: URI' },
  { pattern: /<\s*foreignObject\b/i, label: '<foreignObject>' },
  { pattern: /<\s*iframe\b/i, label: '<iframe>' },
  { pattern: /<\s*object\b/i, label: '<object>' },
  { pattern: /<\s*embed\b/i, label: '<embed>' },
  { pattern: /xlink\s*:\s*href\s*=\s*["']\s*http/i, label: 'external xlink:href' },
  { pattern: /\bhref\s*=\s*["']\s*http/i, label: 'external href' },
  { pattern: /<\s*use\b[^>]*\bhref\s*=\s*["']\s*(?!#)/i, label: 'external <use href>' },
];

export type AssetExtension = 'png' | 'jpg' | 'webp' | 'svg';

export interface UploadBusinessAssetResult {
  url: string;
  meta: {
    kind: 'logo' | 'banner';
    mimeType: string;
    sizeBytes: number;
    originalName: string | null;
    uploadedAt: string;
  };
}

export function getUploadsDir(): string {
  return path.resolve(process.cwd(), 'uploads', 'business-assets');
}

export function detectImageExtensionByMagicBytes(buffer: Buffer): {
  ext: 'png' | 'jpg' | 'webp';
  mimeType: string;
} | null {
  if (buffer.length >= 8) {
    const isPng =
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;
    if (isPng) {
      return { ext: 'png', mimeType: 'image/png' };
    }
  }

  if (buffer.length >= 3) {
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (isJpeg) {
      return { ext: 'jpg', mimeType: 'image/jpeg' };
    }
  }

  if (buffer.length >= 12) {
    const isRiff = buffer.subarray(0, 4).toString('ascii') === 'RIFF';
    const isWebp = buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    if (isRiff && isWebp) {
      return { ext: 'webp', mimeType: 'image/webp' };
    }
  }

  return null;
}

export function validateAndSanitizeSvg(buffer: Buffer): Buffer {
  const raw = buffer.toString('utf8');
  if (!/<\s*svg\b/i.test(raw)) {
    throw new BadRequestException('SVG file must contain a valid <svg> root element.');
  }

  for (const rule of FORBIDDEN_SVG_PATTERNS) {
    if (rule.pattern.test(raw)) {
      throw new BadRequestException(`SVG upload rejected: forbidden content (${rule.label}).`);
    }
  }

  const sanitized = raw.replace(/<\?xml[^>]*\?>/gi, '').trim();
  return Buffer.from(sanitized, 'utf8');
}

function getContentTypeForExt(ext: AssetExtension): string {
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'jpg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'svg':
      return 'image/svg+xml';
  }
}

function sanitizeOriginalName(name?: string): string | null {
  if (!name) {
    return null;
  }
  const base = path.basename(name).trim().slice(0, 120);
  return base.length > 0 ? base : null;
}

@Injectable()
export class UploadsService {
  async saveBusinessAsset(dto: UploadBusinessAssetDto): Promise<UploadBusinessAssetResult> {
    const match = DATA_URI_REGEX.exec(dto.dataUri.trim());
    if (!match) {
      throw new BadRequestException(
        'dataUri must be a valid base64-encoded PNG, JPEG, WebP, or SVG image data URI.',
      );
    }

    const declaredMime = match[1].toLowerCase();
    const base64Payload = match[2].replace(/\s+/g, '');

    if (!base64Payload || base64Payload.length % 4 !== 0) {
      throw new BadRequestException('Uploaded image contains malformed base64 data.');
    }

    const rawBuffer = Buffer.from(base64Payload, 'base64');
    if (rawBuffer.byteLength === 0) {
      throw new BadRequestException('Uploaded image file is empty.');
    }

    if (rawBuffer.byteLength > MAX_BUSINESS_ASSET_BYTES) {
      throw new BadRequestException('Uploaded image size must not exceed 2 MB.');
    }

    let ext: AssetExtension;
    let finalMime: string;
    let finalBuffer: Buffer;

    if (declaredMime === 'image/svg+xml') {
      finalBuffer = validateAndSanitizeSvg(rawBuffer);
      ext = 'svg';
      finalMime = 'image/svg+xml';
    } else if (
      declaredMime === 'image/png' ||
      declaredMime === 'image/jpeg' ||
      declaredMime === 'image/jpg' ||
      declaredMime === 'image/webp'
    ) {
      const detected = detectImageExtensionByMagicBytes(rawBuffer);
      if (!detected) {
        throw new BadRequestException(
          'Uploaded file content does not match a valid PNG, JPEG, or WebP image.',
        );
      }
      ext = detected.ext;
      finalMime = detected.mimeType;
      finalBuffer = rawBuffer;
    } else {
      throw new BadRequestException('Only PNG, JPEG, WebP, and sanitized SVG images are allowed.');
    }

    const uploadsDir = getUploadsDir();
    await mkdir(uploadsDir, { recursive: true });

    const filename = `${randomBytes(12).toString('hex')}.${ext}`;
    const fullPath = path.join(uploadsDir, filename);
    const resolvedPath = path.resolve(fullPath);

    if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
      throw new BadRequestException('Invalid upload destination.');
    }

    await writeFile(resolvedPath, finalBuffer);

    return {
      url: `/api/uploads/business-assets/${filename}`,
      meta: {
        kind: dto.kind,
        mimeType: finalMime,
        sizeBytes: finalBuffer.byteLength,
        originalName: sanitizeOriginalName(dto.fileName),
        uploadedAt: new Date().toISOString(),
      },
    };
  }

  async readBusinessAsset(filename: string): Promise<{ buffer: Buffer; contentType: string }> {
    const trimmed = filename.trim();
    const match = UPLOADS_ASSET_FILENAME_REGEX.exec(trimmed);
    if (!match) {
      throw new NotFoundException('Business asset not found.');
    }

    const uploadsDir = getUploadsDir();
    const resolvedPath = path.resolve(uploadsDir, trimmed);
    if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
      throw new NotFoundException('Business asset not found.');
    }

    try {
      const buffer = await readFile(resolvedPath);
      const ext = match[1] as AssetExtension;
      return {
        buffer,
        contentType: getContentTypeForExt(ext),
      };
    } catch {
      throw new NotFoundException('Business asset not found.');
    }
  }
}
