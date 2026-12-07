import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { api, PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, type Issue, type IssueList, type Project } from './api'
import { Assignee, Priority, StatusBadge } from './Badges'
import { useCan } from './currentUser'
import BlockedButton from './BlockedButton'
import ErrorMessage from './ErrorMessage'
import { Pager, StatusTabs } from './IssueListControls'
import { listSearch } from './listSearch'

export default function ProjectPage() {
  const { key = '' } = useParams()
  const canWrite = useCan('write_issues')
  // From the URL, so encoded: a "?" in it must not change which endpoint is called.
  const path = `/projects/${encodeURIComponent(key)}`
  const project = useQuery({
    queryKey: ['projects', key],
    queryFn: () => api<{ project: Project }>(path),
  })
  const [params, setParams] = useSearchParams()
  const status = params.get('status')
  const page = params.get('page') ?? '1'
  // Passed on as typed in the URL; the API decides what is valid.
  const search = listSearch(status, page)
  const issues = useQuery({
    // Under 'issues', so saving an issue refreshes every list as well.
    queryKey: ['projects', key, 'issues', 'list', search],
    queryFn: () => api<IssueList>(`${path}/issues${search}`),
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
      <StatusTabs status={status} />
      <ErrorMessage error={issues.error} />
      {issues.isLoading && <p>Loading…</p>}
      {issues.data?.issues.length === 0 && <p className="card empty">{emptyText(status, issues.data.total)}</p>}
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
      {!!issues.data?.total && (
        <Pager status={status} page={issues.data.page} perPage={issues.data.per_page} total={issues.data.total} />
      )}
      {/* Keyed so a half-typed issue never carries over to another project. */}
      {canWrite ? (
        <NewIssueForm
          key={key}
          projectKey={key}
          // A new issue is open and newest. If this view wouldn't show it, go to one that does.
          onCreated={() => {
            if (page !== '1' || (status !== null && status !== 'open')) setParams({})
          }}
        />
      ) : (
        <BlockedButton key={key} label="Create issue" reason="Viewers can't create issues." />
      )}
    </>
  )
}

function emptyText(status: string | null, total: number) {
  if (total > 0) return 'Nothing on this page.'
  if (status === null) return 'No issues yet.'
  return `No issues with status “${STATUS_LABELS[status as Issue['status']]}”.`
}

function NewIssueForm({ projectKey, onCreated }: { projectKey: string; onCreated: () => void }) {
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
    // Passed here, not to useMutation: this one is skipped if the form is gone by then,
    // so a slow save can't pull someone back to the page they left.
    create.mutate(undefined, { onSuccess: onCreated })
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
