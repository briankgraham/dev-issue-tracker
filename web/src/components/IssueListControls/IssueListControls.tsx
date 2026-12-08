import { Link } from 'react-router'
import { STATUS_LABELS, STATUSES } from '@/services/api'
import { useCan } from '@/context/currentUser'
import { listSearch } from '@/utils/listSearch'
import Loading from '@/components/Loading/Loading'
import classes from './IssueListControls.module.css'

// Links, not buttons: the choice lives in the URL, so refresh, bookmarks and Back work.
export function StatusTabs({ status }: { status: string | null }) {
  // Deleted issues, for those who can bring them back.
  const archived = useCan('delete_issues') ? ['archived' as const] : []

  return (
    <nav aria-label="Filter by status" className={classes.tabs}>
      {[null, ...STATUSES, ...archived].map((value) => (
        // A new status starts again at page 1.
        <Link
          key={value ?? 'all'}
          to={{ search: listSearch(value) }}
          aria-current={status === value ? 'page' : undefined}
        >
          {value === null ? 'All' : value === 'archived' ? 'Archived' : STATUS_LABELS[value]}
        </Link>
      ))}
    </nav>
  )
}

// `search` gives the query string for a page number, keeping whatever else the list has.
type Props = { search: (page: string) => string; page: number; perPage: number; total: number; busy: boolean }

export function Pager({ search, page, perPage, total, busy }: Props) {
  const pages = Math.max(1, Math.ceil(total / perPage))
  const to = (number: number) => ({ search: search(String(number)) })

  return (
    <nav aria-label="Pages" className={classes.pager}>
      <span>
        Page {page} of {pages} · {total} {total === 1 ? 'issue' : 'issues'}
      </span>
      {/* Beside Next and Previous, which is where the press was. */}
      {busy && <Loading />}
      {/* From past the end, Previous goes to the last page that has issues. */}
      {page > 1 && <Link to={to(Math.min(page - 1, pages))}>Previous</Link>}
      {page < pages && <Link to={to(page + 1)}>Next</Link>}
    </nav>
  )
}
