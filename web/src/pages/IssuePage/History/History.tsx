import { useQuery } from '@tanstack/react-query'
import { api, PRIORITY_LABELS, STATUS_LABELS, type HistoryEvent } from '@/services/api'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import Loading from '@/components/Loading/Loading'
import { formatTime } from '@/pages/IssuePage/formatTime'
import classes from './History.module.css'

export default function History({ projectKey, number }: { projectKey: string; number: string }) {
  const { data, error, isPending, refetch } = useQuery({
    // Under 'issues', so saving the issue refreshes its history as well.
    queryKey: ['projects', projectKey, 'issues', number, 'history'],
    queryFn: () => api<{ events: HistoryEvent[] }>(`/projects/${projectKey}/issues/${number}/history`),
  })

  return (
    <section aria-labelledby="history-heading">
      <h2 id="history-heading">History</h2>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      {isPending && <Loading label="Loading history…" />}
      {data?.events.length === 0 && <p>Nothing recorded yet.</p>}
      <ol className={classes.history}>
        {data?.events.map((event) => (
          <li key={event.id}>
            <time dateTime={event.created_at}>{formatTime(event.created_at)}</time>
            <span>
              <strong>{event.user?.name ?? 'Who not recorded'}</strong> {describe(event)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function describe({ action, details }: HistoryEvent) {
  if (action === 'created') return 'created the issue'
  if (action === 'deleted') return 'deleted the issue'
  if (action === 'unarchived') return 'unarchived the issue'
  if (action === 'comment_deleted') return `deleted a comment by ${details.author}`

  const { status, priority, assignee, title, description } = details
  return [
    status && `status: ${STATUS_LABELS[status.from]} → ${STATUS_LABELS[status.to]}`,
    priority && `priority: ${PRIORITY_LABELS[priority.from]} → ${PRIORITY_LABELS[priority.to]}`,
    assignee && `assignee: ${assignee.from ?? 'none'} → ${assignee.to ?? 'none'}`,
    title && `title: “${title.from}” → “${title.to}”`,
    description && 'description edited',
  ]
    .filter(Boolean)
    .join(', ')
}
