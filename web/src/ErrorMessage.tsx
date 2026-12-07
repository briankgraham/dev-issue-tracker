import { ApiError } from './api'

export default function ErrorMessage({ error }: { error: Error | null }) {
  if (!error) return null

  const details = error instanceof ApiError ? Object.entries(error.details) : []

  return (
    <div role="alert" className="error">
      <p>{error.message}</p>
      {details.length > 0 && (
        <ul>
          {details.map(([field, messages]) => (
            <li key={field}>
              {field} {messages.join(', ')}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
