import { Group, Paper, Text } from '@mantine/core'
import { useIsMutating, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { api, type Issue } from '@/services/api'
import ArchiveControls from './ArchiveControls/ArchiveControls'
import { Assignee, Priority, StatusBadge } from '@/components/Badges/Badges'
import BlockedButton from '@/components/BlockedButton/BlockedButton'
import Comments from './Comments/Comments'
import { useCan } from '@/context/currentUser'
import EditIssueForm from './EditIssueForm/EditIssueForm'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import History from './History/History'
import { Notice, SaveButton } from '@/components/forms/forms'
import PageHeading from '@/components/PageHeading/PageHeading'
import StatusControl from './StatusControl/StatusControl'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import Loading from '@/components/Loading/Loading'
import classes from './IssuePage.module.css'

export default function IssuePage() {
  const { key = '', number = '' } = useParams()
  // Keyed so an open edit never carries over to another issue.
  return <IssueView key={`${key}-${number}`} projectKey={key} number={number} />
}

function IssueView({ projectKey: key, number }: { projectKey: string; number: string }) {
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const editButton = useReturnFocus(editing)
  const canWrite = useCan('write_issues')
  const canViewHistory = useCan('view_history')
  const canDelete = useCan('delete_issues')
  // An edit started now would hold the old version and conflict with your own change.
  const savingStatus = useIsMutating({ mutationKey: ['status', key, number] }) > 0
  // Set by the list's links: the tab and page to go back to.
  const list: unknown = useLocation().state?.list
  const { data, error, refetch } = useQuery({
    queryKey: ['projects', key, 'issues', number],
    queryFn: () => api<{ issue: Issue }>(`/projects/${encodeURIComponent(key)}/issues/${encodeURIComponent(number)}`),
  })

  // A failed refetch must not replace the page: that would discard an open edit.
  if (!data) {
    if (!error) return <Loading />
    return (
      <>
        <PageHeading title="Couldn't load this issue" />
        <ErrorMessage error={error} onRetry={() => refetch()} />
      </>
    )
  }

  const { issue } = data
  const archived = !!issue.deleted_at

  return (
    <div className={classes.page}>
      <Text component="div" c="dimmed" fz={13}>
        <Link to="/">Projects</Link> / <Link to={`/projects/${key}${typeof list === 'string' ? list : ''}`}>{key}</Link> / {key}-{issue.number}
      </Text>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      <Notice>{saved && 'Changes saved.'}</Notice>
      <div className={classes.grid}>
        {editing ? (
          <div className={classes.body}>
            <EditIssueForm
              projectKey={key}
              number={number}
              issue={issue}
              onDone={(didSave = false) => {
                setSaved(didSave)
                setEditing(false)
              }}
            />
          </div>
        ) : (
          <>
            <div className={classes.body}>
              <PageHeading title={`${key}-${issue.number} ${issue.title}`}>{issue.title}</PageHeading>
              {archived && <Paper component="p">This issue is archived. It is read-only until unarchived.</Paper>}
              <Group align="flex-start">
                {!archived && (
                  <>
                    {canWrite ? (
                      <SaveButton
                        ref={editButton}
                        type="button"
                        // Held while the status saves; that button shows the spinner.
                        variant="default"
                        waiting
                        pending={savingStatus}
                        onClick={() => {
                          if (savingStatus) return
                          setSaved(false)
                          setEditing(true)
                        }}
                      >
                        Edit
                      </SaveButton>
                    ) : (
                      <BlockedButton label="Edit" reason="Viewers can't edit issues." />
                    )}
                  </>
                )}
                {canDelete ? (
                  <ArchiveControls projectKey={key} number={number} archived={archived} />
                ) : (
                  <BlockedButton label="Delete" reason="Only admins can delete issues." />
                )}
              </Group>
              <h2>Description</h2>
              <Text component="p" c={issue.description ? undefined : 'dimmed'} style={{ whiteSpace: 'pre-wrap' }}>
                {issue.description || 'No description.'}
              </Text>
            </div>
            <Paper component="aside" className={classes.details}>
              <h2>Details</h2>
              <dl>
                <dt>Status</dt>
                <dd>
                  {canWrite && !archived ? (
                    <StatusControl projectKey={key} number={number} issue={issue} />
                  ) : (
                    <StatusBadge status={issue.status} />
                  )}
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
            </Paper>
          </>
        )}
        {/* Outside the choice above, so a draft survives switching into edit mode. */}
        <div className={classes.comments}>
          <Comments projectKey={key} number={number} archived={archived} />
        </div>
        <div className={classes.history}>
          {canViewHistory ? (
            <History projectKey={key} number={number} />
          ) : (
            <BlockedButton label="History" reason="Only admins can view an issue's history." />
          )}
        </div>
      </div>
    </div>
  )
}
