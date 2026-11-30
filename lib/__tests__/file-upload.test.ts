import { describe, it, expect, vi } from 'vitest'
import { apiOrigin, apiUrl } from '../api-url'
import { MAX_UPLOAD_BYTES, UploadError, uploadFile } from '../file-upload'

const GQL = 'https://api.example.test/graphql'

describe('apiUrl', () => {
  it('resolves download paths against the API origin, not the app', () => {
    expect(apiOrigin(GQL)).toBe('https://api.example.test')
    expect(apiUrl('/api/files/download/abc.def', GQL)).toBe(
      'https://api.example.test/api/files/download/abc.def',
    )
  })

  it('keeps absolute links as they are', () => {
    expect(apiUrl('https://files.example.test/api/files/download/x', GQL)).toBe(
      'https://files.example.test/api/files/download/x',
    )
  })
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

describe('uploadFile', () => {
  const file = new File(['%PDF-1.7'], 'Résumé.pdf', { type: 'application/pdf' })

  it('posts the file with the bearer token and the UTF-8 name', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(201, { id: 'att-1' }))
    const res = await uploadFile<{ id: string }>(
      'attachments',
      file,
      { entity_type: 'client', entity_id: 'c-1' },
      { fetchImpl, token: async () => 'tok', refresh: async () => undefined },
    )
    expect(res).toEqual({ id: 'att-1' })
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/api\/files\/attachments$/)
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ Authorization: 'Bearer tok' })
    const form = init.body as FormData
    expect(form.get('file_name')).toBe('Résumé.pdf')
    expect(form.get('entity_type')).toBe('client')
    expect((form.get('file') as File).name).toBe('Résumé.pdf')
  })

  it('renews the token once when the session expired', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(401, { message: 'Unauthorized' }))
      .mockResolvedValueOnce(json(201, { ok: true }))
    const tokens = ['old', 'new']
    const refresh = vi.fn().mockResolvedValue(undefined)
    await uploadFile('documents', file, {}, {
      fetchImpl,
      token: async () => tokens.shift() ?? null,
      refresh,
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    const second = fetchImpl.mock.calls[1][1] as RequestInit
    expect(second.headers).toEqual({ Authorization: 'Bearer new' })
  })

  it('shows the API message when the upload is refused', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(json(403, { message: 'This action requires permission: create-documents.' }))
    await expect(
      uploadFile('documents', file, {}, { fetchImpl, token: async () => 't' }),
    ).rejects.toThrow('create-documents')
  })

  it('refuses a file over the size limit before sending it', async () => {
    const big = { name: 'big.pdf', size: MAX_UPLOAD_BYTES + 1 } as File
    const fetchImpl = vi.fn()
    await expect(uploadFile('library', big, {}, { fetchImpl })).rejects.toBeInstanceOf(
      UploadError,
    )
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('reports a network failure plainly', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(
      uploadFile('library', file, {}, { fetchImpl, token: async () => 't' }),
    ).rejects.toThrow(/could not reach Legalite/)
  })
})
