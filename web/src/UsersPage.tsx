import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { api, ApiError, type User } from './api'
import { Avatar } from './Badges'
import { useCan } from './currentUser'
import ErrorMessage from './ErrorMessage'
import { Notice, SaveButton } from './forms'
import PageHeading from './PageHeading'

const label = (role: string) => role.charAt(0).toUpperCase() + role.slice(1)

export default function UsersPage({ currentId }: { currentId: number }) {
  const canManage = useCan('manage_users')
  // The same query as the "Viewing as" list, so both change together.
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<{ users: User[] }>('/users') })

  return (
    <>
      <PageHeading title="Users" />
      <ErrorMessage error={users.error} onRetry={() => users.refetch()} />
      {!canManage ? (
        <p className="card empty">Only admins can manage users.</p>
      ) : (
        <div className="card table-card">
          {/* Roles spelled out: the narrow layout changes `display`, which can drop them. */}
          <table role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader">Name</th>
                <th role="columnheader">Email</th>
                <th role="columnheader">Role</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {users.data?.users.map((user) => (
                <UserRow key={user.id} user={user} isSelf={user.id === currentId} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function UserRow({ user, isSelf }: { user: User; isSelf: boolean }) {
  const queryClient = useQueryClient()
  const select = useRef<HTMLSelectElement>(null)
  const update = useRef<HTMLButtonElement>(null)
  const [choice, setChoice] = useState<string>()
  const [notice, setNotice] = useState('')
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['users'] })

  const save = useMutation({
    mutationFn: (role: string) => api(`/users/${user.id}`, { role }, 'PATCH'),
    onSuccess: async (_data, role) => {
      const hadFocus = document.activeElement === update.current
      await refresh()
      setChoice(undefined)
      setNotice(`${user.name} is now ${label(role)}.`)
      // The button is going. After demoting yourself the whole table is gone too.
      if (hadFocus) (select.current ?? document.getElementById('main'))?.focus()
    },
    onError: async (error) => {
      // Refused: what this page offered was out of date.
      if (!(error instanceof ApiError && error.status < 500)) return
      await refresh()
      setChoice(undefined)
    },
  })

  // A choice that stopped being allowed since it was picked is dropped.
  const role = choice && user.assignable_roles.includes(choice) ? choice : user.role

  return (
    <tr role="row">
      <td role="cell" className="title">
        <span className="inline">
          <Avatar user={user} />
          {user.name}
          {isSelf && <span className="muted">(you)</span>}
        </span>
      </td>
      <td role="cell">{user.email}</td>
      <td role="cell">
        {user.assignable_roles.length < 2 ? (
          <>
            {label(user.role)}
            <p className="muted">The only admin. Make someone else an admin to change this.</p>
          </>
        ) : (
          <div className="status-control">
            <select
              ref={select}
              aria-label={`Role of ${user.name}`}
              value={role}
              onChange={(event) => {
                if (save.isPending) return
                save.reset()
                setNotice('')
                setChoice(event.target.value)
              }}
            >
              {user.assignable_roles.map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </select>
            {role !== user.role && (
              <SaveButton ref={update} type="button" pending={save.isPending} onClick={() => !save.isPending && save.mutate(role)}>
                Update
              </SaveButton>
            )}
          </div>
        )}
        <ErrorMessage error={save.error} />
        <Notice>{notice}</Notice>
      </td>
    </tr>
  )
}
