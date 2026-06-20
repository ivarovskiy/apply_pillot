import { RESUME_CONTENT_TYPES, type ResumeUploadTargetDto } from '@applypilot/shared-types';

export type ResumeContentType = typeof RESUME_CONTENT_TYPES.PDF | typeof RESUME_CONTENT_TYPES.DOCX;

/** Resolve a supported resume content type from a File, or null if unsupported. */
export function resolveContentType(file: File): ResumeContentType | null {
  const name = file.name.toLowerCase();
  if (file.type === RESUME_CONTENT_TYPES.PDF || name.endsWith('.pdf')) {
    return RESUME_CONTENT_TYPES.PDF;
  }
  if (file.type === RESUME_CONTENT_TYPES.DOCX || name.endsWith('.docx')) {
    return RESUME_CONTENT_TYPES.DOCX;
  }
  return null;
}

export function contentTypeLabel(contentType: string): string {
  if (contentType === RESUME_CONTENT_TYPES.PDF) return 'PDF';
  if (contentType === RESUME_CONTENT_TYPES.DOCX) return 'DOCX';
  return contentType;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * PUT the file bytes straight to storage via the presigned URL — never through the
 * JSON API client. Throws a plain Error on failure (storage isn't our ApiError shape).
 */
export async function putFileToPresigned(target: ResumeUploadTargetDto, file: File): Promise<void> {
  let response: Response;
  try {
    response = await fetch(target.url, {
      method: target.method,
      headers: target.headers,
      body: file,
    });
  } catch {
    throw new Error('Could not reach storage to upload the file');
  }
  if (!response.ok) {
    throw new Error(`Storage upload failed (${response.status})`);
  }
}
