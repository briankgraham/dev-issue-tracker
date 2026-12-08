import { Avatar as MantineAvatar, Badge, Group, Text } from '@mantine/core'
import { PRIORITY_LABELS, STATUS_LABELS, type Issue } from '../services/api'

// Small visual pieces. Each keeps its text, so colour is never the only signal.

// Background and text for each status.
const STATUS_COLORS = {
  open: ['#3d2226', '#f58a8a'],
  in_progress: ['#172f52', '#9cc7ff'],
  done: ['#12392a', '#7fe0aa'],
  canceled: ['#262a31', '#a8b0bd'],
}
const PRIORITY_COLORS = { low: '#6cb6ff', medium: '#f5c451', high: '#ff8f73' }
const PRIORITY_PATHS = { low: 'M3 6l5 5 5-5', medium: 'M3 6h10M3 10h10', high: 'M3 10l5-5 5 5' }

// plain: coloured words only, as on the issue cards.
export function StatusBadge({ status, plain }: { status: Issue['status']; plain?: boolean }) {
  const [background, color] = STATUS_COLORS[status]
  const struck = status === 'canceled' ? 'line-through' : undefined
  if (plain) {
    return (
      <Text span fw={500} c={color} td={struck}>
        {STATUS_LABELS[status]}
      </Text>
    )
  }
  return (
    <Badge radius={4} h="auto" px={8} py={2} fz={11} lh={1.5} lts="0.05em" bg={background} c={color} td={struck}>
      {STATUS_LABELS[status]}
    </Badge>
  )
}

export function Priority({ priority }: { priority: Issue['priority'] }) {
  return (
    <Group component="span" display="inline-flex">
      <svg
        aria-hidden="true"
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        stroke={PRIORITY_COLORS[priority]}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={PRIORITY_PATHS[priority]} />
      </svg>
      {PRIORITY_LABELS[priority]}
    </Group>
  )
}

// The colour follows the id, so a person or project looks the same everywhere.
const TINTS = ['#f5c451', '#579dff', '#6fd6c4', '#c3a6ff', '#ffb27a']

// Hidden from screen readers: the name is always written next to it.
function Tile({ id, radius, children }: { id: number; radius: number | string; children: string }) {
  return (
    <MantineAvatar
      component="span" // it sits inside spans, where a div is not allowed
      aria-hidden="true"
      size={26}
      radius={radius}
      styles={{
        root: { flex: 'none' },
        placeholder: { background: TINTS[id % 5], color: 'var(--on-accent)', border: 0, fontSize: 11, fontWeight: 800 },
      }}
    >
      {children}
    </MantineAvatar>
  )
}

export function Avatar({ user }: { user: { id: number; name: string } }) {
  const initials = user.name
    .split(' ')
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
  return (
    <Tile id={user.id} radius="50%">
      {initials}
    </Tile>
  )
}

export function ProjectIcon({ project }: { project: { id: number; key: string } }) {
  return (
    <Tile id={project.id} radius={6}>
      {project.key[0]}
    </Tile>
  )
}

export function Assignee({ user }: { user: Issue['assignee'] }) {
  return user ? (
    <Group component="span" display="inline-flex">
      <Avatar user={user} />
      {user.name}
    </Group>
  ) : (
    <Group component="span" display="inline-flex" c="dimmed">
      <Text span aria-hidden="true" w={26} h={26} bd="1px dashed var(--muted)" style={{ borderRadius: '50%' }} />
      Unassigned
    </Group>
  )
}

// "WEB" or "WEB-12".
export function IssueKey({ children, block }: { children: React.ReactNode; block?: boolean }) {
  return (
    <Text span display={block ? 'block' : undefined} ff="monospace" fz={12} fw={600} c="dimmed" style={{ whiteSpace: 'nowrap' }}>
      {children}
    </Text>
  )
}
