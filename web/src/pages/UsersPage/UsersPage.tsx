import { Group, NativeSelect, Paper, Stack, Table, Text } from '@mantine/core'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { api, ApiError, type User } from '@/services/api'
import { Avatar } from '@/components/Badges/Badges'
import { useCan } from '@/context/currentUser'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import { Notice, SaveButton } from '@/components/forms/forms'
import PageHeading from '@/components/PageHeading/PageHeading'
import classes from './UsersPage.module.css'

const label = (role: string) => role.charAt(0).toUpperCase() + role.slice(1)

export default function UsersPage({ currentId }: { currentId: number }) {
  const canManage = useCan('manage_users')
  // The same query as the "Viewing as" list, so both change together.
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<{ users: User[] }>('/users') })

  return (
    <>
      <PageHeading title="Users" />
      {!canManage ? (
        <Paper component="p" p={28} c="dimmed" ta="center">
          Only admins can manage users.
        </Paper>
      ) : (
        <Paper p={0} className={classes.card}>
          {/* Roles spelled out: the narrow layout changes `display`, which can drop them. */}
          <Table role="table" horizontalSpacing={16} verticalSpacing={12} borderColor="var(--line)" highlightOnHover highlightOnHoverColor="var(--raised)">
            <Table.Thead role="rowgroup">
              <Table.Tr role="row">
                <Table.Th role="columnheader">Name</Table.Th>
                <Table.Th role="columnheader">Email</Table.Th>
                <Table.Th role="columnheader">Role</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody role="rowgroup">
              {users.data?.users.map((user) => (
                <UserRow key={user.id} user={user} isSelf={user.id === currentId} />
              ))}
            </Table.Tbody>
          </Table>
        </Paper>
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
    <Table.Tr role="row">
      <Table.Td role="cell" className={classes.name}>
        <Group component="span" display="inline-flex">
          <Avatar user={user} />
          {user.name}
          {isSelf && (
            <Text span c="dimmed">
              (you)
            </Text>
          )}
        </Group>
      </Table.Td>
      <Table.Td role="cell">{user.email}</Table.Td>
      <Table.Td role="cell">
        <Stack gap={8} align="flex-start">
          {user.assignable_roles.length < 2 ? (
            <>
              {label(user.role)}
              <Text component="p" c="dimmed">
                The only admin. Make someone else an admin to change this.
              </Text>
            </>
          ) : (
            <Group>
              <NativeSelect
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
              </NativeSelect>
              {role !== user.role && (
                <SaveButton ref={update} type="button" pending={save.isPending} onClick={() => !save.isPending && save.mutate(role)}>
                  Update
                </SaveButton>
              )}
            </Group>
          )}
          <ErrorMessage error={save.error} />
          <Notice>{notice}</Notice>
        </Stack>
      </Table.Td>
    </Table.Tr>
  )
}
