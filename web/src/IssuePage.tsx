import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { api, type Issue } from './api'
import ErrorMessage from './ErrorMessage'

export default function IssuePage() {
  const { key = '', number = '' } = useParams()
  const { data, error } = useQuery({
    queryKey: ['projects', key, 'issues', number],
    queryFn: () => api<{ issue: Issue }>(`/projects/${key}/issues/${number}`),
  })

  if (error) return <ErrorMessage error={error} />
  if (!data) return <p>Loading…</p>

  const { issue } = data

  return (
    <>
      <p>
        <Link to={`/projects/${key}`}>Back to {key}</Link>
      </p>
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
    </>
  )
}
