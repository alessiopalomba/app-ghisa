import type { ReactNode } from 'react'
import { ALLERGIES, type Answers, BUDGETS, COOKING, TASTES, TOOLS } from '../../../shared/model/interview'
import type { Injury } from '../../../shared/types/types'
import { Choices } from './InterviewFields'

type Change = (patch: Partial<Answers>) => void

export const FOOD_SCREENS: Record<string, (a: Answers, set: Change, open: Injury[]) => ReactNode> = {
  allergies: (a, set) => (
    <Choices
      legend="Scegli quelle che ti riguardano"
      options={ALLERGIES}
      value={a.allergies}
      onChange={(allergies) => set({ allergies })}
      other="Altro, o dettagli"
      field="allergies"
    />
  ),
  kitchen: (a, set) => (
    <>
      <Choices
        legend="Cosa hai, e quanto tempo"
        options={[...TOOLS, ...COOKING]}
        value={a.kitchen}
        onChange={(kitchen) => set({ kitchen })}
        other="Altro sulla tua cucina"
        field="kitchen"
      />
      <Choices
        legend="Spesa per mangiare"
        options={BUDGETS}
        value={a.budget}
        onChange={(budget) => set({ budget })}
        single
        other="Una cifra o altro"
        field="budget"
      />
    </>
  ),
  tastes: (a, set) => (
    <Choices
      legend="Scegli, se ti riconosci"
      options={TASTES}
      value={a.foodTastes}
      onChange={(foodTastes) => set({ foodTastes })}
      other="Piatti che ami e cose che non mangi"
      field="foodTastes"
    />
  ),
}
