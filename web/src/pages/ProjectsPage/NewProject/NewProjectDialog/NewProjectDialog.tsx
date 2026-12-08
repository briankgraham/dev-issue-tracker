import { Button, Group, Modal, TextInput } from '@mantine/core'
import { useMounted } from '@mantine/hooks'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, type Project } from '@/services/api'
import { FormError, SaveButton } from '@/components/forms/forms'
import { fieldError } from '@/utils/fieldError'
import classes from '@/components/forms/forms.module.css'
import { refused } from '@/utils/refused'

type DialogProps = { opened: boolean; projects: Project[]; onClose: () => void; onCreated: (project: Project) => void }

// Loaded on the first press (see NewProject), so import it nowhere else: a plain import
// would put it back in the main script.
export default function NewProjectDialog({ opened, projects, onClose, onCreated }: DialogProps) {
  const [saving, setSaving] = useState(false)
  // Closed for its first render: Modal notes where focus goes back to only when it
  // changes to open, not when it starts that way.
  const mounted = useMounted()

  return (
    // The dialog traps Tab, closes on Escape and gives focus back to the button. Not while
    // saving: closing then would hide whether it worked.
    <Modal
      opened={mounted && opened}
      onClose={onClose}
      title="New project"
      closeOnEscape={!saving}
      closeOnClickOutside={!saving}
      closeButtonProps={{ 'aria-label': 'Close', disabled: saving }}
    >
      <NewProjectForm projects={projects} onSaving={setSaving} onCancel={onClose} onCreated={onCreated} />
    </Modal>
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
