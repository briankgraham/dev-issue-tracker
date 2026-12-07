import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Route, Routes } from 'react-router'
import { api, getUserId, setUserId, type User } from './api'
import { CurrentUser } from './currentUser'
import ErrorMessage from './ErrorMessage'
import IssuePage from './IssuePage'
import ProjectPage from './ProjectPage'
import ProjectsPage from './ProjectsPage'

export default function App() {
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<{ users: User[] }>('/users') })
  const [chosenId, setChosenId] = useState(getUserId)

  const list = users.data?.users
  // Fall back to the first user if none is stored or the stored one is gone.
  const current = list?.find((user) => user.id === chosenId) ?? list?.[0]
  // Stored during render so the pages below send the header on their first request.
  if (current) setUserId(current.id)

  return (
    <>
      <header>
        <Link to="/">Issue Tracker</Link>
        {current && (
          <label>
            Viewing as{' '}
            <select value={current.id} onChange={(event) => setChosenId(Number(event.target.value))}>
              {list?.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.role})
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      <main>
        <ErrorMessage error={users.error} />
        {users.isPending && <p>Loading…</p>}
        {list?.length === 0 && <p>No users yet. Run the database seeds.</p>}
        {current && (
          <CurrentUser value={current}>
            {/* Keyed so switching user starts the page afresh: a draft typed as one
                person must not be sent as another. */}
            <Routes key={current.id}>
              <Route path="/" element={<ProjectsPage />} />
              <Route path="/projects/:key" element={<ProjectPage />} />
              <Route path="/projects/:key/issues/:number" element={<IssuePage />} />
              <Route path="*" element={<p>Page not found.</p>} />
            </Routes>
          </CurrentUser>
        )}
      </main>
    </>
  )
}
