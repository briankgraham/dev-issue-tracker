import { Group, NativeSelect, Stack, Text } from '@mantine/core'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { api, isConflict, STATUS_LABELS, STATUSES, type Issue } from '@/services/api'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import { Notice, SaveButton } from '@/components/forms/forms'
import { useSavedIssue } from '@/pages/IssuePage/useSavedIssue'

type Choice = { status: Issue['status']; version: number }

// Changes the status without opening the edit form.
export default function StatusControl({ projectKey, number, issue }: { projectKey: string; number: string; issue: Issue }) {
  const queryClient = useQueryClient()
  const showSaved = useSavedIssue(projectKey, number)
  const select = useRef<HTMLSelectElement>(null)
  const update = useRef<HTMLButtonElement>(null)
  // The Update button is about to go, and would take keyboard focus with it.
  // Someone who has moved on while it saved keeps their place.
  const keepFocus = () => {
    if (document.activeElement === update.current || document.activeElement === document.body) select.current?.focus()
  }
  // With the version on screen when it was picked, so a change made since is not overwritten.
  const [choice, setChoice] = useState<Choice | null>(null)
  const [notice, setNotice] = useState('')

  const save = useMutation({
    // Lets the page hold the Edit button while this is saving.
    mutationKey: ['status', projectKey, number],
    mutationFn: ({ status, version }: Choice) =>
      api<{ issue: Issue }>(
        `/projects/${projectKey}/issues/${issue.number}`,
        { status, lock_version: version },
        'PATCH',
      ),
    onSuccess: async (data, { status }) => {
      await showSaved(data)
      keepFocus()
      setChoice(null)
      setNotice(`Status changed to ${STATUS_LABELS[status]}.`)
    },
    onError: async (error) => {
      if (!isConflict(error)) return
      await queryClient.invalidateQueries({ queryKey: ['projects', projectKey, 'issues'] })
      keepFocus()
      setChoice(null)
    },
  })

  const status = choice?.status ?? issue.status

  return (
    <Stack gap={8}>
      {/* Saved by a button, not on change: arrow keys can change a closed select. */}
      <Group>
        <NativeSelect
          ref={select}
          aria-label="Status"
          value={status}
          onChange={(e) => {
            if (save.isPending) return
            save.reset()
            setNotice('')
            setChoice({ status: e.target.value as Issue['status'], version: issue.lock_version })
          }}
        >
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </NativeSelect>
        {choice && status !== issue.status && (
          <SaveButton ref={update} type="button" pending={save.isPending} onClick={() => !save.isPending && save.mutate(choice)}>
            Update
          </SaveButton>
        )}
      </Group>
      <ErrorMessage error={save.error} />
      {isConflict(save.error) && <Text component="p" c="dimmed">
          The latest is shown. Choose again if you still want to.
        </Text>}
      <Notice>{notice}</Notice>
    </Stack>
  )
}
