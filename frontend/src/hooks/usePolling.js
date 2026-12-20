import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Reusable polling hook that safely fetches API data on mount and every `intervalMs`.
 */
export function usePolling(fetcher, intervalMs = 4000, enabled = true) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const fetcherRef = useRef(fetcher)

  useEffect(() => {
    fetcherRef.current = fetcher
  }, [fetcher])

  const execute = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true)
    try {
      const result = await fetcherRef.current()
      setData(result)
      setError(null)
      setLastUpdated(new Date())
    } catch (err) {
      setError(err.message || 'Unable to load data from backend.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    execute(true)
    if (!enabled) return undefined
    const timer = setInterval(() => execute(false), intervalMs)
    return () => clearInterval(timer)
  }, [execute, intervalMs, enabled])

  return { data, loading, error, lastUpdated, refresh: () => execute(false) }
}
