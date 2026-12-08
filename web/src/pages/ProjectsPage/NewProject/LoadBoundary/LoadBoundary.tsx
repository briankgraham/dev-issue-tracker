import { Component, type ReactNode } from 'react'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'

const failed = new Error("Couldn't open the form. Reload the page to try again.")

// For a part of the page loaded when needed. The file may not arrive (offline, or replaced
// by a deploy), and without this the whole page would go blank. Only a class can catch that.
export default class LoadBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  render() {
    if (!this.state.broken) return this.props.children
    // A reload, because React keeps the failed load and would not ask for the file again.
    return <ErrorMessage error={failed} onRetry={() => window.location.reload()} />
  }
}
