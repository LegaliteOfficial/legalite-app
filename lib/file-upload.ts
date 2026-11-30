/**
 * File uploads go through the Legalite API, which encrypts each file with
 * the firm's key before it reaches storage. The browser never writes to
 * Cloudinary or a storage bucket directly, and files are only read back
 * through short-lived download links the API issues.
 */

import { apiUrl } from '@/lib/api-url'
import { getAccessToken, refreshAccessToken } from '@/lib/auth/session-client'

export type UploadTarget = 'attachments' | 'documents' | 'library'

/** Mirrors FILE_MAX_BYTES on the API (default 50 MB). */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024

export class UploadError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'UploadError'
    this.status = status
  }
}

interface UploadDeps {
  fetchImpl?: typeof fetch
  token?: () => Promise<string | null>
  refresh?: () => Promise<unknown>
}

/**
 * POST one file (multipart field `file`) plus text fields to
 * /api/files/<target>. Retries once with a renewed token if the API says the
 * session expired mid-upload.
 */
export async function uploadFile<T>(
  target: UploadTarget,
  file: File,
  fields: Record<string, string> = {},
  deps: UploadDeps = {},
): Promise<T> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new UploadError(
      `${file.name} is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`,
      413,
    )
  }
  const fetchImpl = deps.fetchImpl ?? fetch
  const token = deps.token ?? getAccessToken
  const refresh = deps.refresh ?? refreshAccessToken

  const send = async (bearer: string | null) => {
    const form = new FormData()
    // The name travels as a UTF-8 field too: multipart file names are not
    // reliably decoded on the server.
    form.append('file_name', file.name)
    for (const [k, v] of Object.entries(fields)) form.append(k, v)
    form.append('file', file, file.name)
    try {
      return await fetchImpl(apiUrl(`/api/files/${target}`), {
        method: 'POST',
        headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
        body: form,
      })
    } catch {
      throw new UploadError(
        'Upload failed: could not reach Legalite. Check your connection and try again.',
        0,
      )
    }
  }

  let res = await send(await token())
  if (res.status === 401) {
    await refresh()
    res = await send(await token())
  }
  if (!res.ok) throw new UploadError(await errorMessage(res), res.status)
  return (await res.json()) as T
}

async function errorMessage(res: Response): Promise<string> {
  if (res.status === 413) return 'That file is too large to upload.'
  try {
    const body = (await res.json()) as { message?: string | string[] }
    const msg = Array.isArray(body.message) ? body.message[0] : body.message
    if (msg) return msg
  } catch {
    // Not JSON; fall back to the status.
  }
  return `Upload failed (${res.status}). Please try again.`
}

/** Open a download link from the API in a new tab. */
export function openFileLink(url: string): void {
  window.open(apiUrl(url), '_blank', 'noopener,noreferrer')
}
