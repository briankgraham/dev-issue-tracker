import { useId, type ComponentProps, type ReactNode } from 'react'
import { ApiError } from '../services/api'
import ErrorMessage from './ErrorMessage'

type Described = { 'aria-invalid'?: true; 'aria-describedby'?: string }
type FieldProps = {
  label: string
  name?: string
  error?: string
  // For a field checked on leaving it: holds the error's space open, so one appearing
  // does not move the button someone is about to click.
  reserve?: boolean
  children: (described: Described) => ReactNode
}

// A labelled control with its error under it. The error is outside the <label>,
// or it would become part of the control's name.
export function Field({ label, name = label, error, reserve, children }: FieldProps) {
  const id = useId()
  const message = error && (
    <p id={id} role="alert" className="field-error">
      {name} {error}
    </p>
  )
  return (
    <div className="field">
      <label>
        {label}
        {children(error ? { 'aria-invalid': true, 'aria-describedby': id } : {})}
      </label>
      {reserve ? <div className="error-slot">{message}</div> : message}
    </div>
  )
}

// The error for a whole form. Silent when every part of it is shown beside a field.
export function FormError({ error, fields }: { error: Error | null; fields: string[] }) {
  const named = error instanceof ApiError ? Object.keys(error.details) : []
  if (named.length > 0 && named.every((field) => fields.includes(field))) return null
  return <ErrorMessage error={error} />
}

// aria-disabled, not disabled, while saving: disabling the focused button drops keyboard focus.
// It can still be pressed, so the form must ignore a second submit.
export function SaveButton({ pending, className, ...props }: { pending: boolean } & ComponentProps<'button'>) {
  const classes = [className, pending && 'saving'].filter(Boolean).join(' ')
  return <button {...props} aria-disabled={pending || undefined} className={classes || undefined} />
}

// Always in the page, so screen readers announce what appears in it.
export function Notice({ children }: { children?: ReactNode }) {
  return (
    <p role="status" className="notice">
      {children}
    </p>
  )
}
