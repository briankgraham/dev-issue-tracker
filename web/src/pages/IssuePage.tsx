import { useIsMutating, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { api, type Issue } from '../services/api'
import ArchiveControls from '../components/ArchiveControls'
import { Assignee, Priority, StatusBadge } from '../components/Badges'
import BlockedButton from '../components/BlockedButton'
import Comments from '../components/Comments'
import { useCan } from '../context/currentUser'
import EditIssueForm from '../components/EditIssueForm'
import ErrorMessage from '../components/ErrorMessage'
import History from '../components/History'
import { Notice, SaveButton } from '../components/forms'
import PageHeading from '../components/PageHeading'
import StatusControl from '../components/StatusControl'
import { useReturnFocus } from '../hooks/useReturnFocus'
import Loading from '../components/Loading'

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
    <div className="issue-page">
      <div className="crumbs">
        <Link to="/">Projects</Link> / <Link to={`/projects/${key}${typeof list === 'string' ? list : ''}`}>{key}</Link> / {key}-{issue.number}
      </div>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      <Notice>{saved && 'Changes saved.'}</Notice>
      <div className="issue-grid">
        {editing ? (
          <div className="issue-body">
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
            <div className="issue-body">
              <PageHeading title={`${key}-${issue.number} ${issue.title}`}>{issue.title}</PageHeading>
              {archived && <p className="card">This issue is archived. It is read-only until unarchived.</p>}
              <div className="issue-actions">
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
              </div>
              <h2>Description</h2>
              <p className={issue.description ? 'description' : 'muted'}>{issue.description || 'No description.'}</p>
            </div>
            <aside className="details card">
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
            </aside>
          </>
        )}
        {/* Outside the choice above, so a draft survives switching into edit mode. */}
        <Comments projectKey={key} number={number} archived={archived} />
        {canViewHistory ? (
          <History projectKey={key} number={number} />
        ) : (
          <BlockedButton className="history-section" label="History" reason="Only admins can view an issue's history." />
        )}
      </div>
    </div>
  )
}
