import { STATUS_LABELS, type StatusCounts } from '../services/api'

// Canceled has no card: it is neither work to do nor work done. Its tab still lists it.
const SHOWN = ['open', 'in_progress', 'done'] as const

// A dash until the first answer, so the cards don't appear and push the list down.
export default function StatusSummary({ counts }: { counts?: StatusCounts }) {
  return (
    <dl aria-label="Issues by status" className="summary">
      {SHOWN.map((status) => (
        <div key={status} className="tile">
          <dt>{STATUS_LABELS[status]}</dt>
          <dd>{counts?.[status] ?? '–'}</dd>
        </div>
      ))}
    </dl>
  )
}
