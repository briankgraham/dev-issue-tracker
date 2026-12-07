import { NavLink } from 'react-router'
import { ProjectIcon } from './Badges'
import { useProjects } from './useProjects'

export default function Sidebar() {
  const projects = useProjects()

  return (
    <nav aria-label="Projects" className="sidebar">
      <h2>Projects</h2>
      {/* No alert here: the page beside it reports errors, and one is enough. */}
      {projects.error && !projects.data && <p className="muted">Couldn't load projects.</p>}
      {projects.data?.projects.map((project) => (
        <NavLink key={project.id} to={`/projects/${project.key}`}>
          <ProjectIcon project={project} />
          {project.name}
        </NavLink>
      ))}
    </nav>
  )
}
