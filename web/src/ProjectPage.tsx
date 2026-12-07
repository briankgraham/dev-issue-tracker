import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { api, PRIORITIES, PRIORITY_LABELS, type Issue, type Project } from './api'
import { Assignee, Priority, StatusBadge } from './Badges'
import { useCan } from './currentUser'
import BlockedButton from './BlockedButton'
import ErrorMessage from './ErrorMessage'

export default function ProjectPage() {
  const { key = '' } = useParams()
  const canWrite = useCan('write_issues')
  // From the URL, so encoded: a "?" in it must not change which endpoint is called.
  const path = `/projects/${encodeURIComponent(key)}`
  const project = useQuery({
    queryKey: ['projects', key],
    queryFn: () => api<{ project: Project }>(path),
  })
  const issues = useQuery({
    queryKey: ['projects', key, 'issues'],
    queryFn: () => api<{ issues: Issue[] }>(`${path}/issues`),
    enabled: project.isSuccess,
  })

  // A failed refetch must not replace the page: that would discard a half-typed issue.
  if (!project.data) return project.error ? <ErrorMessage error={project.error} /> : <p>Loading…</p>

  return (
    <>
      <div className="crumbs">
        <Link to="/">Projects</Link> / {key}
      </div>
      <h1>{project.data.project.name}</h1>
      <ErrorMessage error={project.error} />
      <ErrorMessage error={issues.error} />
      {issues.data?.issues.length === 0 && <p className="card empty">No issues yet.</p>}
      {!!issues.data?.issues.length && (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th>Issue</th>
                <th>Title</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assignee</th>
              </tr>
            </thead>
            <tbody>
              {issues.data.issues.map((issue) => (
                <tr key={issue.id}>
                  <td className="issue-key">
                    {key}-{issue.number}
                  </td>
                  <td className="title">
                    <Link to={`/projects/${key}/issues/${issue.number}`}>{issue.title}</Link>
                  </td>
                  <td>
                    <StatusBadge status={issue.status} />
                  </td>
                  <td>
                    <Priority priority={issue.priority} />
                  </td>
                  <td>
                    <Assignee user={issue.assignee} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {/* Keyed so a half-typed issue never carries over to another project. */}
      {canWrite ? (
        <NewIssueForm key={key} projectKey={key} />
      ) : (
        <BlockedButton key={key} label="Create issue" reason="Viewers can't create issues." />
      )}
    </>
  )
}

export function NewIssueForm({ projectKey }: { projectKey: string }) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<Issue['priority']>('medium')

  const create = useMutation({
    mutationFn: () => api(`/projects/${projectKey}/issues`, { title, description, priority }),
    onSuccess: () => {
      setTitle('')
      setDescription('')
      setPriority('medium')
      return queryClient.invalidateQueries({ queryKey: ['projects', projectKey, 'issues'] })
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    create.mutate()
  }

  return (
    <form onSubmit={submit} className="card">
      <h2>New issue</h2>
      <label>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label>
        Description
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
      </label>
      <label>
        Priority
        <select value={priority} onChange={(e) => setPriority(e.target.value as Issue['priority'])}>
          {PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {PRIORITY_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      <ErrorMessage error={create.error} />
      {/* Disabled while saving: a double click would create two issues. */}
      <button disabled={create.isPending}>Create issue</button>
    </form>
  )
}
