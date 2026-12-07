import { useEffect, useRef } from 'react'

// For a button that opens a form in its place: focus goes back to it when the form closes.
export function useReturnFocus(open: boolean) {
  const ref = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    // Only if focus went down with the form; someone typing elsewhere keeps their place.
    if (!open && wasOpen.current && document.activeElement === document.body) ref.current?.focus()
    wasOpen.current = open
  }, [open])

  return ref
}
