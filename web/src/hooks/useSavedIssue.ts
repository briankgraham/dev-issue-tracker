import { useQueryClient } from '@tanstack/react-query'
import type { Issue } from '../services/api'

// Shows what a PATCH returned straight away, so a saved change never looks unsaved
// if reloading fails. The reload still happens, to refresh the lists.
export function useSavedIssue(projectKey: string, number: string) {
  const queryClient = useQueryClient()

  return async (data: { issue: Issue }) => {
    const queryKey = ['projects', projectKey, 'issues', number]
    // A load already in flight may have been answered before the save.
    await queryClient.cancelQueries({ queryKey, exact: true })
    queryClient.setQueryData(queryKey, data)
    queryClient.invalidateQueries({ queryKey: ['projects', projectKey, 'issues'] })
  }
}
