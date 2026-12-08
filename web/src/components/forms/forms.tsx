import type { ReactNode } from 'react'
import { ApiError } from '@/services/api'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import classes from './forms.module.css'

export { SaveButton } from '@/components/SaveButton/SaveButton'

// The error for a whole form. Silent when every part of it is shown beside a field.
export function FormError({ error, fields }: { error: Error | null; fields: string[] }) {
  const named = error instanceof ApiError ? Object.keys(error.details) : []
  if (named.length > 0 && named.every((field) => fields.includes(field))) return null
  return <ErrorMessage error={error} />
}

// Always in the page, so screen readers announce what appears in it.
export function Notice({ children }: { children?: ReactNode }) {
  return (
    <p role="status" className={classes.notice}>
      {children}
    </p>
  )
}
