import { NativeSelect } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import { api, getUserId, setUserId, type User } from '@/services/api'
import { Avatar } from '@/components/Badges/Badges'
import { CurrentUser } from '@/context/currentUser'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import IssuePage from '@/pages/IssuePage/IssuePage'
import PageHeading from '@/components/PageHeading/PageHeading'
import ProjectPage from '@/pages/ProjectPage/ProjectPage'
import ProjectsPage from '@/pages/ProjectsPage/ProjectsPage'
import SearchBox from './SearchBox/SearchBox'
import SearchPage from '@/pages/SearchPage/SearchPage'
import { SeenPath } from '@/context/seenPath'
import classes from './App.module.css'
import Sidebar from './Sidebar/Sidebar'
import UsersPage from '@/pages/UsersPage/UsersPage'
import Loading from '@/components/Loading/Loading'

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
        className={classes.skip}
        onClick={(event) => {
          event.preventDefault()
          main.current?.focus()
        }}
      >
        Skip to content
      </a>
      <header className={classes.topbar}>
        <Link to="/" className={classes.brand}>
          {/* A bug on a tile. */}
          <svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="8" fill="var(--brand)" />
            <path
              fill="none"
              stroke="#fff"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12.5 12a3.5 3.5 0 0 1 7 0M11 13h10v5a5 5 0 0 1-10 0zM16 14v9M11 16H7.5M21 16h3.5M11.5 20.5L8.5 23M20.5 20.5l3 2.5M12.5 10l-2-2M19.5 10l2-2" />
          </svg>
          DevTrack
        </Link>
        {/* True while identity is mocked; remove it with the "Viewing as" list. */}
        <span className={classes.workspace}>Demo workspace</span>
        {/* Like the sidebar, only once there is a user to send. */}
        {current && <SearchBox />}
        {current && (
          <div className={classes.viewer}>
            <label htmlFor="viewer">Viewing as</label>
            <NativeSelect id="viewer" value={current.id} onChange={(event) => setChosenId(Number(event.target.value))}>
              {list?.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.role})
                </option>
              ))}
            </NativeSelect>
            <Avatar user={current} />
          </div>
        )}
      </header>
      <div className={classes.layout}>
        {/* Only once there is a user: its request needs the identity header. */}
        {current && <Sidebar canManageUsers={current.permissions.includes('manage_users')} />}
        <main id="main" ref={main} tabIndex={-1} className={classes.main}>
        <ErrorMessage error={users.error} onRetry={() => users.refetch()} />
        {users.isPending && <Loading />}
        {list?.length === 0 && <p>No users yet. Run the database seeds.</p>}
        {current && (
          <CurrentUser value={current}>
            {/* Keyed so switching user starts the page afresh: a draft typed as one
                person must not be sent as another. */}
            <Routes key={current.id}>
              <Route path="/" element={<ProjectsPage />} />
              <Route path="/projects/:key" element={<ProjectPage />} />
              <Route path="/projects/:key/issues/:number" element={<IssuePage />} />
              <Route path="/search" element={<SearchPage />} />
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
