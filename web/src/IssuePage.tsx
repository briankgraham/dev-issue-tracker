import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type Issue } from './api'
import { Assignee, Priority, StatusBadge } from './Badges'
import BlockedButton from './BlockedButton'
import Comments from './Comments'
import { useCan } from './currentUser'
import EditIssueForm from './EditIssueForm'
import ErrorMessage from './ErrorMessage'

export default function IssuePage() {
  const { key = '', number = '' } = useParams()
  // Keyed so an open edit never carries over to another issue.
  return <IssueView key={`${key}-${number}`} projectKey={key} number={number} />
}

function IssueView({ projectKey: key, number }: { projectKey: string; number: string }) {
  const [editing, setEditing] = useState(false)
  const canWrite = useCan('write_issues')
  const { data, error } = useQuery({
    queryKey: ['projects', key, 'issues', number],
    queryFn: () => api<{ issue: Issue }>(`/projects/${encodeURIComponent(key)}/issues/${encodeURIComponent(number)}`),
  })

  // A failed refetch must not replace the page: that would discard an open edit.
  if (!data) return error ? <ErrorMessage error={error} /> : <p>Loading…</p>

  const { issue } = data

  return (
    <div className="issue-page">
      <div className="crumbs">
        <Link to="/">Projects</Link> / <Link to={`/projects/${key}`}>{key}</Link> / {key}-{issue.number}
      </div>
      <ErrorMessage error={error} />
      <div className="issue-grid">
        {editing ? (
          <div className="issue-body">
            <EditIssueForm projectKey={key} issue={issue} onDone={() => setEditing(false)} />
          </div>
        ) : (
          <>
            <div className="issue-body">
              <h1>{issue.title}</h1>
              {canWrite ? (
                <button className="secondary" onClick={() => setEditing(true)}>
                  Edit
                </button>
              ) : (
                <BlockedButton label="Edit" reason="Viewers can't edit issues." />
              )}
              <h2>Description</h2>
              <p className={issue.description ? 'description' : 'muted'}>{issue.description || 'No description.'}</p>
            </div>
            <aside className="details card">
              <h2>Details</h2>
              <dl>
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
            </aside>
          </>
        )}
        {/* Outside the choice above, so a draft survives switching into edit mode. */}
        <Comments projectKey={key} number={number} />
      </div>
    </div>
  )
}
