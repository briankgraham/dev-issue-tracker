import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, type Comment } from './api'
import { Avatar } from './Badges'
import ErrorMessage from './ErrorMessage'

export default function Comments({ projectKey, number }: { projectKey: string; number: string }) {
  const queryClient = useQueryClient()
  const queryKey = ['projects', projectKey, 'issues', number, 'comments']
  const path = `/projects/${projectKey}/issues/${number}/comments`
  const [draft, setDraft] = useState('')

  const comments = useQuery({ queryKey, queryFn: () => api<{ comments: Comment[] }>(path) })
  const post = useMutation({
    mutationFn: () => api(path, { body: draft }),
    onSuccess: async () => {
      // A first load still in flight would otherwise be reused, and it may
      // have been answered before this comment was saved.
      await queryClient.cancelQueries({ queryKey })
      await queryClient.invalidateQueries({ queryKey })
      // Cleared last, so the text is not gone before the comment shows up.
      setDraft('')
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    post.mutate()
  }

  const list = comments.data?.comments

  return (
    <section aria-labelledby="comments-heading" className="comments-section">
      <h2 id="comments-heading">Comments</h2>
      <ErrorMessage error={comments.error} />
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
        <label>
          Add a comment
          {/* Read-only while posting: anything typed then would be cleared. */}
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} readOnly={post.isPending} rows={4} />
        </label>
        <ErrorMessage error={post.error} />
        <div className="actions">
          <button disabled={post.isPending}>Comment</button>
        </div>
      </form>
    </section>
  )
}
