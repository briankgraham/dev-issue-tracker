import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import { api, STATUS_LABELS, type Issue, type IssueList, type Project } from '../services/api'
import { Assignee, Priority, StatusBadge } from '../components/Badges'
import { useCan } from '../context/currentUser'
import BlockedButton from '../components/BlockedButton'
import ErrorMessage from '../components/ErrorMessage'
import { Pager, StatusTabs } from '../components/IssueListControls'
import { listSearch } from '../utils/listSearch'
import NewIssue from '../components/NewIssue'
import PageHeading from '../components/PageHeading'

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
    queryKey: ['projects', key, 'issues', 'list', status, page],
    queryFn: () => api<IssueList>(`${path}/issues${search}`),
    enabled: project.isSuccess,
    // Keeps the rows while another page loads. Never another project's or status's rows.
    placeholderData: (rows, previous) =>
      previous?.queryKey[1] === key && previous.queryKey[4] === status ? rows : undefined,
  })

  // A failed refetch must not replace the page: that would discard a half-typed issue.
  if (!project.data) {
    if (!project.error) return <p>Loading…</p>
    return (
      <>
        <PageHeading title="Couldn't load this project" />
        <ErrorMessage error={project.error} onRetry={() => project.refetch()} />
      </>
    )
  }

  return (
    <>
      <div className="crumbs">
        <Link to="/">Projects</Link> / {key}
      </div>
      <PageHeading title={project.data.project.name} />
      <ErrorMessage error={project.error} onRetry={() => project.refetch()} />
      {canWrite ? (
        // Keyed so a half-typed issue never carries over to another project.
        <NewIssue
          key={key}
          projectKey={key}
          // A new issue is open and newest. If this view wouldn't show it, go to one that does.
          onCreated={() => {
            if (page !== '1' || (status !== null && status !== 'open')) setParams({})
          }}
        />
      ) : (
        <BlockedButton key={key} label="New issue" reason="Viewers can't create issues." />
      )}
      <StatusTabs status={status} />
      <ErrorMessage error={issues.error} onRetry={() => issues.refetch()} />
      {issues.isLoading && <p>Loading…</p>}
      {issues.data?.issues.length === 0 && <p className="card empty">{emptyText(status, issues.data.total)}</p>}
      {!!issues.data?.issues.length && (
        <div className="card table-card" aria-busy={issues.isPlaceholderData}>
          <table role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader">Issue</th>
                <th role="columnheader">Title</th>
                <th role="columnheader">Status</th>
                <th role="columnheader">Priority</th>
                <th role="columnheader">Assignee</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {issues.data.issues.map((issue) => (
                <tr role="row" key={issue.id}>
                  <td role="cell" className="issue-key">
                    {key}-{issue.number}
                  </td>
                  <td role="cell" className="title">
                    {/* The issue's breadcrumb returns to this tab and page. */}
                    <Link to={`/projects/${key}/issues/${issue.number}`} state={{ list: listSearch(status, String(issues.data.page)) }}>
                      {issue.title}
                    </Link>
                  </td>
                  <td role="cell">
                    <StatusBadge status={issue.status} />
                  </td>
                  <td role="cell">
                    <Priority priority={issue.priority} />
                  </td>
                  <td role="cell">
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
    </>
  )
}

function emptyText(status: string | null, total: number) {
  if (total > 0) return 'Nothing on this page.'
  if (status === null) return 'No issues yet.'
  return `No issues with status “${STATUS_LABELS[status as Issue['status']]}”.`
}
