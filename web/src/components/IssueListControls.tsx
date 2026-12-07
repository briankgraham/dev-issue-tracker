import { Link } from 'react-router'
import { STATUS_LABELS, STATUSES } from '../services/api'
import { listSearch } from '../utils/listSearch'

// Links, not buttons: the choice lives in the URL, so refresh, bookmarks and Back work.
export function StatusTabs({ status }: { status: string | null }) {
  return (
    <nav aria-label="Filter by status" className="tabs">
      {[null, ...STATUSES].map((value) => (
        // A new status starts again at page 1.
        <Link
          key={value ?? 'all'}
          to={{ search: listSearch(value) }}
          aria-current={status === value ? 'page' : undefined}
        >
          {value ? STATUS_LABELS[value] : 'All'}
        </Link>
      ))}
    </nav>
  )
}

type Props = { status: string | null; page: number; perPage: number; total: number }

export function Pager({ status, page, perPage, total }: Props) {
  const pages = Math.max(1, Math.ceil(total / perPage))
  const to = (number: number) => ({ search: listSearch(status, String(number)) })

  return (
    <nav aria-label="Pages" className="pager">
      <span className="muted">
        Page {page} of {pages} · {total} {total === 1 ? 'issue' : 'issues'}
      </span>
      {/* From past the end, Previous goes to the last page that has issues. */}
      {page > 1 && <Link to={to(Math.min(page - 1, pages))}>Previous</Link>}
      {page < pages && <Link to={to(page + 1)}>Next</Link>}
    </nav>
  )
}
