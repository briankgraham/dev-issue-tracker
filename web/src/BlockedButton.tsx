import { useState } from 'react'

// Stands where a button the user may not use would be, and says why when pressed.
// aria-disabled, not disabled: a disabled button ignores clicks and cannot be focused.
export default function BlockedButton({ label, reason }: { label: string; reason: string }) {
  const [pressed, setPressed] = useState(false)

  return (
    <div className="blocked">
      <button type="button" aria-disabled="true" onClick={() => setPressed(true)}>
        {label}
      </button>
      {/* Always present, so screen readers announce the text when it arrives. */}
      <p role="status">{pressed && reason}</p>
    </div>
  )
}
