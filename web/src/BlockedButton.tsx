import { useState } from 'react'

// Stands where a button the user may not use would be, and says why when pressed.
// aria-disabled, not disabled: a disabled button ignores clicks and cannot be focused.
type Props = { label: string; reason: string; name?: string; className?: string }

// name: for telling apart several buttons with the same label.
export default function BlockedButton({ label, reason, name, className }: Props) {
  const [pressed, setPressed] = useState(false)

  return (
    <div className={className ? `blocked ${className}` : 'blocked'}>
      <button type="button" aria-label={name} aria-disabled="true" onClick={() => setPressed(true)}>
        {label}
      </button>
      {/* Always present, so screen readers announce the text when it arrives. */}
      <p role="status">{pressed && reason}</p>
    </div>
  )
}
