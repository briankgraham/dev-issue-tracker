import { useQuery } from '@tanstack/react-query'
import { api, type ProjectSummary } from '@/services/api'

// One query for the sidebar and the projects page, so they make one request.
export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: () => api<{ projects: ProjectSummary[] }>('/projects'),
  })
}
