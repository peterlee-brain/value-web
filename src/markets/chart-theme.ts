import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
  return () => observer.disconnect()
}
function currentTheme(): 'light' | 'dark' {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}
export function useTheme() {
  const resolvedTheme = useSyncExternalStore(
    subscribe,
    currentTheme,
    () => 'light' as const,
  )
  return { resolvedTheme }
}
