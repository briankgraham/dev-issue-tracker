import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, type Comment } from './api'
import { Avatar } from './Badges'
import ErrorMessage from './ErrorMessage'
import { Field, FormError, Notice, SaveButton } from './forms'
import { refused } from './refused'

export default function Comments({ projectKey, number }: { projectKey: string; number: string }) {
  const queryClient = useQueryClient()
  const queryKey = ['projects', projectKey, 'issues', number, 'comments']
  const path = `/projects/${projectKey}/issues/${number}/comments`
  const [draft, setDraft] = useState('')
  const [posted, setPosted] = useState(false)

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
    post.mutate(draft)
  }

  const list = comments.data?.comments

  return (
    <section tabIndex={-1} aria-labelledby="comments-heading" className="comments-section">
      <h2 id="comments-heading">Comments</h2>
      <ErrorMessage error={comments.error} onRetry={() => comments.refetch()} />
      {comments.isPending && <p>Loading comments…</p>}
      {list?.length === 0 && <p>No comments yet.</p>}
      <ol className="comments">
        {list?.map((comment) => (
          <li key={comment.id}>
            <Avatar user={comment.user} />
            <div>
              <strong>{comment.user.name}</strong>{' '}
              <time dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleString()}</time>
              <p className="description card">{comment.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <form onSubmit={submit}>
        <Field label="Add a comment" name="Comment" error={refused(post.error, 'body', post.variables === draft)}>
          {(described) => (
            // Read-only while posting: anything typed then would be cleared.
            <textarea
              {...described}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              readOnly={post.isPending}
              rows={4}
            />
          )}
        </Field>
        <FormError error={post.error} fields={['body']} />
        <div className="actions">
          <SaveButton pending={post.isPending}>Comment</SaveButton>
        </div>
        <Notice>{posted && 'Comment posted.'}</Notice>
      </form>
    </section>
  )
}
