import { MORE, TABS, isInMore, swipeTarget } from './sections'

describe('swipeTarget', () => {
  it('walks the tabs first, then the sections behind "Altro"', () => {
    expect(swipeTarget('/', 1)).toBe('/piano')
    expect(swipeTarget('/piano', 1)).toBe('/schede')
    expect(swipeTarget('/chiedi', 1)).toBe('/panoramica')
    expect(swipeTarget('/esercizi', -1)).toBe('/panoramica')
  })

  it('treats the sub-views of Progressi as the section itself', () => {
    expect(swipeTarget('/allenamenti', 1)).toBe('/esercizi')
    expect(swipeTarget('/muscoli', -1)).toBe('/chiedi')
  })

  it('stops at the two ends, like iOS tabs', () => {
    expect(swipeTarget('/', -1)).toBeNull()
    expect(swipeTarget('/infortuni', 1)).toBeNull()
  })

  it('does nothing on a detail page or an unknown one', () => {
    expect(swipeTarget('/allenamenti/abc', 1)).toBeNull()
    expect(swipeTarget('/schede/nuova', -1)).toBeNull()
    expect(swipeTarget('/boh', 1)).toBeNull()
  })

  it('reaches every section exactly once', () => {
    const seen = [...TABS, ...MORE].map((s) => s.to)
    expect(new Set(seen).size).toBe(8)
  })
})

describe('isInMore', () => {
  it('is true for the sections behind "Altro" and their detail pages only', () => {
    expect(isInMore('/esercizi')).toBe(true)
    expect(isInMore('/allenamenti/abc')).toBe(true)
    expect(isInMore('/schede')).toBe(false)
    expect(isInMore('/')).toBe(false)
    expect(isInMore('/esercizi-extra')).toBe(false)
    expect(isInMore('/muscoli')).toBe(true)
    expect(isInMore('/allenamenti')).toBe(true)
  })
})
