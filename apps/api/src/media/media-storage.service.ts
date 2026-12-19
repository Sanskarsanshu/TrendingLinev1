import { Inject, Injectable, Logger } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { loadEnv } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { decodeValidatedImageBase64 } from "./image-magic";
import { validateVideoBuffer } from "./video-magic";

export interface UploadImageInput {
  filename: string;
  mimeType: string;
  dataBase64: string;
  altText?: string;
  caption?: string;
}

export interface UploadVideoInput {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  altText?: string;
  caption?: string;
}

@Injectable()
export class MediaStorageService {
  private readonly logger = new Logger(MediaStorageService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async uploadImage(ownerId: string, input: UploadImageInput) {
    const decoded = decodeValidatedImageBase64({
      dataBase64: input.dataBase64,
      declaredMimeType: input.mimeType,
    });

    let outputBuffer = decoded.buffer;
    let outputMimeType: string = decoded.mimeType;
    let outputExt: string = decoded.ext;
    let width: number | null = null;
    let height: number | null = null;

    if (decoded.mimeType !== "image/gif") {
      try {
        const processed = await sharp(decoded.buffer)
          .rotate()
          .resize({
            width: 1920,
            withoutEnlargement: true,
          })
          .webp({ quality: 82 })
          .toBuffer({ resolveWithObject: true });

        outputBuffer = processed.data;
        outputMimeType = "image/webp";
        outputExt = "webp";
        width = processed.info.width ?? null;
        height = processed.info.height ?? null;
      } catch (err) {
        this.logger.warn(
          `sharp optimization skipped (${err instanceof Error ? err.message : String(err)}); storing original validated image`,
        );
      }
    } else {
      try {
        const meta = await sharp(decoded.buffer).metadata();
        width = meta.width ?? null;
        height = meta.height ?? null;
      } catch {
        width = null;
        height = null;
      }
    }

    const env = loadEnv();
    const fileId = randomBytes(16).toString("hex");
    const safeOwnerSegment = ownerId.replace(/[^a-zA-Z0-9_-]/g, "") || "staff";
    const relativePath = `${safeOwnerSegment}/${fileId}.${outputExt}`;
    const absoluteDir = path.resolve(env.UPLOAD_DIR, safeOwnerSegment);
    const absoluteFile = path.resolve(absoluteDir, `${fileId}.${outputExt}`);

    await mkdir(absoluteDir, { recursive: true });
    await writeFile(absoluteFile, outputBuffer);

    const apiOrigin = env.API_URL.replace(/\/+$/, "");

    return this.prisma.mediaAsset.create({
      data: {
        ownerId,
        storageKey: relativePath,
        publicUrl: `${apiOrigin}/uploads/${relativePath}`,
        mimeType: outputMimeType,
        sizeBytes: outputBuffer.length,
        width,
        height,
        altText: input.altText ?? input.filename.slice(0, 280),
        caption: input.caption ?? null,
      },
    });
  }

  async uploadVideo(ownerId: string, input: UploadVideoInput) {
    const validated = validateVideoBuffer({
      buffer: input.buffer,
      declaredMimeType: input.mimeType,
    });

    const env = loadEnv();
    const fileId = randomBytes(16).toString("hex");
    const safeOwnerSegment = ownerId.replace(/[^a-zA-Z0-9_-]/g, "") || "staff";
    const relativePath = `${safeOwnerSegment}/${fileId}.${validated.ext}`;
    const absoluteDir = path.resolve(env.UPLOAD_DIR, safeOwnerSegment);
    const absoluteFile = path.resolve(absoluteDir, `${fileId}.${validated.ext}`);

    await mkdir(absoluteDir, { recursive: true });
    await writeFile(absoluteFile, validated.buffer);

    const apiOrigin = env.API_URL.replace(/\/+$/, "");

    return this.prisma.mediaAsset.create({
      data: {
        ownerId,
        storageKey: relativePath,
        publicUrl: `${apiOrigin}/uploads/${relativePath}`,
        mimeType: validated.mimeType,
        sizeBytes: validated.buffer.length,
        width: null,
        height: null,
        altText: input.altText ?? input.filename.slice(0, 280),
        caption: input.caption ?? null,
      },
    });
  }
}
