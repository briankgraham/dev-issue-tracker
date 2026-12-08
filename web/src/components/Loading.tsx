import { Loader } from '@mantine/core'
import classes from './Loading.module.css'

// Waiting on the API.
export default function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p className={classes.loading}>
      <Loader size={14} color="currentColor" className={classes.spinner} aria-hidden="true" />
      {label}
    </p>
  )
}
