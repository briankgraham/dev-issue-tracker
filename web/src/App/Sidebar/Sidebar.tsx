import { Text } from '@mantine/core'
import { NavLink } from 'react-router'
import { ProjectIcon } from '@/components/Badges/Badges'
import BlockedButton from '@/components/BlockedButton/BlockedButton'
import { useProjects } from '@/hooks/useProjects'
import Loading from '@/components/Loading/Loading'
import classes from './Sidebar.module.css'

export default function Sidebar({ canManageUsers }: { canManageUsers: boolean }) {
  const projects = useProjects()

  return (
    <div className={classes.sidebar}>
      <nav aria-label="Projects">
        <h2>Projects</h2>
        {projects.isPending && <Loading label="Loading projects…" />}
        {/* No alert here: the page beside it reports errors, and one is enough. */}
        {projects.error && !projects.data && (
          <Text component="p" c="dimmed">
            Couldn't load projects.
          </Text>
        )}
        {projects.data?.projects.map((project) => (
          <NavLink key={project.id} to={`/projects/${project.key}`}>
            <ProjectIcon project={project} />
            {project.name}
          </NavLink>
        ))}
      </nav>
      <nav aria-label="Admin">
        <h2>Admin</h2>
        {canManageUsers ? (
          <NavLink to="/admin/users">Users</NavLink>
        ) : (
          <BlockedButton label="Users" reason="Only admins can manage users." />
        )}
      </nav>
    </div>
  )
}
