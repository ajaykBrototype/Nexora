import { Injectable, Logger } from '@nestjs/common';
import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import type { Readable } from 'node:stream';
import * as path from 'node:path';
import { IStorageService } from './storage.interface.js';

@Injectable()
export class LocalStorageService implements IStorageService {
  private readonly logger = new Logger(LocalStorageService.name);
  private readonly baseDir: string;

  constructor() {
    this.baseDir = path.resolve(
      process.env['LOCAL_STORAGE_DIR'] ||
        path.join(process.cwd(), 'storage', 'private'),
    );
  }

  private resolveSafePath(key: string): string {
    const normalizedKey = key.replace(/^[/\\]+/, '');
    const resolved = path.resolve(this.baseDir, normalizedKey);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid storage key: path traversal detected');
    }
    return resolved;
  }

  async saveFile(key: string, buffer: Buffer, _mimeType: string): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, buffer);
  }

  async deleteFile(key: string): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    try {
      await unlink(targetPath);
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code !== 'ENOENT') {
        this.logger.warn(`Failed to delete file at ${key}: ${String(err)}`);
      }
    }
  }

  async fileExists(key: string): Promise<boolean> {
    const targetPath = this.resolveSafePath(key);
    try {
      await access(targetPath);
      return true;
    } catch {
      return false;
    }
  }

  async getFileStream(key: string): Promise<Readable> {
    const targetPath = this.resolveSafePath(key);
    await access(targetPath);
    return createReadStream(targetPath);
  }
}
