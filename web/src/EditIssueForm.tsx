import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, ApiError, PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, STATUSES, type Issue, type User } from './api'
import { Assignee, Priority, StatusBadge } from './Badges'
import ErrorMessage from './ErrorMessage'

const fieldsOf = (issue: Issue) => ({
  title: issue.title,
  description: issue.description,
  status: issue.status,
  priority: issue.priority,
  assignee_id: issue.assignee?.id ?? null,
})
type Fields = ReturnType<typeof fieldsOf>

type Props = { projectKey: string; issue: Issue; onDone: () => void }

// `issue` is the latest copy from the server and may change while the form is open.
export default function EditIssueForm({ projectKey, issue, onDone }: Props) {
  const queryClient = useQueryClient()
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<{ users: User[] }>('/users') })
  // The issue as it was when editing started. Saving with the latest version
  // instead would silently overwrite whatever changed in the meantime.
  const [base] = useState(issue)
  const [draft, setDraft] = useState(() => fieldsOf(issue))

  const before = fieldsOf(base)
  // Only what was edited here is sent, so other fields keep their newer values.
  const changes = Object.fromEntries(
    Object.entries(draft).filter(([field, value]) => value !== before[field as keyof Fields]),
  )

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['projects', projectKey, 'issues'] })
  const save = useMutation({
    mutationFn: (version: number) =>
      api(`/projects/${projectKey}/issues/${base.number}`, { ...changes, lock_version: version }, 'PATCH'),
    onSuccess: async () => {
      await refresh()
      onDone()
    },
    // Stays pending until the newer issue has arrived, so it can be shown.
    onError: (error) => (isConflict(error) ? refresh() : undefined),
  })
  const conflict = isConflict(save.error)

  function set<F extends keyof Fields>(field: F, value: Fields[F]) {
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (Object.keys(changes).length === 0) return onDone()
    save.mutate(base.lock_version)
  }

  return (
    <form onSubmit={submit} className="card">
      <h1>
        Edit {projectKey}-{base.number}
      </h1>
      <label>
        Title
        <input value={draft.title} onChange={(e) => set('title', e.target.value)} />
      </label>
      <label>
        Description
        <textarea value={draft.description} onChange={(e) => set('description', e.target.value)} rows={6} />
      </label>
      <label>
        Status
        <select value={draft.status} onChange={(e) => set('status', e.target.value as Issue['status'])}>
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Priority
        <select value={draft.priority} onChange={(e) => set('priority', e.target.value as Issue['priority'])}>
          {PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {PRIORITY_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Assignee
        <select
          value={draft.assignee_id ?? ''}
          onChange={(e) => set('assignee_id', e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">Unassigned</option>
          {users.data?.users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </select>
      </label>
      <ErrorMessage error={save.error} />
      {conflict && !save.isPending ? (
        <>
          <section aria-label="Current values" className="conflict">
            <p>
              The issue now reads as follows. Saving yours replaces only the fields you changed:{' '}
              {Object.keys(changes).map(labelOf).join(', ')}.
            </p>
            <dl>
              <dt>Title</dt>
              <dd>{issue.title}</dd>
              <dt>Description</dt>
              <dd className="description">{issue.description || 'No description.'}</dd>
              <dt>Status</dt>
              <dd>
                <StatusBadge status={issue.status} />
              </dd>
              <dt>Priority</dt>
              <dd>
                <Priority priority={issue.priority} />
              </dd>
              <dt>Assignee</dt>
              <dd>
                <Assignee user={issue.assignee} />
              </dd>
            </dl>
          </section>
          <div className="actions">
            {/* Uses the version shown above, so a still newer change conflicts again. */}
            <button type="button" onClick={() => save.mutate(issue.lock_version)}>
              Save mine anyway
            </button>
            <button type="button" className="secondary" onClick={onDone}>
              Discard mine
            </button>
          </div>
        </>
      ) : (
        <div className="actions">
          <button disabled={save.isPending}>Save</button>
          <button type="button" className="secondary" disabled={save.isPending} onClick={onDone}>
            Cancel
          </button>
        </div>
      )}
    </form>
  )
}

const isConflict = (error: Error | null) => error instanceof ApiError && error.status === 409
const labelOf = (field: string) => (field === 'assignee_id' ? 'assignee' : field)
