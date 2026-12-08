import { Paper, Text } from '@mantine/core'
import { Link } from 'react-router'
import { IssueKey, ProjectIcon } from '@/components/Badges/Badges'
import { STATUS_LABELS, type ProjectSummary } from '@/services/api'
import { listSearch } from '@/utils/listSearch'
import classes from './ProjectCards.module.css'

// As on a project's own summary: canceled is neither work to do nor work done.
const SHOWN = ['open', 'in_progress', 'done'] as const

export default function ProjectCards({ projects }: { projects: ProjectSummary[] }) {
  return (
    // The role is repeated because Safari drops it from a list without bullets.
    <ul role="list" aria-label="All projects" className={classes.grid}>
      {projects.map((project) => {
        const total = Object.values(project.counts).reduce((sum, count) => sum + count, 0)
        return (
          <Paper component="li" key={project.id} className={classes.card}>
            {/* Covers the whole card; the counts sit above it. A link cannot hold links. */}
            <Link to={`/projects/${project.key}`} className={classes.title}>
              <ProjectIcon project={project} />
              <span>
                <IssueKey block>{project.key}</IssueKey>
                {project.name}
              </span>
            </Link>
            <div className={classes.counts}>
              {SHOWN.map((status) => (
                <Link
                  key={status}
                  to={{ pathname: `/projects/${project.key}`, search: listSearch(status) }}
                  // "Open 4" alone is the same on every card.
                  aria-label={`${STATUS_LABELS[status]} ${project.counts[status]} in ${project.name}`}
                >
                  <span>{STATUS_LABELS[status]}</span>
                  <span className={classes.count}>{project.counts[status]}</span>
                </Link>
              ))}
            </div>
            <Text c="dimmed" fz={12}>
              {total === 0 ? 'No issues yet' : `${total} ${total === 1 ? 'issue' : 'issues'} in all`}
            </Text>
          </Paper>
        )
      })}
    </ul>
  )
}
