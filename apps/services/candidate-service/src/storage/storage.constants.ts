export const S3_CLIENT = Symbol("S3_CLIENT");
export const STORAGE_CONFIG = Symbol("STORAGE_CONFIG");

export const DEFAULT_UPLOAD_EXPIRY_SECONDS = 300;
export const DEFAULT_DOWNLOAD_EXPIRY_SECONDS = 300;
export const MAX_DOWNLOAD_EXPIRY_SECONDS = 900;
export const MAX_UPLOAD_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_UPLOAD_MIME_TYPES = ["application/pdf"] as const;
export const PDF_MAGIC_BYTES = Buffer.from("%PDF-");
