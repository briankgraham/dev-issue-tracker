import { Button, Group, Modal, TextInput } from '@mantine/core'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, type Project } from '@/services/api'
import BlockedButton from '@/components/BlockedButton/BlockedButton'
import { useCan } from '@/context/currentUser'
import { FormError, Notice, SaveButton } from '@/components/forms/forms'
import { fieldError } from '@/utils/fieldError'
import classes from '@/components/forms/forms.module.css'
import { refused } from '@/utils/refused'

const PLUS = <span aria-hidden="true">+&nbsp;</span>

// The "+ New project" button, the dialog it opens, and what was last created.
export default function NewProject({ projects }: { projects: Project[] }) {
  const canManage = useCan('manage_projects')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [created, setCreated] = useState<Project>()

  if (!canManage) {
    return <BlockedButton label={<>{PLUS}New project</>} reason="Only admins can create projects." />
  }

  const close = () => setOpen(false)

  return (
    <>
      <div>
        <Button
          type="button"
          onClick={() => {
            setCreated(undefined)
            setOpen(true)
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
      </div>
      {/* The dialog traps Tab, closes on Escape and gives focus back to the button. Not while
          saving: closing then would hide whether it worked. */}
      <Modal
        opened={open}
        onClose={close}
        title="New project"
        closeOnEscape={!saving}
        closeOnClickOutside={!saving}
        closeButtonProps={{ 'aria-label': 'Close', disabled: saving }}
      >
        <NewProjectForm
          projects={projects}
          onSaving={setSaving}
          onCancel={close}
          onCreated={(project) => {
            close()
            setCreated(project)
          }}
        />
      </Modal>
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

type Props = { projects: Project[]; onCreated: (project: Project) => void; onCancel: () => void; onSaving: (saving: boolean) => void }

function NewProjectForm({ projects, onCreated, onCancel, onSaving }: Props) {
  const queryClient = useQueryClient()
  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  // A field is checked once it has been typed in and left; tabbing past an empty one is not a mistake.
  const [typed, setTyped] = useState({ key: false, name: false })
  const [left, setLeft] = useState({ key: false, name: false })

  const create = useMutation({
    mutationFn: (fields: { key: string; name: string }) => api<{ project: Project }>('/projects', fields),
    // Not awaited: the project is saved, whether or not the list can be reloaded.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
    onSettled: () => onSaving(false),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    // A second submit would be refused as a duplicate key, hiding that the first worked.
    if (create.isPending) return
    onSaving(true)
    // Passed here, not to useMutation: this one is skipped if the form is gone by then.
    create.mutate({ key, name }, { onSuccess: ({ project }) => onCreated(project) })
  }

  const leave = (field: 'key' | 'name') => () => {
    if (typed[field]) setLeft((current) => ({ ...current, [field]: true }))
  }

  return (
    <form onSubmit={submit} className={classes.form}>
      <TextInput
        // Where the dialog puts the cursor; otherwise it would be on the close button.
        data-autofocus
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
      <Group>
        <SaveButton pending={create.isPending}>Create project</SaveButton>
        <Button type="button" variant="default" disabled={create.isPending} onClick={onCancel}>
          Cancel
        </Button>
      </Group>
    </form>
  )
}
