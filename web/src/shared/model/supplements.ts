import type { components } from '../types/schema'

type Schemas = components['schemas']

/** Supplements (ADR 0031 of the backend): its types. */
export type DoseUnit = Schemas['SupplementLimitDto']['unit']
export const UNITS: Record<DoseUnit, string> = { G: 'g', MG: 'mg', MCG: 'µg', IU: 'UI', UNIT: 'unità' }

export type SupplementInput = Omit<Supplement, 'id' | 'warning'>
export type Supplement = Schemas['SupplementDto']
export type SupplementDay = Schemas['SupplementDayDto']

export type Claim = Schemas['ClaimDto']
export type CatalogEntry = Schemas['SupplementInfoDto']

export const SUPPLEMENTS = '/api/supplements'

/** The catalog has a maximum by weight, but this dose is in a unit that cannot be turned into it: no warning can come. */
export function isDoseUnchecked(s: SupplementInput, catalog: CatalogEntry[]): boolean {
  const max = catalog.find((c) => c.key === s.catalogKey)?.maxDaily?.unit
  return s.doseAmount != null && (s.doseUnit === 'IU' || s.doseUnit === 'UNIT') && (max === 'MG' || max === 'G')
}

export const UNCHECKED = 'Dose non controllata: questa unità non si confronta con il massimo del catalogo.'

export const doseText = (s: SupplementInput) =>
  [s.doseAmount != null && s.doseUnit ? `${s.doseAmount.toLocaleString('it-IT')} ${UNITS[s.doseUnit]}` : '', s.timing]
    .filter(Boolean)
    .join(', ')
