import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { italianName, searchText } from '../format/exerciseNames'
import { ExerciseName } from './ExerciseName'

describe('exercise names', () => {
  it('shows the Italian name and the English one beside it', () => {
    render(<ExerciseName title="Bench Press (Barbell)" />)

    expect(screen.getByText('Panca piana con bilanciere')).toBeInTheDocument()
    const english = screen.getByText('Bench Press (Barbell)')
    expect(english.tagName).toBe('SMALL')
    expect(english).toHaveClass('ex-en')
    expect(english).toHaveAttribute('lang', 'en')
  })

  it('shows only the title for an exercise we have no translation for', () => {
    const { container } = render(<ExerciseName title="Mio esercizio personalizzato" />)

    expect(container).toHaveTextContent('Mio esercizio personalizzato')
    expect(container.querySelector('small')).toBeNull()
  })

  it('does not repeat a name that is the same in both languages', () => {
    expect(italianName('Plank')).toBeUndefined()
    const { container } = render(<ExerciseName title="Plank" />)

    expect(container).toHaveTextContent(/^Plank$/)
  })

  it('searches in both languages, ignoring case', () => {
    expect(searchText('Bench Press (Barbell)')).toContain('panca piana')
    expect(searchText('Bench Press (Barbell)')).toContain('bench press')
    expect(searchText('Mio esercizio')).toBe('mio esercizio ')
  })
})
