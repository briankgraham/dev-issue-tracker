import { ApiError, TimeoutError } from './api'

// Which failed loads are tried again. A 4xx will not change on retry; server and network
// errors might. Not a timeout: that would triple an already long wait.
export const retry = (count: number, error: Error) =>
  !(error instanceof TimeoutError) && !(error instanceof ApiError && error.status < 500) && count < 2
