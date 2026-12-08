import { Button, Loader, type ButtonProps } from '@mantine/core'
import type { ComponentProps } from 'react'
import classes from '@/theme/Button.module.css'

type Props = ButtonProps &
  Omit<ComponentProps<'button'>, keyof ButtonProps> & {
    pending: boolean
    // Held while something else saves: faded, with no spinner of its own.
    waiting?: boolean
  }

// aria-disabled, not disabled (so not Mantine's `loading`): disabling the focused button drops
// keyboard focus. It can still be pressed, so the form must ignore a second submit.
// type is "submit" as on a plain button; Mantine's default is "button".
export function SaveButton({ pending, waiting, type = 'submit', children, ...props }: Props) {
  return (
    <Button
      {...props}
      type={type}
      aria-disabled={pending || undefined}
      data-saving={(pending && !waiting) || undefined}
      data-waiting={(pending && waiting) || undefined}
    >
      <span className={classes.text}>{children}</span>
      {pending && !waiting && <Loader size={14} color="currentColor" className={classes.spinner} />}
    </Button>
  )
}
