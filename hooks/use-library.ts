import { useMutation, useQuery, useLazyQuery } from '@apollo/client/react'
import { useState } from 'react'
import {
  CreateLibraryItemMutationDoc,
  DeleteLibraryItemMutationDoc,
  LibraryDownloadUrlQueryDoc,
  LibraryItemsQueryDoc,
  ToggleLibraryItemFavoriteMutationDoc,
  UpdateLibraryItemMutationDoc,
} from '@/lib/graphql/library'
import { apiUrl } from '@/lib/api-url'
import { uploadFile } from '@/lib/file-upload'

export interface LibraryItem {
  id: string
  user_id: string
  category: 'book' | 'article' | 'document'
  title: string
  author: string | null
  description: string | null
  tags: string[] | null
  file_url: string | null
  file_name: string | null
  file_type: string | null
  file_size: number | null
  thumbnail_url: string | null
  is_favorite: boolean
  created_at: string
  updated_at: string
}

type LibraryItemInput = Partial<
  Omit<LibraryItem, 'id' | 'user_id' | 'created_at' | 'updated_at'> & { add_to_archive: boolean }
>

const DEV_BYPASS = process.env.NEXT_PUBLIC_DEV_BYPASS_AUTH === 'true'

export function useLibrary(category?: string) {
  const { data, loading, error, refetch } = useQuery(LibraryItemsQueryDoc, {
    variables: { category: category ?? null },
    skip: DEV_BYPASS,
    errorPolicy: DEV_BYPASS ? 'all' : 'none',
  })
  if (DEV_BYPASS) {
    return { data: [] as LibraryItem[], isLoading: false, error: undefined, refetch }
  }
  return {
    data: data?.libraryItems as LibraryItem[] | undefined,
    isLoading: loading,
    error,
    refetch,
  }
}

export function useCreateLibraryItem() {
  const [mutate, state] = useMutation(CreateLibraryItemMutationDoc, {
    refetchQueries: [LibraryItemsQueryDoc],
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (data: LibraryItemInput) => {
      const res = await mutate({
        variables: { input: data as Parameters<typeof mutate>[0]['variables']['input'] },
      })
      return res.data?.createLibraryItem
    },
    mutate: (data: LibraryItemInput) => {
      void mutate({
        variables: { input: data as Parameters<typeof mutate>[0]['variables']['input'] },
      })
    },
  }
}

export function useUpdateLibraryItem() {
  const [mutate, state] = useMutation(UpdateLibraryItemMutationDoc, {
    refetchQueries: [LibraryItemsQueryDoc],
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async ({ id, data }: { id: string; data: LibraryItemInput }) => {
      const res = await mutate({
        variables: { id, input: data as Parameters<typeof mutate>[0]['variables']['input'] },
      })
      return res.data?.updateLibraryItem
    },
    mutate: ({ id, data }: { id: string; data: LibraryItemInput }) => {
      void mutate({
        variables: { id, input: data as Parameters<typeof mutate>[0]['variables']['input'] },
      })
    },
  }
}

export function useToggleFavorite() {
  const [mutate, state] = useMutation(ToggleLibraryItemFavoriteMutationDoc, {
    refetchQueries: [LibraryItemsQueryDoc],
  })
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (id: string) => {
      const res = await mutate({ variables: { id } })
      return res.data?.toggleLibraryItemFavorite
    },
    mutate: (id: string) => {
      void mutate({ variables: { id } })
    },
  }
}

export function useDeleteLibraryItem() {
  const [mutate, state] = useMutation(DeleteLibraryItemMutationDoc, {
    refetchQueries: [LibraryItemsQueryDoc],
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

export function useDownloadLibraryItem() {
  const [exec, state] = useLazyQuery(LibraryDownloadUrlQueryDoc)
  return {
    isPending: state.loading,
    error: state.error,
    mutateAsync: async (id: string, opts: { inline?: boolean } = {}) => {
      const res = await exec({ variables: { id, inline: opts.inline ?? false } })
      const url = res.data?.libraryDownloadUrl.url
      if (!url) throw new Error('No download URL returned')
      return apiUrl(url)
    },
  }
}

// Library file upload. The API encrypts the file and stores it in the
// private library bucket; `file_url` is a storage reference for
// createLibraryItem, not a link. Downloads use useDownloadLibraryItem.
export function useUploadLibraryFile() {
  const [isPending, setIsPending] = useState(false)

  return {
    isPending,
    mutateAsync: async ({ file, category }: { file: File; category: string }) => {
      if (DEV_BYPASS) {
        throw new Error(
          'File uploads are disabled in dev bypass mode. Connect a Supabase project to enable them.',
        )
      }
      setIsPending(true)
      try {
        const stored = await uploadFile<{
          file_url: string
          file_type: string | null
          file_size: number
        }>('library', file, { category })
        return {
          file_url: stored.file_url,
          file_name: file.name,
          file_type: stored.file_type ?? (file.type || null),
          file_size: stored.file_size,
        }
      } finally {
        setIsPending(false)
      }
    },
  }
}
