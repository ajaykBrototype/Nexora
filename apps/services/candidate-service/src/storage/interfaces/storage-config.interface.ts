export interface StorageConfig {
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

export interface PresignedUploadResult {
  url: string;
  fields: Record<string, string>;
}

export interface VerifiedObjectMetadata {
  contentLength: number;
  contentType: string;
}

export interface VerifiedObjectVersionMetadata extends VerifiedObjectMetadata {
  versionId: string;
}

export interface CopiedObjectResult {
  versionId: string;
}
