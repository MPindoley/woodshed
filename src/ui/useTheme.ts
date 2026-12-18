import { useEffect } from 'react'
import { useSettings } from './settings'

const DARK = '(prefers-color-scheme: dark)'

/** Puts the chosen theme on <html data-theme> (index.html does it once before the first paint). */
export function useTheme() {
  const theme = useSettings((s) => s.theme)
  useEffect(() => {
    const media = matchMedia(DARK)
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#1e1e1c' : '#141414')
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
}
