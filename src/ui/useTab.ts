import { useEffect } from 'react'
import { useLocation, useSearchParams } from 'react-router'

/**
 * A page's tab or mode, kept in the URL (`?tab=intervals`) so a reload keeps it. The menu links carry no tab, so
 * next comes the tab last shown on this page (kept in localStorage), then the first tab.
 */
export function useTab<T extends string>(tabs: readonly (readonly [T, string])[]): [T, (tab: T) => void] {
  const { pathname } = useLocation()
  const [params, setParams] = useSearchParams()
  const store = `tab:${pathname}`
  const known = (t: string | null) => tabs.find(([id]) => id === t)?.[0]
  const tab = known(params.get('tab')) ?? known(localStorage.getItem(store)) ?? tabs[0]![0]
  useEffect(() => localStorage.setItem(store, tab), [store, tab])
  // Replace, so Back leaves the page instead of stepping through its tabs.
  return [tab, (t) => setParams({ tab: t }, { replace: true })]
}
