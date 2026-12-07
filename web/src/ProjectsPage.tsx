import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from './api'
import { ProjectIcon } from './Badges'
import BlockedButton from './BlockedButton'
import { useCan } from './currentUser'
import ErrorMessage from './ErrorMessage'
import { useProjects } from './useProjects'

export default function ProjectsPage() {
  const canManage = useCan('manage_projects')
  const projects = useProjects()

  return (
    <>
      <h1>Projects</h1>
      <ErrorMessage error={projects.error} />
      {projects.isPending && <p>Loading…</p>}
      <ul className="projects">
        {projects.data?.projects.map((project) => (
          <li key={project.id}>
            <Link to={`/projects/${project.key}`} className="card">
              <ProjectIcon project={project} />
              <span>
                <span className="issue-key">{project.key}</span>
                {project.name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {canManage ? (
        <NewProjectForm />
      ) : (
        <BlockedButton label="Create project" reason="Only admins can create projects." />
      )}
    </>
  )
}

function NewProjectForm() {
  const queryClient = useQueryClient()
  const [key, setKey] = useState('')
  const [name, setName] = useState('')

  const create = useMutation({
    mutationFn: () => api('/projects', { key, name }),
    onSuccess: () => {
      setKey('')
      setName('')
      return queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    create.mutate()
  }

  return (
    <form onSubmit={submit} className="card">
      <h2>New project</h2>
      <label>
        Key
        <input value={key} onChange={(e) => setKey(e.target.value.toUpperCase())} maxLength={10} />
      </label>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <ErrorMessage error={create.error} />
      <button disabled={create.isPending}>Create project</button>
    </form>
  )
}
