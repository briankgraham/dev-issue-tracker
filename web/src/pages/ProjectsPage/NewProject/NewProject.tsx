import { Button } from '@mantine/core'
import { lazy, startTransition, Suspense, useState } from 'react'
import { Link } from 'react-router'
import type { Project } from '@/services/api'
import BlockedButton from '@/components/BlockedButton/BlockedButton'
import { useCan } from '@/context/currentUser'
import { Notice } from '@/components/forms/forms'
import LoadBoundary from './LoadBoundary/LoadBoundary'

// Its own file in the build, fetched on the first press: few people open it.
const NewProjectDialog = lazy(() => import('./NewProjectDialog/NewProjectDialog'))

const PLUS = <span aria-hidden="true">+&nbsp;</span>

// The "+ New project" button, the dialog it opens, and what was last created.
export default function NewProject({ projects }: { projects: Project[] }) {
  const canManage = useCan('manage_projects')
  const [open, setOpen] = useState(false)
  // Stays true once pressed, so the closed dialog is still there to hand focus back.
  const [wanted, setWanted] = useState(false)
  const [created, setCreated] = useState<Project>()

  if (!canManage) {
    return <BlockedButton label={<>{PLUS}New project</>} reason="Only admins can create projects." />
  }

  const close = () => setOpen(false)

  // One element: the page's heading row spreads its children apart, so a second one
  // appearing would push the button along.
  return (
    <div>
      <Button
        type="button"
        onClick={() => {
          setCreated(undefined)
          // A transition: React leaves the page as it is until the dialog's file has arrived,
          // instead of showing the fallback below.
          startTransition(() => {
            setWanted(true)
            setOpen(true)
          })
        }}
      >
        {PLUS}New project
      </Button>
      <Notice>
        {created && (
          <>
            Created <Link to={`/projects/${created.key}`}>{created.key} {created.name}</Link>
          </>
        )}
      </Notice>
      {/* The Suspense boundary is there before the press: only then can a transition hold it. */}
      <LoadBoundary>
        <Suspense fallback={null}>
          {wanted && (
            <NewProjectDialog
              opened={open}
              projects={projects}
              onClose={close}
              onCreated={(project) => {
                close()
                setCreated(project)
              }}
            />
          )}
        </Suspense>
      </LoadBoundary>
    </div>
  )
}
