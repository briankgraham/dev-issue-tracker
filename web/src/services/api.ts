export const PRIORITIES = ['low', 'medium', 'high'] as const
export const STATUSES = ['open', 'in_progress', 'done', 'canceled'] as const

export const STATUS_LABELS = { open: 'Open', in_progress: 'In progress', done: 'Resolved', canceled: 'Canceled' }
export const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High' }

export type Permission = 'comment' | 'delete_comments' | 'write_issues' | 'manage_projects' | 'manage_users' | 'view_history' | 'delete_issues'
export type User = {
  id: number
  name: string
  email: string
  role: string
  permissions: Permission[]
  // In the user list only: the roles the API will accept for this person.
  assignable_roles: string[]
}
export type Project = { id: number; key: string; name: string }
// As the project list sends it.
export type ProjectSummary = Project & { counts: StatusCounts }
export type Issue = {
  id: number
  number: number
  title: string
  description: string
  status: (typeof STATUSES)[number]
  priority: (typeof PRIORITIES)[number]
  assignee: { id: number; name: string } | null
  lock_version: number
  // Set while the issue is deleted. Only admins are ever sent one.
  deleted_at: string | null
}

export type StatusCounts = Record<Issue['status'], number>
export type IssueList = { issues: Issue[]; page: number; per_page: number; total: number; counts: StatusCounts }

// An issue as search returns it, from any project.
export type SearchResult = Pick<Issue, 'id' | 'number' | 'title' | 'status' | 'priority'> & { project: Project }
export type SearchResults = { issues: SearchResult[]; page: number; per_page: number; total: number }

export type Comment = {
  id: number
  body: string
  user: { id: number; name: string }
  created_at: string
}

type Change<T> = { from: T; to: T }
export type HistoryEvent = {
  id: number
  action: 'created' | 'updated' | 'comment_deleted' | 'deleted' | 'unarchived'
  // Only what the action changed.
  details: {
    status?: Change<Issue['status']>
    priority?: Change<Issue['priority']>
    assignee?: Change<string | null>
    title?: Change<string>
    description?: object
    author?: string
  }
  user: { id: number; name: string } | null
  created_at: string
}

export class ApiError extends Error {
  status: number
  details: Record<string, string[]>
  requestId?: string

  constructor(status: number, message: string, details: Record<string, string[]> = {}, requestId?: string) {
    super(message)
    this.status = status
    this.details = details
    this.requestId = requestId
  }
}

// Longer than a healthy server ever takes: the database cancels a query after 5s.
export const TIMEOUT_MS = 15_000

// Not an ApiError: the server said nothing. A load can still be tried again by hand.
export class TimeoutError extends Error {
  // A write may have been saved with only the answer lost, so it must not read as a failure.
  constructor(method: string) {
    super(
      method === 'GET'
        ? 'The server took too long to answer'
        : 'The server took too long to answer. Your change may still have been saved, so check before trying again.',
    )
  }
}

export const isConflict = (error: Error | null) => error instanceof ApiError && error.status === 409

// Mock identity. Per tab, so two tabs can act as two different users.
const USER_KEY = 'userId'
export const getUserId = () => Number(sessionStorage.getItem(USER_KEY)) || null
export const setUserId = (id: number) => sessionStorage.setItem(USER_KEY, String(id))

export async function api<T>(
  path: string,
  body?: object,
  method = body ? 'POST' : 'GET',
  // Aborted when the answer is no longer wanted.
  cancel?: AbortSignal,
): Promise<T> {
  const headers: Record<string, string> = {}
  const userId = getUserId()
  if (userId) headers['X-User-Id'] = String(userId)
  if (body) headers['Content-Type'] = 'application/json'

  // One limit for the whole exchange: the wait for an answer and the reading of it.
  const limit = AbortSignal.timeout(TIMEOUT_MS)
  const signal = cancel ? AbortSignal.any([limit, cancel]) : limit
  // Whatever was waiting when the time ran out, say that it was the time.
  const timedOut = (error: unknown) => {
    throw limit.aborted ? new TimeoutError(method) : error
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body && JSON.stringify(body),
    signal,
  }).catch(timedOut)
  // A successful delete has nothing to send back.
  if (response.status === 204) return undefined as T
  // A proxy or crashed server may answer with something that is not JSON.
  const data = await response.json().catch((error) => (signal.aborted ? timedOut(error) : null))

  if (!response.ok || !data) {
    throw new ApiError(
      response.status,
      data?.error?.message ?? 'The server could not be reached',
      data?.error?.details,
      data?.error?.request_id,
    )
  }
  return data as T
}
