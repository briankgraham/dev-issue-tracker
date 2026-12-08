import { Button, Text } from '@mantine/core'
import { useState, type ReactNode } from 'react'

// Stands where a button the user may not use would be, and says why when pressed.
// aria-disabled, not disabled: a disabled button ignores clicks and cannot be focused.
type Props = { label: ReactNode; reason: string; name?: string; size?: string }

// name: for telling apart several buttons with the same label.
export default function BlockedButton({ label, reason, name, size }: Props) {
  const [pressed, setPressed] = useState(false)

  return (
    <div>
      <Button size={size} aria-label={name} aria-disabled="true" onClick={() => setPressed(true)}>
        {label}
      </Button>
      {/* Always present, so screen readers announce the text when it arrives. */}
      <Text component="p" role="status" c="#f7dc8f" mt={pressed ? 8 : 0}>
        {pressed && reason}
      </Text>
    </div>
  )
}
