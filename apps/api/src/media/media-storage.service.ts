import { Inject, Injectable } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnv } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { decodeValidatedImageBase64 } from "./image-magic";

export interface UploadImageInput {
  filename: string;
  mimeType: string;
  dataBase64: string;
  altText?: string;
  caption?: string;
}

@Injectable()
export class MediaStorageService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  async uploadImage(ownerId: string, input: UploadImageInput) {
    const decoded = decodeValidatedImageBase64({
      dataBase64: input.dataBase64,
      declaredMimeType: input.mimeType,
    });

    const env = loadEnv();
    const fileId = randomBytes(16).toString("hex");
    const safeOwnerSegment = ownerId.replace(/[^a-zA-Z0-9_-]/g, "");
    const relativePath = `${safeOwnerSegment}/${fileId}.${decoded.ext}`;
    const absoluteDir = path.resolve(env.UPLOAD_DIR, safeOwnerSegment);
    const absoluteFile = path.resolve(absoluteDir, `${fileId}.${decoded.ext}`);

    await mkdir(absoluteDir, { recursive: true });
    await writeFile(absoluteFile, decoded.buffer);

    return this.prisma.mediaAsset.create({
      data: {
        ownerId,
        storageKey: relativePath,
        publicUrl: `/uploads/${relativePath}`,
        mimeType: decoded.mimeType,
        sizeBytes: decoded.buffer.length,
        altText: input.altText ?? input.filename.slice(0, 280),
        caption: input.caption ?? null,
      },
    });
  }
}
