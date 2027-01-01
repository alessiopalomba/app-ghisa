/** The one search box of «Segna un pasto»: saved foods, what was already eaten and the built-in table (ADR 0044). */

import { type Food, type Portion, per100 } from '../../../shared/model/nutrition'
import table from '../data/foods.json'

export type Source = 'saved' | 'eaten' | 'table'
/** Values per 100 g. `id` is set only for a saved food, the one that can be deleted. */
export type Found = Food & { source: Source }

export const SOURCE_LABEL: Record<Source, string> = { saved: 'Salvato', eaten: 'Già mangiato', table: 'Tabella' }
const SHOWN = 8

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
const words = (text: string) =>
  plain(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
/** Without the last vowel, so that «uova» finds «uovo» and «banana» finds «banane». */
const stem = (word: string) => (word.length > 3 ? word.replace(/[aeiou]$/, '') : word)

/** One line for each name: a saved food first, then what was eaten, then the table. */
function catalogue(saved: Food[], eaten: Portion[]): Found[] {
  const all: Found[] = [
    ...saved.map((f) => ({ ...f, source: 'saved' as const })),
    ...eaten.map((p) => ({ ...per100(p), id: '', source: 'eaten' as const })),
    ...table.map(({ id: _fdcId, ...f }) => ({ ...f, id: '', source: 'table' as const })),
  ]
  const byName = new Map<string, Found>()
  for (const food of all) {
    const name = plain(food.name.trim())
    if (!byName.has(name)) byName.set(name, food)
  }
  return [...byName.values()]
}

/** With nothing typed, the user's own foods: the table is only for searching. */
export function searchFoods(query: string, saved: Food[], eaten: Portion[]): Found[] {
  const all = catalogue(saved, eaten)
  const terms = words(query).map(stem)
  if (terms.length === 0) return all.filter((f) => f.source !== 'table').slice(0, SHOWN)
  const start = words(query).join(' ')
  // The whole word first: «tè» before «tempeh».
  const rank = (f: Found) => {
    const name = words(f.name).join(' ')
    return name === start || name.startsWith(`${start} `) ? 0 : name.startsWith(start) ? 1 : 2
  }
  return all
    .filter((f) => {
      const named = words(f.name)
      return terms.every((term) => named.some((word) => word.startsWith(term)))
    })
    .sort((a, b) => rank(a) - rank(b) || Number(a.source === 'table') - Number(b.source === 'table'))
    .slice(0, SHOWN)
}
