import { ApiError } from './api'

// `assignee_id` and `lock_version` are names from the API, not words for people.
const words = (field: string) => {
  const text = field.replace(/_id$/, '').replaceAll('_', ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Pass `onRetry` for a failed load.
export default function ErrorMessage({ error, onRetry }: { error: Error | null; onRetry?: () => void }) {
  if (!error) return null

  const details = error instanceof ApiError ? Object.entries(error.details) : []
  // A 4xx would only be refused again.
  const retryable = !(error instanceof ApiError && error.status < 500)

  return (
    <div role="alert" className="error">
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
      {onRetry && retryable && (
        <button
          type="button"
          className="secondary"
          onClick={(event) => {
            // This button goes when the retry works. Focus moves to the part of the page
            // around it, which stays.
            event.currentTarget.closest<HTMLElement>('[tabindex="-1"]')?.focus()
            onRetry()
          }}
        >
          Try again
        </button>
      )}
    </div>
  )
}
