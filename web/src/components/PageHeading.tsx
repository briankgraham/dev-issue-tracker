import { useContext, useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { SeenPath } from '../context/seenPath'

// The <h1> of a page. It names the browser tab, and takes focus on arriving somewhere new,
// as a full page load would. Not on first load, a filter or page change, or a user switch.
export default function PageHeading({ title, children = title }: { title: string; children?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const { pathname } = useLocation()
  const seenRef = useContext(SeenPath)

  useEffect(() => {
    document.title = `${title} · Issue Tracker`
  }, [title])

  useEffect(() => {
    if (!seenRef.current.due) return
    seenRef.current.due = false
    ref.current?.focus()
  }, [pathname, seenRef])

  return (
    <h1 ref={ref} tabIndex={-1}>
      {children}
    </h1>
  )
}
