import { Link } from 'react-router'
import { PRIORITY_LABELS, type Issue, type Project } from '@/services/api'
import { StatusBadge } from '@/components/Badges/Badges'
import classes from './IssueCards.module.css'

type Props = {
  // For a project's own list. Search results each carry their project instead.
  projectKey?: string
  issues: (Pick<Issue, 'id' | 'number' | 'title' | 'status' | 'priority'> & { project?: Project })[]
  // The list's query string, so the issue's breadcrumb returns to this tab and page.
  search?: string
  busy: boolean
}

export default function IssueCards({ projectKey, issues, search, busy }: Props) {
  return (
    // The role is repeated because Safari drops it from a list without bullets.
    <ul role="list" aria-labelledby="issues-heading" aria-busy={busy} className={classes.cards}>
      {issues.map((issue) => {
        const key = issue.project?.key ?? projectKey
        return (
          <li key={issue.id}>
            <span>
              {key}-{issue.number}
            </span>
            <StatusBadge status={issue.status} plain />
            {/* Stretched over the card by CSS: all of it is clickable, and the link's name is the title. */}
            <Link to={`/projects/${key}/issues/${issue.number}`} state={{ list: search }}>
              {issue.title}
            </Link>
            <span>Priority: {PRIORITY_LABELS[issue.priority]}</span>
          </li>
        )
      })}
    </ul>
  )
}
