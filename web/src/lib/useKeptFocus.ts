import { useEffect, useRef } from 'react'

/** A tapped button that leaves the page, or is disabled, drops the focus on the body: it goes to the box instead. */
export function useKeptFocus() {
  const ref = useRef<HTMLDivElement>(null)
  const tapped = useRef(false)
  useEffect(() => {
    if (tapped.current && document.activeElement === document.body) ref.current?.focus({ preventScroll: true })
  })
  return {
    ref,
    tabIndex: -1,
    onClickCapture: () => {
      tapped.current = true
    },
  }
}
