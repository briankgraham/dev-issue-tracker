// The query string for one view of the issue list, used by both the page URL and the API.
export function listSearch(status: string | null, page = '1') {
  const query = new URLSearchParams()
  if (status !== null) query.set('status', status)
  if (page !== '1') query.set('page', page)
  return query.size ? `?${query}` : ''
}
