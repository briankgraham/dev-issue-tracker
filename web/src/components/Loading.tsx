// Waiting on the API. The CSS holds it back briefly, so a fast answer does not make it flash.
export default function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p className="loading">
      <span className="spinner" aria-hidden="true" />
      {label}
    </p>
  )
}
