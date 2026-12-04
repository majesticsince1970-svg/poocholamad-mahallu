import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

export function useUrlParam(key: string, defaultValue = ''): [string, (val: string) => void] {
  const [searchParams, setSearchParams] = useSearchParams()
  const value = searchParams.get(key) ?? defaultValue

  const setValue = useCallback(
    (next: string) => {
      setSearchParams(
        (prev) => {
          const copy = new URLSearchParams(prev)
          if (!next || next === defaultValue) {
            copy.delete(key)
          } else {
            copy.set(key, next)
          }
          if (key !== 'page') {
            copy.delete('page')
          }
          return copy
        },
        { replace: true }
      )
    },
    [defaultValue, key, setSearchParams]
  )

  return [value, setValue]
}

export function useUrlFilters() {
  const [searchParams, setSearchParams] = useSearchParams()

  const setFilter = useCallback(
    (key: string, value: string | null) => {
      setSearchParams(
        (prev) => {
          const copy = new URLSearchParams(prev)
          if (!value || value === 'all') {
            copy.delete(key)
          } else {
            copy.set(key, value)
          }
          if (key !== 'page') copy.delete('page')
          return copy
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  const clearAll = useCallback(() => {
    setSearchParams({}, { replace: true })
  }, [setSearchParams])

  const activeEntries = Array.from(searchParams.entries()).filter(
    ([k]) => k !== 'page' && k !== 'sort' && k !== 'tab' && k !== 'from'
  )

  return { searchParams, setFilter, clearAll, activeEntries }
}
