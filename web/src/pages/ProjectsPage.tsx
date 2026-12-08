import { Paper, TextInput } from '@mantine/core'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, type Project } from '../services/api'
import { IssueKey, ProjectIcon } from '../components/Badges'
import BlockedButton from '../components/BlockedButton'
import { useCan } from '../context/currentUser'
import ErrorMessage from '../components/ErrorMessage'
import { FormError, Notice, SaveButton } from '../components/forms'
import { fieldError } from '../utils/fieldError'
import classes from '../components/forms.module.css'
import PageHeading from '../components/PageHeading'
import { refused } from '../utils/refused'
import { useProjects } from '../hooks/useProjects'
import Loading from '../components/Loading'
import styles from './ProjectsPage.module.css'

export default function ProjectsPage() {
  const canManage = useCan('manage_projects')
  const projects = useProjects()

  return (
    <>
      <PageHeading title="Projects" />
      <ErrorMessage error={projects.error} onRetry={() => projects.refetch()} />
      {projects.isPending && <Loading />}
      <ul className={styles.projects}>
        {projects.data?.projects.map((project) => (
          <li key={project.id}>
            <Paper component={Link} to={`/projects/${project.key}`}>
              <ProjectIcon project={project} />
              <span>
                <IssueKey block>{project.key}</IssueKey>
                {project.name}
              </span>
            </Paper>
          </li>
        ))}
      </ul>
      {canManage ? (
        <NewProjectForm projects={projects.data?.projects ?? []} />
      ) : (
        <BlockedButton label="Create project" reason="Only admins can create projects." />
      )}
    </>
  )
}

const KEY_FORMAT = /^[A-Z][A-Z0-9]{1,9}$/

// A copy of the API's rules, for early warning only. The API decides on save.
function keyProblem(key: string, projects: Project[]) {
  if (!key) return "can't be blank"
  if (!KEY_FORMAT.test(key)) return 'must be 2-10 capital letters or digits, starting with a letter'
  if (projects.some((project) => project.key === key)) return 'has already been taken'
}

function nameProblem(name: string) {
  if (!name.trim()) return "can't be blank"
  // Spread to count characters as the API does; `length` counts an emoji as two.
  if ([...name.trim()].length > 100) return 'is too long (maximum is 100 characters)'
}

function NewProjectForm({ projects }: { projects: Project[] }) {
  const queryClient = useQueryClient()
  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  // A field is checked once it has been typed in and left; tabbing past an empty one is not a mistake.
  const [typed, setTyped] = useState({ key: false, name: false })
  const [left, setLeft] = useState({ key: false, name: false })
  const [created, setCreated] = useState<Project>()

  const create = useMutation({
    mutationFn: (fields: { key: string; name: string }) => api<{ project: Project }>('/projects', fields),
    onSuccess: ({ project }) => {
      setKey('')
      setName('')
      setTyped({ key: false, name: false })
      setLeft({ key: false, name: false })
      setCreated(project)
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (create.isPending) return
    setCreated(undefined)
    create.mutate({ key, name })
  }

  const leave = (field: 'key' | 'name') => () => {
    if (typed[field]) setLeft((current) => ({ ...current, [field]: true }))
  }

  return (
    <Paper component="form" onSubmit={submit} className={classes.form} maw={640}>
      <h2>New project</h2>
      <TextInput
        label="Key"
        wrapperProps={{ 'data-reserve': true }}
        {...fieldError(
          'Key',
          refused(create.error, 'key', create.variables?.key === key) ?? (left.key ? keyProblem(key, projects) : undefined),
        )}
        value={key}
        readOnly={create.isPending}
        onChange={(e) => {
          setKey(e.target.value.toUpperCase())
          setTyped((current) => ({ ...current, key: true }))
        }}
        onBlur={leave('key')}
        maxLength={10}
      />
      <TextInput
        label="Name"
        wrapperProps={{ 'data-reserve': true }}
        {...fieldError(
          'Name',
          refused(create.error, 'name', create.variables?.name === name) ?? (left.name ? nameProblem(name) : undefined),
        )}
        value={name}
        readOnly={create.isPending}
        onChange={(e) => {
          setName(e.target.value)
          setTyped((current) => ({ ...current, name: true }))
        }}
        onBlur={leave('name')}
      />
      <FormError error={create.error} fields={['key', 'name']} />
      <SaveButton pending={create.isPending}>Create project</SaveButton>
      <Notice>
        {created && (
          <>
            Created <Link to={`/projects/${created.key}`}>{created.key} {created.name}</Link>
          </>
        )}
      </Notice>
    </Paper>
  )
}
