import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { retry } from './services/retry'
import App from './App.tsx'
import { cssVariables, theme } from './theme'
// The layered build, so index.css overrides it while both exist.
import '@mantine/core/styles.layer.css'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} cssVariablesResolver={cssVariables} forceColorScheme="dark">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </MantineProvider>
  </StrictMode>,
)
