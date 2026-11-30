import { useState } from 'react'
import { useLazyQuery, useMutation, useQuery } from '@apollo/client/react'
import {
  AddDocumentCommentMutationDoc,
  CreateDocumentFolderMutationDoc,
  CreateDocumentMutationDoc,
  DeleteDocumentCommentMutationDoc,
  DeleteDocumentFolderMutationDoc,
  DeleteDocumentMutationDoc,
  DeleteDocumentPermanentMutationDoc,
  DocumentCommentsQueryDoc,
  DocumentFileUrlQueryDoc,
  DocumentFoldersQueryDoc,
  DocumentQueryDoc,
  DocumentsQueryDoc,
  LinkDocumentsToCaseMutationDoc,
  RestoreDocumentMutationDoc,
  UpdateDocumentFolderMutationDoc,
  UpdateDocumentMutationDoc,
} from '@/lib/graphql/documents'
import { apiUrl } from '@/lib/api-url'
import { uploadFile as sendFile } from '@/lib/file-upload'
import type {
  DocumentCommentFormData,
  DocumentFolderFormData,
  DocumentFormData,
} from '@/schemas'
import type { Document, DocumentComment, DocumentFolder } from '@/types'

const DEV_BYPASS = process.env.NEXT_PUBLIC_DEV_BYPASS_AUTH === 'true'

// Every document write refreshes the list + the dashboard counters. Folder
// counts also depend on the live document set, so refresh folders too.
const DOC_REFETCH = [
  DocumentsQueryDoc,
  DocumentFoldersQueryDoc,
  'DashboardStats',
]

export interface DocumentsFilter {
  /** Show the recycle bin (only binned documents) instead of live ones. */
  includeDeleted?: boolean
  /** Only documents linked to this case. */
  caseId?: string
  /** Only documents filed under this client. */
  clientId?: string
  /** Defer the request (e.g. until a picker opens). */
  skip?: boolean
}

/**
 * Firm documents. Pass `caseId` or `clientId` so a case or contact page
 * loads only its own files rather than the whole library.
 */
export function useDocuments(filter: DocumentsFilter = {}) {
  const { data, loading, error, refetch } = useQuery(DocumentsQueryDoc, {
    variables: {
      includeDeleted: filter.includeDeleted ?? false,
      caseId: filter.caseId ?? null,
      clientId: filter.clientId ?? null,
    },
    skip: filter.skip,
  })
  if (DEV_BYPASS) {
    return { data: [] as Document[], isLoading: false, error: undefined, refetch }
  }
  return {
    data: data?.documents as Document[] | undefined,
    isLoading: loading,
    error,
    refetch,
  }
}

export function useDocument(id: string | undefined) {
  const { data, loading, error } = useQuery(DocumentQueryDoc, {
    variables: { id: id ?? '' },
    skip: !id,
  })
  return {
    data: data?.document as Document | undefined,
    isLoading: loading,
    error,
  }
}

export function useCreateDocument() {
  const [mutate, state] = useMutation(CreateDocumentMutationDoc, {
    refetchQueries: DOC_REFETCH,
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (data: DocumentFormData) => {
      const res = await mutate({ variables: { input: data } })
      return res.data?.createDocument
    },
    mutate: (data: DocumentFormData) => {
      void mutate({ variables: { input: data } })
    },
  }
}

export function useUpdateDocument() {
  const [mutate, state] = useMutation(UpdateDocumentMutationDoc, {
    refetchQueries: DOC_REFETCH,
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async ({
      id,
      data,
    }: {
      id: string
      data: Partial<DocumentFormData>
    }) => {
      const res = await mutate({ variables: { id, input: data } })
      return res.data?.updateDocument
    },
    mutate: ({ id, data }: { id: string; data: Partial<DocumentFormData> }) => {
      void mutate({ variables: { id, input: data } })
    },
  }
}

/**
 * Studio autosave. Same mutation as useUpdateDocument but without the
 * list/dashboard refetch: autosave fires every few seconds while typing,
 * and Apollo already updates the cached Document from the response.
 */
export function useAutosaveDocument() {
  const [mutate, state] = useMutation(UpdateDocumentMutationDoc)
  return {
    isPending: state.loading,
    mutateAsync: async ({ id, data }: { id: string; data: Partial<DocumentFormData> }) => {
      const res = await mutate({ variables: { id, input: data } })
      return res.data?.updateDocument
    },
  }
}

/**
 * Link existing documents to a case in one request. The backend files each
 * one under the case's client and moves any out of another case's folder.
 */
export function useLinkDocumentsToCase() {
  const [mutate, state] = useMutation(LinkDocumentsToCaseMutationDoc, {
    refetchQueries: DOC_REFETCH,
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async ({ caseId, documentIds }: { caseId: string; documentIds: string[] }) => {
      const res = await mutate({ variables: { caseId, documentIds } })
      return res.data?.linkDocumentsToCase
    },
  }
}

/** Soft delete — moves the document to the recycle bin. */
export function useDeleteDocument() {
  const [mutate, state] = useMutation(DeleteDocumentMutationDoc, {
    refetchQueries: DOC_REFETCH,
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (id: string) => {
      await mutate({ variables: { id } })
    },
    mutate: (id: string) => {
      void mutate({ variables: { id } })
    },
  }
}

/** Restore a binned document back to the live list. */
export function useRestoreDocument() {
  const [mutate, state] = useMutation(RestoreDocumentMutationDoc, {
    refetchQueries: DOC_REFETCH,
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (id: string) => {
      const res = await mutate({ variables: { id } })
      return res.data?.restoreDocument
    },
  }
}

/** Permanent, irreversible delete from the recycle bin. */
export function useDeleteDocumentPermanent() {
  const [mutate, state] = useMutation(DeleteDocumentPermanentMutationDoc, {
    refetchQueries: DOC_REFETCH,
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (id: string) => {
      await mutate({ variables: { id } })
    },
  }
}

// ── Document files ─────────────────────────────────────────────────────────

/** What a document upload returns, ready to pass to createDocument. */
export interface UploadedAsset {
  file_url: string
  file_public_id?: string
  file_thumbnail_url?: string
  file_mime_type: string
  file_size: number
}

/**
 * Returns an `uploadFile(file)` that sends the file to the API, which
 * encrypts it with the firm's key and stores it in a private bucket. The
 * result is a storage reference (not a link) for createDocument. No
 * thumbnail is made: the server never renders client files.
 */
export function useUploadDocumentFile() {
  const [isPending, setIsPending] = useState(false)
  const uploadFile = async (file: File): Promise<UploadedAsset> => {
    if (DEV_BYPASS) {
      throw new Error('File uploads are disabled in dev bypass mode.')
    }
    setIsPending(true)
    try {
      const res = await sendFile<{
        file_url: string
        file_mime_type: string | null
        file_size: number
      }>('documents', file)
      return {
        file_url: res.file_url,
        file_mime_type: res.file_mime_type ?? file.type ?? '',
        file_size: res.file_size,
      }
    } finally {
      setIsPending(false)
    }
  }
  return { uploadFile, isPending }
}

/**
 * Short-lived links to a document's file, fetched when needed. `inline`
 * asks for a link a browser tab or iframe can show (PDFs and images).
 */
export function useDocumentFileUrl() {
  const [exec, state] = useLazyQuery(DocumentFileUrlQueryDoc, { fetchPolicy: 'network-only' })
  const getUrl = async (id: string, opts: { inline?: boolean } = {}): Promise<string> => {
    const res = await exec({ variables: { id, inline: opts.inline ?? false } })
    const url = res.data?.documentFileUrl.url
    if (!url) throw new Error('Could not open the file. Please try again.')
    return apiUrl(url)
  }
  return {
    getUrl,
    isPending: state.loading,
    /** Open the file in a new tab (inline when the type allows). */
    open: async (id: string) => {
      window.open(await getUrl(id, { inline: true }), '_blank', 'noopener,noreferrer')
    },
    /** Download the file. */
    download: async (id: string) => {
      window.open(await getUrl(id), '_blank', 'noopener,noreferrer')
    },
  }
}

// ── Folders ────────────────────────────────────────────────────────────────

/** Folders for one contact (`clientId`) or one case (`caseId`). */
export function useDocumentFolders(filter: { clientId?: string; caseId?: string } = {}) {
  const { data, loading, error, refetch } = useQuery(DocumentFoldersQueryDoc, {
    variables: { clientId: filter.clientId ?? null, caseId: filter.caseId ?? null },
  })
  if (DEV_BYPASS) {
    return {
      data: [] as DocumentFolder[],
      isLoading: false,
      error: undefined,
      refetch,
    }
  }
  return {
    data: data?.documentFolders as DocumentFolder[] | undefined,
    isLoading: loading,
    error,
    refetch,
  }
}

export function useCreateDocumentFolder() {
  const [mutate, state] = useMutation(CreateDocumentFolderMutationDoc, {
    refetchQueries: [DocumentFoldersQueryDoc],
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (data: DocumentFolderFormData) => {
      const res = await mutate({ variables: { input: data } })
      return res.data?.createDocumentFolder
    },
  }
}

export function useUpdateDocumentFolder() {
  const [mutate, state] = useMutation(UpdateDocumentFolderMutationDoc, {
    refetchQueries: [DocumentFoldersQueryDoc],
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async ({ id, name }: { id: string; name: string }) => {
      const res = await mutate({ variables: { id, input: { name } } })
      return res.data?.updateDocumentFolder
    },
  }
}

export function useDeleteDocumentFolder() {
  const [mutate, state] = useMutation(DeleteDocumentFolderMutationDoc, {
    // Deleting a folder re-parents its files to root, so refresh documents too.
    refetchQueries: [DocumentFoldersQueryDoc, DocumentsQueryDoc],
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (id: string) => {
      await mutate({ variables: { id } })
    },
  }
}

// ── Comments ─────────────────────────────────────────────────────────────────

export function useDocumentComments(documentId: string | undefined) {
  const { data, loading, error, refetch } = useQuery(DocumentCommentsQueryDoc, {
    variables: { documentId: documentId ?? '' },
    skip: !documentId,
  })
  return {
    data: data?.documentComments as DocumentComment[] | undefined,
    isLoading: loading,
    error,
    refetch,
  }
}

export function useAddDocumentComment() {
  const [mutate, state] = useMutation(AddDocumentCommentMutationDoc, {
    // Refresh the thread + the list (comment_count column).
    refetchQueries: [DocumentCommentsQueryDoc, DocumentsQueryDoc],
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (data: DocumentCommentFormData) => {
      const res = await mutate({ variables: { input: data } })
      return res.data?.addDocumentComment
    },
  }
}

export function useDeleteDocumentComment() {
  const [mutate, state] = useMutation(DeleteDocumentCommentMutationDoc, {
    refetchQueries: [DocumentCommentsQueryDoc, DocumentsQueryDoc],
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (id: string) => {
      await mutate({ variables: { id } })
    },
  }
}
