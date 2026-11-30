import { useState } from 'react'
import { useApolloClient, useMutation, useQuery, useLazyQuery } from '@apollo/client/react'
import {
  AttachmentsQueryDoc,
  AttachmentDownloadUrlQueryDoc,
  DeleteAttachmentMutationDoc,
} from '@/lib/graphql/attachments'
import { apiUrl } from '@/lib/api-url'
import { uploadFile } from '@/lib/file-upload'
import type { AttachmentsQuery } from '@/types/generated/graphql'

const DEV_BYPASS = process.env.NEXT_PUBLIC_DEV_BYPASS_AUTH === 'true'

export type EntityType = 'client' | 'case'
export type Attachment = AttachmentsQuery['attachments'][number]

export function useAttachments(entityType: EntityType, entityId?: string) {
  const { data, loading, error, refetch } = useQuery(AttachmentsQueryDoc, {
    variables: { entity_type: entityType, entity_id: entityId ?? '' },
    skip: !entityId || DEV_BYPASS,
    errorPolicy: 'all',
  })
  return {
    data: data?.attachments as Attachment[] | undefined,
    isLoading: loading,
    error,
    refetch,
  }
}

/**
 * Upload a file for a client or case. The API encrypts it with the firm's
 * key, stores it in the private bucket and records the attachment, then
 * returns it so the caller can show it straight away.
 */
export function useUploadAttachment() {
  const client = useApolloClient()
  const [isPending, setIsPending] = useState(false)

  return {
    isPending,
    mutateAsync: async ({
      file,
      entityType,
      entityId,
    }: {
      file: File
      entityType: EntityType
      entityId: string
    }) => {
      if (DEV_BYPASS) {
        throw new Error(
          'File uploads are disabled in dev bypass mode. Connect a Supabase project to enable them.',
        )
      }
      setIsPending(true)
      try {
        const created = await uploadFile<Attachment>('attachments', file, {
          entity_type: entityType,
          entity_id: entityId,
        })
        await client.refetchQueries({ include: [AttachmentsQueryDoc] })
        return created
      } finally {
        setIsPending(false)
      }
    },
  }
}

export function useDeleteAttachment() {
  const [mutate, state] = useMutation(DeleteAttachmentMutationDoc, {
    refetchQueries: [AttachmentsQueryDoc],
  })
  return {
    isPending: state.loading,
    mutateAsync: async (id: string) => {
      await mutate({ variables: { id } })
    },
  }
}

/**
 * Fetches a short-lived link on demand. The API decrypts the file when the
 * link is opened; `inline` asks for one a preview can show.
 */
export function useAttachmentDownload() {
  const [fetchUrl] = useLazyQuery(AttachmentDownloadUrlQueryDoc, {
    fetchPolicy: 'network-only',
  })
  return {
    getUrl: async (
      id: string,
      opts: { inline?: boolean } = {},
    ): Promise<string | undefined> => {
      const res = await fetchUrl({ variables: { id, inline: opts.inline ?? false } })
      const url = res.data?.attachmentDownloadUrl.url
      return url ? apiUrl(url) : undefined
    },
  }
}
