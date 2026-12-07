import { createContext, type RefObject } from 'react'

// The current path, and whether its heading still has to take focus. A ref held by
// App, so it outlives page changes and records one even if you leave before it loads.
export type Arrival = { path: string; due: boolean }

export const SeenPath = createContext<RefObject<Arrival>>({ current: { path: '', due: false } })
