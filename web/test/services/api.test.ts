import { afterEach, expect, test, vi } from 'vitest'
import { api, TimeoutError } from '../../src/services/api'
import { retry } from '../../src/services/retry'

afterEach(() => vi.restoreAllMocks())

// Stands in for the 15 seconds: calling `expire` is the time running out.
function clock() {
  const controller = new AbortController()
  vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
  return () => controller.abort(new DOMException('timed out', 'TimeoutError'))
}

// Rejects when the signal aborts, as fetch and reading a body do.
const never = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))

test.each([
  { method: 'GET', warns: false },
  { method: 'POST', warns: true },
])('an unanswered $method fails, warning it may have saved: $warns', async ({ method, warns }) => {
  const expire = clock()
  vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => never(init.signal!)))

  const call = api('/projects', undefined, method)
  expire()

  const error = await call.then(
    () => new Error('answered'),
    (caught: Error) => caught,
  )
  expect(error).toBeInstanceOf(TimeoutError)
  expect(error.message.includes('may still have been saved')).toBe(warns)
})

test('the limit also covers an answer that stops halfway', async () => {
  const expire = clock()
  const json = vi.fn()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      json.mockImplementation(() => never(init.signal!))
      return { ok: true, status: 200, json }
    }),
  )

  const call = api('/projects')
  await vi.waitFor(() => expect(json).toHaveBeenCalled())
  expire()

  await expect(call).rejects.toBeInstanceOf(TimeoutError)
})

test('a timeout is not retried by itself, other network failures are', () => {
  expect(retry(0, new TimeoutError('GET'))).toBe(false)
  expect(retry(0, new TypeError('Failed to fetch'))).toBe(true)
})
