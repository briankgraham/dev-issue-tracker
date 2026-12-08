import { Button, Group, Stack } from '@mantine/core'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '@/services/api'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import { SaveButton } from '@/components/forms/forms'

type Props = { projectKey: string; number: string; archived: boolean }

// Delete (with a second press) or Unarchive, for admins.
export default function ArchiveControls({ projectKey, number, archived }: Props) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  // The pressed button goes away, so its replacement takes the focus.
  const [acted, setActed] = useState(false)
  const opener = useReturnFocus(confirming)
  const path = `/projects/${projectKey}/issues/${number}`

  const change = useMutation({
    mutationFn: () => (archived ? api(`${path}/unarchive`, undefined, 'POST') : api(path, undefined, 'DELETE')),
    onSuccess: async () => {
      setActed(true)
      // The issue, its history and every list.
      await queryClient.invalidateQueries({ queryKey: ['projects', projectKey, 'issues'] })
      setConfirming(false)
    },
  })
  const run = () => !change.isPending && change.mutate()

  return (
    <Stack align="flex-start">
      {archived ? (
        <SaveButton key="unarchive" type="button" autoFocus={acted} pending={change.isPending} onClick={run}>
          Unarchive
        </SaveButton>
      ) : confirming ? (
        <Group role="group" aria-label="Delete issue">
          <span>Delete this issue? It moves to Archived, where it can be brought back.</span>
          <SaveButton type="button" color="red" pending={change.isPending} onClick={run}>
            Delete issue
          </SaveButton>
          {/* Focused first, so pressing Enter twice does not delete. */}
          <Button
            type="button"
            variant="default"
            autoFocus
            onClick={() => {
              if (change.isPending) return
              change.reset()
              setConfirming(false)
            }}
          >
            Cancel
          </Button>
        </Group>
      ) : (
        <Button
          key="delete"
          ref={opener}
          type="button"
          variant="outline"
          color="red.4" // a bare "red" outline is almost white in dark mode
          autoFocus={acted}
          onClick={() => {
            change.reset()
            setConfirming(true)
          }}
        >
          Delete
        </Button>
      )}
      <ErrorMessage error={change.error} />
    </Stack>
  )
}
