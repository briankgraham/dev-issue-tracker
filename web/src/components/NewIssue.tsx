import { Button } from '@mantine/core'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, PRIORITIES, PRIORITY_LABELS, type Issue } from '../services/api'
import { Field, FormError, Notice, SaveButton } from './forms'
import { refused } from '../utils/refused'
import { useReturnFocus } from '../hooks/useReturnFocus'

// The "New issue" button, the form it opens in its place, and what was last created.
export default function NewIssue({ projectKey, onCreated }: { projectKey: string; onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [created, setCreated] = useState<Issue>()
  const button = useReturnFocus(open)

  return (
    <>
      {open ? (
        <NewIssueForm
          projectKey={projectKey}
          onCancel={() => setOpen(false)}
          onCreated={(issue) => {
            setOpen(false)
            setCreated(issue)
            onCreated()
          }}
        />
      ) : (
        <Button
          ref={button}
          type="button"
          onClick={() => {
            setCreated(undefined)
            setOpen(true)
          }}
        >
          New issue
        </Button>
      )}
      <Notice>
        {created && (
          <>
            Created{' '}
            <Link to={`/projects/${projectKey}/issues/${created.number}`}>
              {projectKey}-{created.number} {created.title}
            </Link>
          </>
        )}
      </Notice>
    </>
  )
}

type Props = { projectKey: string; onCreated: (issue: Issue) => void; onCancel: () => void }

function NewIssueForm({ projectKey, onCreated, onCancel }: Props) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Issue['priority']>('medium')

  const create = useMutation({
    mutationFn: (fields: { title: string; description: string; priority: Issue['priority'] }) =>
      api<{ issue: Issue }>(`/projects/${projectKey}/issues`, fields),
    // Not awaited: the issue is saved, whether or not the list can be reloaded.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectKey, 'issues'] })
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    // A second submit would create a second issue.
    if (create.isPending) return
    // Passed here, not to useMutation: this one is skipped if the form is gone by then,
    // so a slow save can't pull someone back to the page they left.
    create.mutate({ title, description, priority }, { onSuccess: ({ issue }) => onCreated(issue) })
  }

  const sent = create.variables

  return (
    <form onSubmit={submit} className="card" aria-label="New issue">
      <h2>New issue</h2>
      <Field label="Title" error={refused(create.error, 'title', sent?.title === title)}>
        {(described) => (
          <input
            {...described}
            autoFocus
            value={title}
            readOnly={create.isPending}
            onChange={(e) => setTitle(e.target.value)}
          />
        )}
      </Field>
      <Field label="Description" error={refused(create.error, 'description', sent?.description === description)}>
        {(described) => (
          <textarea
            {...described}
            value={description}
            readOnly={create.isPending}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
          />
        )}
      </Field>
      <Field label="Priority" error={refused(create.error, 'priority', sent?.priority === priority)}>
        {(described) => (
          <select
            {...described}
            value={priority}
            disabled={create.isPending}
            onChange={(e) => setPriority(e.target.value as Issue['priority'])}
          >
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <FormError error={create.error} fields={['title', 'description', 'priority']} />
      <div className="actions">
        <SaveButton pending={create.isPending}>Create issue</SaveButton>
        <Button type="button" variant="default" disabled={create.isPending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
