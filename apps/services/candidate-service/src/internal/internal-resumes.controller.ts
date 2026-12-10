import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from "@nestjs/common";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { StorageService } from "../storage/storage.service.js";
import { GenerateInternalDownloadUrlDto } from "./dto/generate-internal-download-url.dto.js";

const INTERNAL_DOWNLOAD_EXPIRY_SECONDS = 300;

@Controller("internal/resumes")
@UseGuards(InternalServiceGuard)
export class InternalResumesController {
  constructor(private readonly storageService: StorageService) {}

  @Post("generate-download-url")
  @HttpCode(HttpStatus.OK)
  async generateDownloadUrl(@Body() dto: GenerateInternalDownloadUrlDto) {
    const downloadUrl = await this.storageService.generateVersionedDownloadUrl(
      dto.storageKey,
      dto.storageVersionId,
      INTERNAL_DOWNLOAD_EXPIRY_SECONDS,
    );

    return {
      downloadUrl,
      expiresAt: new Date(
        Date.now() + INTERNAL_DOWNLOAD_EXPIRY_SECONDS * 1000,
      ).toISOString(),
    };
  }
}
