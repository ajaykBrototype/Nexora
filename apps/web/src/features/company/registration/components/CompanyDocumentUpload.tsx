import React, { useRef, useState } from 'react';
import { Upload, FileCheck, Trash2, Eye, AlertCircle, Loader2 } from 'lucide-react';
import { UploadedDocumentMeta } from '../types/company-registration.types';

interface CompanyDocumentUploadProps {
  label: string;
  description: string;
  required?: boolean;
  document: UploadedDocumentMeta | null;
  error?: string | null;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
}

export const CompanyDocumentUpload: React.FC<CompanyDocumentUploadProps> = ({
  label,
  description,
  required = false,
  document,
  error,
  onUpload,
  onRemove,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit: 10MB
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('File size exceeds the 10 MB limit.');
      return;
    }

    // Check mime type
    const validTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    if (!validTypes.includes(file.type)) {
      setErrorMessage('Unsupported format. Please upload PDF, PNG, or JPG.');
      return;
    }

    try {
      setErrorMessage(null);
      setIsUploading(true);
      await onUpload(file);
    } catch (err) {
      setErrorMessage('Upload failed. Please try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="p-4 rounded-xl bg-[#121721] border border-[#212936] space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-zinc-200">{label}</span>
            {required ? (
              <span className="text-[#00D2FF] text-xs font-bold">*</span>
            ) : (
              <span className="text-[10px] text-zinc-500 font-mono">(Optional)</span>
            )}
          </div>
          <p className="text-[11px] text-zinc-400 mt-0.5">{description}</p>
        </div>

        {document && (
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
            Pending Review
          </span>
        )}
      </div>

      {document ? (
        <div className="flex items-center justify-between p-3 rounded-lg bg-[#0E131C] border border-[#1E2636]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
              <FileCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">{document.name}</p>
              <p className="text-[11px] text-zinc-500 font-mono">
                {formatFileSize(document.size)} • Uploaded {new Date(document.uploadedAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {document.fileUrl && (
              <a
                href={document.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="p-1.5 text-zinc-400 hover:text-[#00D2FF] transition-colors"
                title="Preview document"
              >
                <Eye className="w-4 h-4" />
              </a>
            )}
            <button
              type="button"
              onClick={onRemove}
              className="p-1.5 text-zinc-400 hover:text-red-400 transition-colors"
              title="Remove document"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="relative border border-dashed border-[#283244] hover:border-[#00D2FF]/40 bg-[#0E131C]/60 rounded-lg p-5 text-center transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={handleFileChange}
            disabled={isUploading}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
          />
          <div className="flex flex-col items-center justify-center gap-1.5">
            {isUploading ? (
              <Loader2 className="w-6 h-6 text-[#00D2FF] animate-spin" />
            ) : (
              <Upload className="w-6 h-6 text-zinc-500" />
            )}
            <p className="text-xs font-medium text-zinc-300">
              {isUploading ? 'Encrypting and uploading...' : 'Drop file here, or click to browse'}
            </p>
            <p className="text-[10px] text-zinc-500">PDF, PNG, JPG up to 10 MB</p>
          </div>
        </div>
      )}

      {error && !document && (
        <div className="flex items-center gap-1.5 text-xs text-rose-400 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center gap-1.5 text-xs text-red-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
