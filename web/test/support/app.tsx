import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../../src/App'

export const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status })

// The whole app at one URL. The client is returned so a test can force a refetch.
export function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

export const link = (name: string) => screen.getByRole('link', { name })
export const button = (name: string) => screen.getByRole('button', { name })
export const heading = (name: string) => screen.findByRole('heading', { name, level: 1 })
export const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
