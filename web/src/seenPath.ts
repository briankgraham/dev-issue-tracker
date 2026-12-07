import { createContext, type RefObject } from 'react'

// The path whose heading was last handled. A ref held by App, so it outlives page changes.
export const SeenPath = createContext<RefObject<string>>({ current: '' })
