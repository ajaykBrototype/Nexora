import type { Readable } from 'node:stream';

export const STORAGE_SERVICE = 'STORAGE_SERVICE';

export interface IStorageService {
  saveFile(key: string, buffer: Buffer, mimeType: string): Promise<void>;
  deleteFile(key: string): Promise<void>;
  fileExists(key: string): Promise<boolean>;
  getFileStream(key: string): Promise<Readable>;
}
