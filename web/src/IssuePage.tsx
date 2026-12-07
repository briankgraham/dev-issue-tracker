import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type Issue } from './api'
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
    <>
      <p>
        <Link to={`/projects/${key}`}>Back to {key}</Link>
      </p>
      <ErrorMessage error={error} />
      {editing ? (
        <EditIssueForm projectKey={key} issue={issue} onDone={() => setEditing(false)} />
      ) : (
        <>
          <h1>
            {key}-{issue.number}: {issue.title}
          </h1>
          <dl>
            <dt>Status</dt>
            <dd>{issue.status}</dd>
            <dt>Priority</dt>
            <dd>{issue.priority}</dd>
            <dt>Assignee</dt>
            <dd>{issue.assignee?.name ?? 'Unassigned'}</dd>
          </dl>
          <p className="description">{issue.description || 'No description.'}</p>
          {canWrite ? (
            <button onClick={() => setEditing(true)}>Edit</button>
          ) : (
            <BlockedButton label="Edit" reason="Viewers can't edit issues." />
          )}
        </>
      )}
      {/* Outside the choice above, so a draft survives switching into edit mode. */}
      <Comments projectKey={key} number={number} />
    </>
  )
}
