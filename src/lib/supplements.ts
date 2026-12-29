/** Supplements (ADR 0031 of the backend): its types. */
export type DoseUnit = 'G' | 'MG' | 'MCG' | 'IU' | 'UNIT'
export const UNITS: Record<DoseUnit, string> = { G: 'g', MG: 'mg', MCG: 'µg', IU: 'UI', UNIT: 'unità' }

export interface SupplementInput {
  name: string; catalogKey: string | null; doseAmount: number | null; doseUnit: DoseUnit | null
  timing: string | null; notes: string | null; active: boolean
}
export interface Supplement extends SupplementInput { id: string; warning: string | null }
export interface SupplementDay { date: string; supplements: { taken: boolean; supplement: Supplement }[] }

export interface Claim { text: string; sourceUrl: string }
export interface CatalogEntry {
  key: string; name: string; measures: string; usualDose: Claim
  maxDaily: (Claim & { amount: number; unit: DoseUnit }) | null
  evidence: Claim[]; cautions: Claim[]
}

export const SUPPLEMENTS = '/api/supplements'

export const doseText = (s: SupplementInput) =>
  [s.doseAmount != null && s.doseUnit ? `${s.doseAmount.toLocaleString('it-IT')} ${UNITS[s.doseUnit]}` : '', s.timing]
    .filter(Boolean).join(', ')
