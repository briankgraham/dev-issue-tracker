import { Paper, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { api, type SearchResults } from '@/services/api'
import ErrorMessage from '@/components/ErrorMessage/ErrorMessage'
import IssueCards from '@/components/IssueCards/IssueCards'
import { Pager } from '@/components/IssueListControls/IssueListControls'
import Loading from '@/components/Loading/Loading'
import PageHeading from '@/components/PageHeading/PageHeading'
import { searchQuery } from '@/utils/search'

export default function SearchPage() {
  const [params] = useSearchParams()
  const text = (params.get('q') ?? '').trim()
  const page = params.get('page') ?? '1'
  // As in the project list, the URL is passed on and the API decides what is valid.
  const results = useQuery({
    queryKey: ['search', text, page],
    queryFn: ({ signal }) => api<SearchResults>(`/issues${searchQuery(text, page)}`, undefined, 'GET', signal),
    enabled: text !== '',
    // Keeps the rows while another page loads. Never another search's rows.
    placeholderData: (rows, previous) => (previous?.queryKey[1] === text ? rows : undefined),
  })
  const { data } = results

  return (
    <>
      <PageHeading title="Search results" />
      {text === '' ? (
        <Paper component="p" p={28} c="dimmed" ta="center">
          Type a title or an issue key in the search box.
        </Paper>
      ) : (
        <Text component="p" c="dimmed">
          Issues in every project matching “{text}”
        </Text>
      )}
      <ErrorMessage error={results.error} onRetry={() => results.refetch()} />
      {results.isLoading && <Loading />}
      {data?.issues.length === 0 && (
        <Paper component="p" p={28} c="dimmed" ta="center">
          {data.total > 0 ? 'Nothing on this page.' : 'No issues match.'}
        </Paper>
      )}
      {!!data?.issues.length && (
        <>
          <h2 id="issues-heading" style={{ fontSize: 20 }}>
            Matches
          </h2>
          <IssueCards issues={data.issues} busy={results.isPlaceholderData} />
        </>
      )}
      {!!data?.total && (
        <Pager
          search={(number) => searchQuery(text, number)}
          page={data.page}
          perPage={data.per_page}
          total={data.total}
          busy={results.isPlaceholderData}
        />
      )}
    </>
  )
}
