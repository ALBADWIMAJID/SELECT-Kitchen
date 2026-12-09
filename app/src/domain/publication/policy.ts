import { parseDataset, ValidationError, issue } from '../validation/validate.ts'
import { trustedPilotDigest } from '../../data/generated/release-pin.ts'

// The pin ships with application code, never with an import request.
export async function publishedSnapshot(raw: string) {
  const data = parseDataset(raw)
  const bytes = new TextEncoder().encode(raw)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
  if (hex !== trustedPilotDigest)
    throw new ValidationError([
      issue('UNTRUSTED_CONTENT', '', 'Snapshot differs from the reviewed metadata release'),
    ])
  return data
}
