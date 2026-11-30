/**
 * Links to an uploaded document's file. Files are encrypted at rest and the
 * API issues a short-lived link each time one is opened, so components ask
 * for a fresh link on click instead of keeping `file_url` (a storage
 * reference, not a link) around.
 */

import { apiUrl } from '@/lib/api-url'
import { getApolloClient } from '@/lib/apollo'
import { DocumentFileUrlQueryDoc } from '@/lib/graphql/documents'

/** A fresh link; `inline` asks for one a tab or iframe can show. */
export async function documentFileLink(id: string, inline = false): Promise<string> {
  const res = await getApolloClient().query({
    query: DocumentFileUrlQueryDoc,
    variables: { id, inline },
    fetchPolicy: 'network-only',
  })
  const url = res.data?.documentFileUrl.url
  if (!url) throw new Error('Could not open the file. Please try again.')
  return apiUrl(url)
}

/**
 * Open a document's file in a new tab. The tab is opened synchronously and
 * pointed at the link once it arrives, so pop-up blockers allow it.
 */
export async function openDocumentFile(id: string, inline = true): Promise<void> {
  const tab = window.open('', '_blank')
  try {
    const url = await documentFileLink(id, inline)
    if (tab) {
      tab.opener = null
      tab.location.href = url
    } else {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  } catch (err) {
    tab?.close()
    throw err
  }
}
