/** The one search box of «Segna un pasto»: saved foods, what was already eaten and the built-in table (ADR 0044). */

import { type Food, type Portion, per100 } from '../../../shared/model/nutrition'
import table from '../data/foods.json'

export type Source = 'saved' | 'eaten' | 'table'
/** Values per 100 g. `id` is set only for a saved food, the one that can be deleted. */
export type Found = Food & { source: Source; also?: string }

export const SOURCE_LABEL: Record<Source, string> = { saved: 'Salvato', eaten: 'Già mangiato', table: 'Tabella' }
const SHOWN = 6

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
const words = (text: string) =>
  plain(text)
    // «d'oliva», «all'uovo»: the article is not a word to search.
    .replace(/\b(d|l|all|dell)['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
const SMALL = new Set(['di', 'del', 'della', 'al', 'alla', 'in', 'con', 'e'])
const terms = (text: string) => {
  const all = words(text)
  // Alone they are the start of a word still being typed.
  return all.length > 1 ? all.filter((word) => !SMALL.has(word)) : all
}

/** The singular and plural endings of Italian, the first that fits. */
const ENDINGS: [string, string[]][] = [
  ['cia', ['ce', 'cie']],
  ['gia', ['ge', 'gie']],
  ['ca', ['che']],
  ['ga', ['ghe']],
  ['che', ['ca']],
  ['ghe', ['ga']],
  ['co', ['chi', 'ci']],
  ['go', ['ghi', 'gi']],
  ['chi', ['co']],
  ['a', ['e', 'o']],
  ['e', ['a', 'i']],
  ['o', ['i', 'a']],
  ['i', ['o', 'e']],
]
/** The word and its other number: «arancia» and «arance», «uova» and «uovo». */
function forms(word: string): string[] {
  const ending = word.length > 3 ? ENDINGS.find(([end]) => word.endsWith(end)) : undefined
  return ending ? [word, ...ending[1].map((other) => word.slice(0, -ending[0].length) + other)] : [word]
}

/** One line for each name: a saved food first, then what was eaten, then the table. */
function catalogue(saved: Food[], eaten: Portion[]): Found[] {
  const all: Found[] = [
    ...saved.map((f) => ({ ...f, source: 'saved' as const })),
    ...eaten.map((p) => ({ ...per100(p), id: '', source: 'eaten' as const })),
    ...table.map(({ id: _fdcId, ...f }: (typeof table)[number]) => ({ ...f, id: '', source: 'table' as const })),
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
  const asked = terms(query)
  if (asked.length === 0) return all.filter((f) => f.source !== 'table').slice(0, SHOWN)
  const phrase = asked.join(' ')
  const whole = asked.map(forms)
  const ranked = all.flatMap((food) => {
    const name = terms(food.name)
    const named = [...name, ...words(food.also ?? '')]
    const found = asked.every((term, i) => named.some((word) => word.startsWith(term) || whole[i].includes(word)))
    if (!found) return []
    // Among each: the name as typed, then the food that is it, then whole words, then the start of a word.
    const rank = `${name.join(' ')} `.startsWith(`${phrase} `)
      ? 0
      : whole[0].includes(name[0])
        ? 1
        : whole.every((w) => named.some((word) => w.includes(word)))
          ? 2
          : 3
    return [{ food, rank }]
  })
  return (
    ranked
      // The user's own foods before the built-in table.
      .sort((a, b) => Number(a.food.source === 'table') - Number(b.food.source === 'table') || a.rank - b.rank)
      .slice(0, SHOWN)
      .map((r) => r.food)
  )
}
