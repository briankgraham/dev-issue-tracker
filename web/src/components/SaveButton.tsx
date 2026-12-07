import type { ComponentProps } from 'react'

// aria-disabled, not disabled, while saving: disabling the focused button drops keyboard focus.
// It can still be pressed, so the form must ignore a second submit.
export function SaveButton({ pending, className, ...props }: { pending: boolean } & ComponentProps<'button'>) {
  const classes = [className, pending && 'saving'].filter(Boolean).join(' ')
  return <button {...props} aria-disabled={pending || undefined} className={classes || undefined} />
}
