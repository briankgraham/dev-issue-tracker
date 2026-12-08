import { Button } from '@mantine/core'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, isConflict, PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, STATUSES, type Issue, type User } from '../services/api'
import { Assignee, Priority, StatusBadge } from './Badges'
import { Field, FormError, SaveButton } from './forms'
import { refused } from '../utils/refused'
import { useSavedIssue } from '../hooks/useSavedIssue'

const fieldsOf = (issue: Issue) => ({
  title: issue.title,
  description: issue.description,
  status: issue.status,
  priority: issue.priority,
  assignee_id: issue.assignee?.id ?? null,
})
type Fields = ReturnType<typeof fieldsOf>
type Save = { changes: Partial<Fields>; version: number }

type Props = { projectKey: string; number: string; issue: Issue; onDone: (saved?: boolean) => void }

// `issue` is the latest copy from the server and may change while the form is open.
export default function EditIssueForm({ projectKey, number, issue, onDone }: Props) {
  const queryClient = useQueryClient()
  const showSaved = useSavedIssue(projectKey, number)
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<{ users: User[] }>('/users') })
  // The issue as it was when editing started. Saving with the latest version
  // instead would silently overwrite whatever changed in the meantime.
  const [base] = useState(issue)
  // Only the fields touched here.
  const [edits, setEdits] = useState<Partial<Fields>>({})
  const [conflicts, setConflicts] = useState(0)
  const conflicted = conflicts > 0

  // After a conflict, the fields you left alone follow the current issue.
  const reference = fieldsOf(conflicted ? issue : base)
  const draft: Fields = { ...reference, ...edits }
  // Only what differs is sent, so other fields keep their newer values.
  const changes: Partial<Fields> = Object.fromEntries(
    Object.entries(edits).filter(([field, value]) => value !== reference[field as keyof Fields]),
  )

  const save = useMutation({
    mutationFn: ({ changes, version }: Save) =>
      api<{ issue: Issue }>(
        `/projects/${projectKey}/issues/${base.number}`,
        { ...changes, lock_version: version },
        'PATCH',
      ),
    onSuccess: async (data) => {
      await showSaved(data)
      onDone(true)
    },
    // Stays pending until the newer issue has arrived, so it can be shown.
    onError: async (error) => {
      if (!isConflict(error)) return
      await queryClient.invalidateQueries({ queryKey: ['projects', projectKey, 'issues'] })
      setConflicts((count) => count + 1)
    },
  })
  // The conflict view stays until saved or discarded, even if a retry fails another way:
  // the plain Save button sends the old version and could only conflict again.

  // After every conflict, focus goes to the explanation. Not to "Save mine
  // anyway": a second press of Enter would overwrite unread.
  const explanation = useRef<HTMLElement>(null)
  useEffect(() => {
    if (conflicts > 0) explanation.current?.focus()
  }, [conflicts])

  function set<F extends keyof Fields>(field: F, value: Fields[F]) {
    setEdits((current) => {
      const next = { ...current, [field]: value }
      // Put back as it was, it is not a change, and must not overwrite a later one.
      // After a conflict the choice is made against the current issue, so it is kept.
      if (!conflicted && value === fieldsOf(base)[field]) delete next[field]
      return next
    })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (save.isPending) return
    if (Object.keys(changes).length === 0) return onDone()
    save.mutate({ changes, version: base.lock_version })
  }

  const errorFor = (field: keyof Fields, key: string = field) =>
    refused(save.error, key, save.variables?.changes[field] === draft[field])

  return (
    <form onSubmit={submit} className="card">
      <h1>
        Edit {projectKey}-{base.number}
      </h1>
      <Field label="Title" error={errorFor('title')}>
        {(described) => (
          <input
            {...described}
            autoFocus
            value={draft.title}
            readOnly={save.isPending}
            onChange={(e) => set('title', e.target.value)}
          />
        )}
      </Field>
      <Field label="Description" error={errorFor('description')}>
        {(described) => (
          <textarea
            {...described}
            value={draft.description}
            readOnly={save.isPending}
            onChange={(e) => set('description', e.target.value)}
            rows={6}
          />
        )}
      </Field>
      <Field label="Status" error={errorFor('status')}>
        {(described) => (
          <select
            {...described}
            value={draft.status}
            disabled={save.isPending}
            onChange={(e) => set('status', e.target.value as Issue['status'])}
          >
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Priority" error={errorFor('priority')}>
        {(described) => (
          <select
            {...described}
            value={draft.priority}
            disabled={save.isPending}
            onChange={(e) => set('priority', e.target.value as Issue['priority'])}
          >
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
        )}
      </Field>
      {/* The API names the association, not the column. */}
      <Field label="Assignee" error={errorFor('assignee_id', 'assignee')}>
        {(described) => (
          <select
            {...described}
            value={draft.assignee_id ?? ''}
            disabled={save.isPending}
            onChange={(e) => set('assignee_id', e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Unassigned</option>
            {users.data?.users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <FormError error={save.error} fields={['title', 'description', 'status', 'priority', 'assignee']} />
      {conflicted ? (
        <>
          <section ref={explanation} tabIndex={-1} aria-label="Current values" className="conflict">
            <p>
              The issue now reads as follows.{' '}
              {Object.keys(changes).length > 0
                ? `Saving yours replaces only the fields you changed: ${Object.keys(changes).map(labelOf).join(', ')}.`
                : 'It already has your changes.'}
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
            <SaveButton
              type="button"
              pending={save.isPending}
              onClick={() => !save.isPending && save.mutate({ changes, version: issue.lock_version })}
            >
              Save mine anyway
            </SaveButton>
            <Button type="button" variant="default" disabled={save.isPending} onClick={() => onDone()}>
              Discard mine
            </Button>
          </div>
        </>
      ) : (
        <div className="actions">
          <SaveButton pending={save.isPending}>Save</SaveButton>
          <Button type="button" variant="default" disabled={save.isPending} onClick={() => onDone()}>
            Cancel
          </Button>
        </div>
      )}
    </form>
  )
}

const labelOf = (field: string) => (field === 'assignee_id' ? 'assignee' : field)
