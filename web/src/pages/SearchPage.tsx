import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { api, type SearchResults } from '../services/api'
import ErrorMessage from '../components/ErrorMessage'
import IssueCards from '../components/IssueCards'
import { Pager } from '../components/IssueListControls'
import Loading from '../components/Loading'
import PageHeading from '../components/PageHeading'
import { searchQuery } from '../utils/search'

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
        <p className="card empty">Type a title or an issue key in the search box.</p>
      ) : (
        <p className="muted">Issues in every project matching “{text}”</p>
      )}
      <ErrorMessage error={results.error} onRetry={() => results.refetch()} />
      {results.isLoading && <Loading />}
      {data?.issues.length === 0 && (
        <p className="card empty">{data.total > 0 ? 'Nothing on this page.' : 'No issues match.'}</p>
      )}
      {!!data?.issues.length && (
        <>
          <h2 id="issues-heading" className="section-title">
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
