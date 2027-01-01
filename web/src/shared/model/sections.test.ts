import { isInSection, isTopPage, SECTIONS, sectionOf, swipeTarget } from './sections'

it('has the same five sections for everyone', () => {
  expect(SECTIONS.map((s) => s.label)).toEqual(['Oggi', 'Allenamento', 'Cibo', 'Progressi', 'Profilo'])
})

describe('swipeTarget', () => {
  it('walks the five sections only', () => {
    expect(swipeTarget('/', 1)).toBe('/schede')
    expect(swipeTarget('/schede', 1)).toBe('/cibo')
    expect(swipeTarget('/cibo', 1)).toBe('/panoramica')
    expect(swipeTarget('/panoramica', 1)).toBe('/profilo')
  })

  it('treats a view or a sub-page as its section', () => {
    expect(swipeTarget('/piano/settimana', 1)).toBe('/cibo')
    expect(swipeTarget('/allenamenti', -1)).toBe('/cibo')
    expect(swipeTarget('/infortuni', -1)).toBe('/panoramica')
  })

  it('stops at the two ends, like iOS tabs', () => {
    expect(swipeTarget('/', -1)).toBeNull()
    expect(swipeTarget('/profilo', 1)).toBeNull()
  })

  it('does nothing on a detail page or an unknown one', () => {
    expect(swipeTarget('/allenamenti/abc', 1)).toBeNull()
    expect(swipeTarget('/schede/nuova', -1)).toBeNull()
    expect(swipeTarget('/chiedi', 1)).toBeNull()
  })
})

it('puts every old address under one of the five, but «Chiedi»', () => {
  const where = (path: string) => sectionOf(path)?.label
  expect(['/mattino', '/corsa', '/piano', '/allenati/r1', '/schede/mie/1'].map(where)).toEqual(
    Array(5).fill('Allenamento'),
  )
  expect(['/muscoli', '/corpo', '/esercizi/1', '/allenamenti'].map(where)).toEqual(Array(4).fill('Progressi'))
  expect(where('/infortuni')).toBe('Profilo')
  expect(where('/chiedi')).toBeUndefined()
  expect(isInSection(SECTIONS[0], '/mattino')).toBe(false)
})

it('knows which pages need a way back', () => {
  expect(['/', '/schede', '/piano', '/cibo/obiettivo', '/esercizi', '/profilo'].every(isTopPage)).toBe(true)
  expect(['/mattino', '/infortuni', '/muscoli', '/schede/archivio', '/chiedi'].some(isTopPage)).toBe(false)
})
