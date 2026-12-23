import names from '../data/exercise-names-it.json'

const ITALIAN = names as Record<string, string>

/** The Italian name of an exercise as Hevy titles it in English; none for exercises we have not translated (custom ones). */
export function italianName(title: string): string | undefined {
  const it = ITALIAN[title]
  return it && it.toLowerCase() !== title.toLowerCase() ? it : undefined
}

/** What a search box matches: both names, lower case. */
export function searchText(title: string): string {
  return `${title} ${italianName(title) ?? ''}`.toLowerCase()
}
