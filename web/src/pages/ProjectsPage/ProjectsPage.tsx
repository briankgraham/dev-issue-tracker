import { Text } from '@mantine/core'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import Loading from '@/components/Loading/Loading'
import NewProject from './NewProject/NewProject'
import ProjectCards from './ProjectCards/ProjectCards'
import PageHeading from '@/components/PageHeading/PageHeading'
import { useProjects } from '@/hooks/useProjects'
import classes from './ProjectsPage.module.css'

export default function ProjectsPage() {
  const projects = useProjects()
  const list = projects.data?.projects

  return (
    <>
      <div className={classes.header}>
        <PageHeading title="Projects" />
        <NewProject projects={list ?? []} />
      </div>
      <ErrorMessage error={projects.error} onRetry={() => projects.refetch()} />
      {projects.isPending && <Loading />}
      {list?.length === 0 && <Text c="dimmed">No projects yet.</Text>}
      {!!list?.length && <ProjectCards projects={list} />}
    </>
  )
}
