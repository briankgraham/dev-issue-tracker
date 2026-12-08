import { Paper, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { api, STATUS_LABELS, type Issue, type IssueList, type Project, type StatusCounts } from '@/services/api'
import { useCan } from '@/context/currentUser'
import BlockedButton from '@/components/BlockedButton/BlockedButton'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import IssueCards from '@/components/IssueCards/IssueCards'
import { Pager, StatusTabs } from '@/components/IssueListControls/IssueListControls'
import { listSearch } from '@/utils/listSearch'
import NewIssue from './NewIssue/NewIssue'
import PageHeading from '@/components/PageHeading/PageHeading'
import StatusSummary from './StatusSummary/StatusSummary'
import Loading from '@/components/Loading/Loading'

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
    // Keeps the rows while another page loads. Never another project's or status's rows.
    placeholderData: (rows, previous) =>
      previous?.queryKey[1] === key && previous.queryKey[4] === status ? rows : undefined,
  })

  // The counts are the project's, not the tab's: keep the last ones while another tab loads.
  const [seen, setSeen] = useState<{ key: string; counts: StatusCounts }>()
  const counts = issues.data?.counts
  if (counts && (seen?.key !== key || seen.counts !== counts)) setSeen({ key, counts })

  // A failed refetch must not replace the page: that would discard a half-typed issue.
  if (!project.data) {
    if (!project.error) return <Loading />
    return (
      <>
        <PageHeading title="Couldn't load this project" />
        <ErrorMessage error={project.error} onRetry={() => project.refetch()} />
      </>
    )
  }

  return (
    <>
      <Text component="div" c="dimmed" fz={13}>
        <Link to="/">Projects</Link> / {key}
      </Text>
      <PageHeading title={project.data.project.name} />
      <Text component="p" c="dimmed">
        Your team's issue tracking workspace
      </Text>
      <ErrorMessage error={project.error} onRetry={() => project.refetch()} />
      <StatusSummary status={status} counts={seen?.key === key ? seen.counts : undefined} />
      <h2 id="issues-heading" style={{ fontSize: 20 }}>
        Recent issues
      </h2>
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
      {issues.isLoading && <Loading />}
      {issues.data?.issues.length === 0 && <Paper component="p" p={28} c="dimmed" ta="center">
          {emptyText(status, issues.data.total)}
        </Paper>}
      {!!issues.data?.issues.length && (
        <IssueCards
          projectKey={key}
          issues={issues.data.issues}
          search={listSearch(status, String(issues.data.page))}
          busy={issues.isPlaceholderData}
        />
      )}
      {!!issues.data?.total && (
        <Pager search={(number) => listSearch(status, number)} page={issues.data.page} perPage={issues.data.per_page} total={issues.data.total} busy={issues.isPlaceholderData} />
      )}
    </>
  )
}

function emptyText(status: string | null, total: number) {
  if (total > 0) return 'Nothing on this page.'
  if (status === null) return 'No issues yet.'
  if (status === 'archived') return 'No archived issues.'
  return `No issues with status “${STATUS_LABELS[status as Issue['status']]}”.`
}
