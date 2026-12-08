// The API's limit, copied so that the box cannot hold a search that finds nothing.
export const MAX_LENGTH = 100

// The query string of the results page, and of the API call behind it.
export function searchQuery(text: string, page = '1') {
  const query = new URLSearchParams({ q: text })
  if (page !== '1') query.set('page', page)
  return `?${query}`
}
