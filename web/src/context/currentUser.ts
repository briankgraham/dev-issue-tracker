import { createContext, useContext } from 'react'
import type { Permission, User } from '../services/api'

export const CurrentUser = createContext<User | null>(null)

// Only decides what to show. The API makes the real check.
export function useCan(permission: Permission) {
  return useContext(CurrentUser)?.permissions.includes(permission) ?? false
}
