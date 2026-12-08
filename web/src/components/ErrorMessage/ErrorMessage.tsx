import { Alert } from '@mantine/core'
import { useState } from 'react'
import { ApiError } from '@/services/api'
import { SaveButton } from '@/components/SaveButton/SaveButton'
import classes from './ErrorMessage.module.css'

// `assignee_id` and `lock_version` are names from the API, not words for people.
const words = (field: string) => {
  const text = field.replace(/_id$/, '').replaceAll('_', ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Pass `onRetry` for a failed load.
export default function ErrorMessage({ error, onRetry }: { error: Error | null; onRetry?: () => unknown }) {
  const [retrying, setRetrying] = useState(false)
  if (!error) return null

  const details = error instanceof ApiError ? Object.entries(error.details) : []
  // A 4xx would only be refused again.
  const retryable = !(error instanceof ApiError && error.status < 500)

  // Only for a server fault, which someone may need to report. The ID finds its log lines.
  const requestId = error instanceof ApiError && error.status >= 500 ? error.requestId : undefined

  return (
    <Alert role="alert" classNames={classes}>
      <p>{error.message}</p>
      {details.length > 0 && (
        <ul>
          {details.map(([field, messages]) => (
            <li key={field}>
              {words(field)} {messages.join(', ')}
            </li>
          ))}
        </ul>
      )}
      {requestId && (
        <p className={classes.requestId}>
          Request ID: <code>{requestId}</code>
        </p>
      )}
      {onRetry && retryable && (
        <SaveButton
          type="button"
          variant="default"
          mt={8}
          pending={retrying}
          onClick={async (event) => {
            if (retrying) return
            // This button goes when the retry works. Focus moves to the part of the page
            // around it, which stays.
            event.currentTarget.closest<HTMLElement>('[tabindex="-1"]')?.focus()
            setRetrying(true)
            await onRetry()
            setRetrying(false)
          }}
        >
          Try again
        </SaveButton>
      )}
    </Alert>
  )
}
