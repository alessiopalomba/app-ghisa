import { useEffect } from 'react'

/** Gives every cell the text of its column header (data-label): on a phone the tables become cards and the label sits beside the value. */
export function labelTables(root: ParentNode): void {
  root.querySelectorAll('table.table').forEach((table) => {
    const heads = [...table.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '')
    table.querySelectorAll('tbody tr').forEach((row) => {
      ;[...row.children].forEach((cell, i) => {
        if (!cell.hasAttribute('data-label')) cell.setAttribute('data-label', heads[i] ?? '')
      })
    })
  })
}

/** Keeps the labels up to date as the pages change. Only child changes are watched: setting an attribute does not trigger it again. */
export function useTableLabels(): void {
  useEffect(() => {
    const main = document.querySelector('main')
    if (!main) return
    labelTables(main)
    const observer = new MutationObserver(() => labelTables(main))
    observer.observe(main, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])
}
