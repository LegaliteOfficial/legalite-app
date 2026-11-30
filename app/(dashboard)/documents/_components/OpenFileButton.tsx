'use client'

import { useState } from 'react'
import { ArrowSquareOut, CircleNotch } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { openDocumentFile } from '@/lib/documents/file-link'

/**
 * Opens an uploaded document's file in a new tab. The file is encrypted at
 * rest, so each click asks the API for a fresh short-lived link.
 */
export function OpenFileButton({ id }: { id: string }) {
  const [busy, setBusy] = useState(false)
  const open = async () => {
    setBusy(true)
    try {
      await openDocumentFile(id)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open the file.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button
      variant="link"
      size="sm"
      className="mt-4 gap-1.5 px-0 text-[13px]"
      style={{ color: 'var(--gold-dark)' }}
      onClick={open}
      disabled={busy}
    >
      {busy ? <CircleNotch size={13} className="animate-spin" /> : null}
      Open file <ArrowSquareOut size={13} />
    </Button>
  )
}
