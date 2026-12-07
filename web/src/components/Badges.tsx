import { PRIORITY_LABELS, STATUS_LABELS, type Issue } from '../services/api'

// Small visual pieces. Each keeps its text, so colour is never the only signal.

const PRIORITY_PATHS = { low: 'M3 6l5 5 5-5', medium: 'M3 6h10M3 10h10', high: 'M3 10l5-5 5 5' }

export function StatusBadge({ status }: { status: Issue['status'] }) {
  return <span className={`badge status-${status}`}>{STATUS_LABELS[status]}</span>
}

export function Priority({ priority }: { priority: Issue['priority'] }) {
  return (
    <span className={`inline priority-${priority}`}>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16">
        <path d={PRIORITY_PATHS[priority]} />
      </svg>
      {PRIORITY_LABELS[priority]}
    </span>
  )
}

// The colour follows the id, so a person or project looks the same everywhere.
const tint = (id: number) => `tint-${id % 5}`

export function Avatar({ user }: { user: { id: number; name: string } }) {
  const initials = user.name
    .split(' ')
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
  // Hidden from screen readers: the name is always written next to it.
  return (
    <span aria-hidden="true" className={`avatar ${tint(user.id)}`}>
      {initials}
    </span>
  )
}

export function ProjectIcon({ project }: { project: { id: number; key: string } }) {
  return (
    <span aria-hidden="true" className={`project-icon ${tint(project.id)}`}>
      {project.key[0]}
    </span>
  )
}

export function Assignee({ user }: { user: Issue['assignee'] }) {
  return user ? (
    <span className="inline">
      <Avatar user={user} />
      {user.name}
    </span>
  ) : (
    <span className="inline muted">
      <span aria-hidden="true" className="avatar nobody" />
      Unassigned
    </span>
  )
}
