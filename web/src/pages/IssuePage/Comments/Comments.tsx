import { Box, Group, Paper, Textarea } from '@mantine/core'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { api, type Comment } from '@/services/api'
import { Avatar } from '@/components/Badges/Badges'
import BlockedButton from '@/components/BlockedButton/BlockedButton'
import { useCan } from '@/context/currentUser'
import DeleteComment from './DeleteComment/DeleteComment'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import { FormError, Notice, SaveButton } from '@/components/forms/forms'
import { fieldError } from '@/utils/fieldError'
import classes from '@/components/forms/forms.module.css'
import { refused } from '@/utils/refused'
import Loading from '@/components/Loading/Loading'
import { formatTime } from '@/pages/IssuePage/formatTime'
import styles from './Comments.module.css'

type Props = { projectKey: string; number: string; archived: boolean }

export default function Comments({ projectKey, number, archived }: Props) {
  const queryClient = useQueryClient()
  const queryKey = ['projects', projectKey, 'issues', number, 'comments']
  const path = `/projects/${projectKey}/issues/${number}/comments`
  const [draft, setDraft] = useState('')
  const [posted, setPosted] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const section = useRef<HTMLElement>(null)
  const canDelete = useCan('delete_comments')

  const comments = useQuery({ queryKey, queryFn: () => api<{ comments: Comment[] }>(path) })
  const post = useMutation({
    mutationFn: (body: string) => api(path, { body }),
    onSuccess: async () => {
      // A first load still in flight would otherwise be reused, and it may
      // have been answered before this comment was saved.
      await queryClient.cancelQueries({ queryKey })
      await queryClient.invalidateQueries({ queryKey })
      // Cleared last, so the text is not gone before the comment shows up.
      setDraft('')
      setPosted(true)
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (post.isPending) return
    setPosted(false)
    setDeleted(false)
    post.mutate(draft)
  }

  const list = comments.data?.comments

  return (
    <section ref={section} tabIndex={-1} aria-labelledby="comments-heading" className={styles.section}>
      <h2 id="comments-heading">Comments</h2>
      <ErrorMessage error={comments.error} onRetry={() => comments.refetch()} />
      {comments.isPending && <Loading label="Loading comments…" />}
      {list?.length === 0 && <p>No comments yet.</p>}
      <Notice>{deleted && 'Comment deleted.'}</Notice>
      <ol className={styles.comments}>
        {list?.map((comment) => {
          // With seconds, so two comments in one minute still have different button names.
          const name = `Delete comment by ${comment.user.name}, ${new Date(comment.created_at).toLocaleString()}`
          return (
            <li key={comment.id}>
              <Avatar user={comment.user} />
              <div>
                <strong>{comment.user.name}</strong>{' '}
                <time dateTime={comment.created_at}>{formatTime(comment.created_at)}</time>
                <Paper component="p" p={12} mt={6} style={{ whiteSpace: 'pre-wrap' }}>
                  {comment.body}
                </Paper>
                {archived ? null : canDelete ? (
                  <DeleteComment
                    name={name}
                    path={`${path}/${comment.id}`}
                    id={comment.id}
                    queryKey={queryKey}
                    onStart={() => {
                      setPosted(false)
                      setDeleted(false)
                    }}
                    onDeleted={(hadFocus) => {
                      setDeleted(true)
                      queryClient.invalidateQueries({ queryKey: ['projects', projectKey, 'issues', number, 'history'] })
                      // The button is gone with its comment.
                      if (hadFocus) section.current?.focus()
                    }}
                  />
                ) : (
                  <Box mt={6}>
                    <BlockedButton size="compact-xs" label="Delete" name={name} reason="Only admins can delete comments." />
                  </Box>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      {/* Hidden, not removed from state, so a draft is still there after unarchiving. */}
      {!archived && (
        <form onSubmit={submit} className={classes.form}>
          {/* Read-only while posting: anything typed then would be cleared. */}
          <Textarea
            label="Add a comment"
            {...fieldError('Comment', refused(post.error, 'body', post.variables === draft))}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            readOnly={post.isPending}
            rows={4}
          />
          <FormError error={post.error} fields={['body']} />
          <Group>
            <SaveButton pending={post.isPending}>Comment</SaveButton>
          </Group>
          <Notice>{posted && 'Comment posted.'}</Notice>
        </form>
      )}
    </section>
  )
}
