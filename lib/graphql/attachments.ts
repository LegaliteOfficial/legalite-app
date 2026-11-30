/**
 * Generic attachments — files uploaded against any entity (case, client,
 * task, document). Entity type/id are passed as variables; the backend
 * fans out to the right storage bucket.
 */

import { graphql } from '@/types/generated'

export const AttachmentsQueryDoc = graphql(/* GraphQL */ `
  query Attachments($entity_type: String!, $entity_id: ID!) {
    attachments(entity_type: $entity_type, entity_id: $entity_id) {
      ...AttachmentFields
    }
  }
`)

export const AttachmentDownloadUrlQueryDoc = graphql(/* GraphQL */ `
  query AttachmentDownloadUrl($id: ID!, $inline: Boolean) {
    attachmentDownloadUrl(id: $id, inline: $inline) {
      url
    }
  }
`)

// Uploads go to POST /api/files/attachments (lib/file-upload.ts), which
// encrypts the file and records the attachment in one step.

export const DeleteAttachmentMutationDoc = graphql(/* GraphQL */ `
  mutation DeleteAttachment($id: ID!) {
    deleteAttachment(id: $id)
  }
`)
