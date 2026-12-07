import { ApiError } from '../services/api'

// What the server said about one field, shown only while the field still holds what was refused.
export function refused(error: Error | null, field: string, unchanged: boolean) {
  return unchanged && error instanceof ApiError ? error.details[field]?.join(', ') : undefined
}
