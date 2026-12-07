// The API's rules, copied only so that a search it would refuse is never sent.
export const MIN_WORD = 3
export const MAX_LENGTH = 100

export const searchable = (text: string) => text.split(/\s+/).some((word) => word.length >= MIN_WORD)

// The query string of the results page, and of the API call behind it.
export function searchQuery(text: string, page = '1') {
  const query = new URLSearchParams({ q: text })
  if (page !== '1') query.set('page', page)
  return `?${query}`
}
