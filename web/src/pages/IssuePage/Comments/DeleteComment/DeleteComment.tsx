import { Button, Group, Stack } from '@mantine/core'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { api, ApiError, type Comment } from '@/services/api'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import { SaveButton } from '@/components/forms/forms'
import { useReturnFocus } from '@/hooks/useReturnFocus'

type Props = {
  // What the first button is called by screen readers: which comment it deletes.
  name: string
  path: string
  id: number
  queryKey: string[]
  onStart: () => void
  onDeleted: (hadFocus: boolean) => void
}

// Deleting cannot be undone, so it takes a second press. Asked in the page:
// window.confirm cannot be styled and freezes the tab.
export default function DeleteComment({ name, path, id, queryKey, onStart, onDeleted }: Props) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const opener = useReturnFocus(confirming)
  const box = useRef<HTMLDivElement>(null)

  const remove = useMutation({
    mutationFn: () =>
      api(path, undefined, 'DELETE').catch((error) => {
        // Someone else deleted it first: the result is the one asked for.
        if (!(error instanceof ApiError && error.status === 404)) throw error
      }),
    onSuccess: async () => {
      const hadFocus = !!box.current?.contains(document.activeElement)
      // A load still in flight could put the comment back.
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData<{ comments: Comment[] }>(queryKey, (data) =>
        data && { comments: data.comments.filter((comment) => comment.id !== id) },
      )
      onDeleted(hadFocus)
    },
  })

  return (
    <Stack ref={box} gap={8} mt={6} align="flex-start">
      {confirming ? (
        <Group role="group" aria-label={name}>
          <span>Delete this comment? This can't be undone.</span>
          <SaveButton
            type="button"
            color="red"
            size="compact-xs"
            pending={remove.isPending}
            onClick={() => !remove.isPending && remove.mutate()}
          >
            Delete comment
          </SaveButton>
          {/* Focused first, so pressing Enter twice does not delete. */}
          <Button
            type="button"
            variant="default"
            size="compact-xs"
            autoFocus
            onClick={() => {
              if (remove.isPending) return
              remove.reset()
              setConfirming(false)
            }}
          >
            Cancel
          </Button>
        </Group>
      ) : (
        <Button
          ref={opener}
          type="button"
          variant="outline"
          color="red.4" // a bare "red" outline is almost white in dark mode
          size="compact-xs"
          aria-label={name}
          onClick={() => {
            onStart()
            setConfirming(true)
          }}
        >
          Delete
        </Button>
      )}
      <ErrorMessage error={remove.error} />
    </Stack>
  )
}
