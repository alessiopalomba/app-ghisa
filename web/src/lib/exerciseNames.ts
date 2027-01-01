import names from '../data/exercise-names-it.json'

const ITALIAN = names as Record<string, string>

/** The Italian name of an exercise as Hevy titles it in English; none for exercises we have not translated (custom ones). */
export function italianName(title: string): string | undefined {
  const it = ITALIAN[title]
  return it && it.toLowerCase() !== title.toLowerCase() ? it : undefined
}

/** The name a screen reader says for a button: the Italian one where there is one. */
export const spokenName = (title: string): string => italianName(title) ?? title

/** What a search box matches: both names, lower case. */
export function searchText(title: string): string {
  return `${title} ${italianName(title) ?? ''}`.toLowerCase()
}
