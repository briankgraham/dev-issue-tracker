import { MantineProvider } from '@mantine/core'
import type { ReactNode } from 'react'
import { theme } from '../../src/theme'

// For tests that render one component rather than the app.
export const Mantine = ({ children }: { children: ReactNode }) => (
  <MantineProvider theme={theme} env="test">
    {children}
  </MantineProvider>
)
