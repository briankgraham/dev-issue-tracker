import { TextInput, VisuallyHidden } from '@mantine/core'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useCombobox } from 'downshift'
import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { api, type SearchResult, type SearchResults } from '@/services/api'
import { useDebounced } from './useDebounced'
import { MAX_LENGTH, searchable, searchQuery } from '@/utils/search'
import { IssueKey, StatusBadge } from '@/components/Badges/Badges'
import classes from './SearchBox.module.css'

const SUGGESTIONS = 8
// A pause in typing, so a word costs one request rather than one per letter.
export const DEBOUNCE_MS = 200

// An issue, or the last row, which leads to every result.
type Option = SearchResult | 'all'

export default function SearchBox() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  // The box shows the search in the URL, and is empty everywhere else.
  const inUrl = pathname === '/search' ? (params.get('q') ?? '') : ''
  const [text, setText] = useState(inUrl)
  const [seenInUrl, setSeenInUrl] = useState(inUrl)
  if (inUrl !== seenInUrl) {
    setSeenInUrl(inUrl)
    setText(inUrl)
  }

  // Nothing is fetched for a box that is only showing the results page's search.
  const [expanded, setExpanded] = useState(false)

  const typed = text.trim()
  const settled = useDebounced(typed, DEBOUNCE_MS)
  const wanted = searchable(typed)
  const { data, error, isPlaceholderData } = useQuery({
    queryKey: ['search', settled, '1'],
    // The signal cancels the request once the text has moved on.
    queryFn: ({ signal }) => api<SearchResults>(`/issues${searchQuery(settled)}`, undefined, 'GET', signal),
    enabled: expanded && wanted && searchable(settled),
    // The last suggestions stay while the next ones load, so the list does not flicker.
    placeholderData: keepPreviousData,
    // The next keystroke is a better retry.
    retry: false,
  })
  // Whether what is shown answers what is in the box now.
  const current = settled === typed && !isPlaceholderData
  const issues = wanted && data ? data.issues.slice(0, SUGGESTIONS) : []
  const options: Option[] = issues.length ? [...issues, 'all'] : []

  const showAll = () => navigate(`/search${searchQuery(typed)}`)

  const { highlightedIndex, getInputProps, getLabelProps, getMenuProps, getItemProps, closeMenu } = useCombobox({
    items: options,
    inputValue: text,
    // Picking a result goes somewhere; nothing stays "selected".
    selectedItem: null,
    itemToString: (option) => (!option ? '' : option === 'all' ? 'All results' : option.title),
    // Typing is handled by the input's own onChange; this is for the rest, such as Escape.
    onInputValueChange: ({ inputValue, type }) => {
      if (type !== useCombobox.stateChangeTypes.InputChange) setText(inputValue)
    },
    isOpen: expanded,
    onIsOpenChange: ({ isOpen }) => setExpanded(isOpen),
    onSelectedItemChange: ({ selectedItem: option }) => {
      if (option === 'all') showAll()
      else if (option) {
        setText('')
        navigate(`/projects/${option.project.key}/issues/${option.number}`)
      }
    },
    stateReducer: (state, { type, changes }) => {
      // Leaving the box must not open whatever happened to be highlighted.
      if (type === useCombobox.stateChangeTypes.InputBlur) return { ...state, isOpen: false, highlightedIndex: -1 }
      // Picking a result must not write its title into the box.
      if (changes.selectedItem) return { ...changes, inputValue: state.inputValue }
      return changes
    },
  })

  const open = expanded && wanted
  let status = ''
  if (open) {
    if (error && current) status = "Couldn't search. Press Enter to try again."
    else if (options.length) status = current ? `${data!.total} ${data!.total === 1 ? 'result' : 'results'}` : ''
    else status = current && data ? 'No issues match.' : 'Searching…'
  }

  return (
    <form
      role="search"
      className={classes.search}
      onSubmit={(event) => {
        event.preventDefault()
        if (!typed) return
        closeMenu()
        showAll()
      }}
    >
      <VisuallyHidden component="label" {...getLabelProps()}>
        Search issues
      </VisuallyHidden>
      <TextInput
        {...getInputProps({
          'aria-expanded': open,
          // At once: Downshift reports typing a render later, which loses letters.
          onChange: (event) => setText(event.currentTarget.value),
          onKeyDown: (event) => {
            // Downshift swallows Enter whenever the list is open. With nothing
            // highlighted it is left alone, so the form submits.
            if (event.key === 'Enter' && !(open && highlightedIndex >= 0)) {
              Object.assign(event.nativeEvent, { preventDownshiftDefault: true })
            }
          },
        })}
        type="search"
        placeholder="Search titles or WEB-12"
        maxLength={MAX_LENGTH}
      />
      <div className={classes.popup} hidden={!open}>
        <ul {...getMenuProps()}>
          {open &&
            options.map((option, index) => (
              <li
                key={option === 'all' ? 'all' : option.id}
                {...getItemProps({ item: option, index })}
                className={highlightedIndex === index ? classes.highlighted : undefined}
              >
                {option === 'all' ? (
                  <span className={classes.all}>See all results</span>
                ) : (
                  <>
                    <IssueKey>
                      {option.project.key}-{option.number}
                    </IssueKey>
                    <span className={classes.title}>{option.title}</span>
                    <StatusBadge status={option.status} />
                  </>
                )}
              </li>
            ))}
        </ul>
        {/* Read out as it changes; the count need not be seen, the list is there. */}
        <p role="status" className={options.length && !error ? classes.countOnly : classes.message}>
          {status}
        </p>
      </div>
    </form>
  )
}
