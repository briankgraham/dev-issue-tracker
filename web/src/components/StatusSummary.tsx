import { Link } from 'react-router'
import { STATUS_LABELS, type StatusCounts } from '../services/api'
import { listSearch } from '../utils/listSearch'
import classes from './StatusSummary.module.css'

// Canceled has no card: it is neither work to do nor work done. Its tab still lists it.
const SHOWN = ['open', 'in_progress', 'done'] as const

// Each card filters the list, like its tab. A link's name includes the count ("Open 4"),
// which also tells it apart from the tab ("Open").
// A dash until the first answer, so the cards don't appear and push the list down.
export default function StatusSummary({ counts, status }: { counts?: StatusCounts; status: string | null }) {
  return (
    // The role is repeated because Safari drops it from a list without bullets.
    <ul role="list" aria-label="Issues by status" className={classes.summary}>
      {SHOWN.map((value) => (
        <li key={value}>
          <Link
            to={{ search: listSearch(value) }}
            aria-current={status === value ? 'true' : undefined}
          >
            <span>{STATUS_LABELS[value]}</span>{' '}
            <span className={classes.count}>{counts?.[value] ?? '–'}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
