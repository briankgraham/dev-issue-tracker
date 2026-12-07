import { useQuery } from '@tanstack/react-query'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import { api, getUserId, setUserId, type User } from './services/api'
import { Avatar } from './components/Badges'
import { CurrentUser } from './context/currentUser'
import ErrorMessage from './components/ErrorMessage'
import IssuePage from './pages/IssuePage'
import PageHeading from './components/PageHeading'
import ProjectPage from './pages/ProjectPage'
import ProjectsPage from './pages/ProjectsPage'
import { SeenPath } from './context/seenPath'
import Sidebar from './components/Sidebar'
import UsersPage from './pages/UsersPage'

export default function App() {
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<{ users: User[] }>('/users') })
  const [chosenId, setChosenId] = useState(getUserId)
  // Starts as the page first loaded, so that one does not take focus.
  const { pathname } = useLocation()
  const seenPath = useRef({ path: pathname, due: false })
  // A layout effect, so it has run before the heading's own effect reads it.
  useLayoutEffect(() => {
    if (seenPath.current.path !== pathname) seenPath.current = { path: pathname, due: true }
  }, [pathname])
  const main = useRef<HTMLElement>(null)

  const list = users.data?.users
  // Fall back to the first user if none is stored or the stored one is gone.
  const current = list?.find((user) => user.id === chosenId) ?? list?.[0]
  // Stored during render so the pages below send the header on their first request.
  if (current) setUserId(current.id)

  return (
    <SeenPath value={seenPath}>
      {/* The first stop for the Tab key. Handled here, so the URL keeps no "#main". */}
      <a
        href="#main"
        className="skip"
        onClick={(event) => {
          event.preventDefault()
          main.current?.focus()
        }}
      >
        Skip to content
      </a>
      <header className="topbar">
        <Link to="/" className="brand">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
            <rect x="2" y="2" width="20" height="20" rx="6" />
            <path d="M7 12.5l3.2 3.2L17 9" />
          </svg>
          Issue Tracker
        </Link>
        {current && (
          <div className="viewer">
            <label>
              Viewing as
              <select value={current.id} onChange={(event) => setChosenId(Number(event.target.value))}>
                {list?.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} ({user.role})
                  </option>
                ))}
              </select>
            </label>
            <Avatar user={current} />
          </div>
        )}
      </header>
      <div className="layout">
        {/* Only once there is a user: its request needs the identity header. */}
        {current && <Sidebar canManageUsers={current.permissions.includes('manage_users')} />}
        <main id="main" ref={main} tabIndex={-1}>
        <ErrorMessage error={users.error} onRetry={() => users.refetch()} />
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
              <Route path="/admin/users" element={<UsersPage currentId={current.id} />} />
              <Route path="*" element={<PageHeading title="Page not found" />} />
            </Routes>
          </CurrentUser>
        )}
        </main>
      </div>
    </SeenPath>
  )
}
