import { useEffect, useState } from 'react'

type Health = 'checking' | 'ok' | 'down'

export default function App() {
  const [health, setHealth] = useState<Health>('checking')

  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/health', { signal: controller.signal })
      .then((response) => setHealth(response.ok ? 'ok' : 'down'))
      .catch(() => {
        if (!controller.signal.aborted) setHealth('down')
      })

    return () => controller.abort()
  }, [])

  return (
    <main>
      <h1>Issue Tracker</h1>
      <p role="status">API and database: {health}</p>
    </main>
  )
}
