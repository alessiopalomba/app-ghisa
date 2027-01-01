import type { ReactNode } from 'react'
import { type Answers, EQUIPMENT, GOALS, MINUTES } from '../../../shared/model/interview'
import { WEEKDAYS } from '../../../shared/model/week'
import type { Injury } from '../../../shared/types/types'
import { Choices, OwnWords, Pick, toggle } from './InterviewFields'

type Change = (patch: Partial<Answers>) => void

export const BASIC_SCREENS: Record<string, (a: Answers, set: Change, open: Injury[]) => ReactNode> = {
  goal: (a, set) => (
    <Choices
      legend="Anche più di uno"
      options={GOALS}
      value={a.goal}
      onChange={(goal) => set({ goal })}
      other="Con parole tue"
      field="goal"
    />
  ),
  days: (a, set) => (
    <>
      <fieldset className="field">
        <legend>Giorni della palestra: {a.weekdays.length} a settimana</legend>
        <div className="chips">
          {WEEKDAYS.map((name, i) => (
            <Pick
              key={name}
              pressed={a.weekdays.includes(i + 1)}
              onClick={() => set({ weekdays: toggle(a.weekdays, i + 1).sort() })}
            >
              {name}
            </Pick>
          ))}
        </div>
      </fieldset>
      <label className="field">
        A che ora inizi di solito
        <input className="input" type="time" value={a.time} onChange={(e) => set({ time: e.target.value })} />
      </label>
    </>
  ),
  session: (a, set) => (
    <>
      <fieldset className="field">
        <legend>Minuti per seduta</legend>
        <div className="chips">
          {[...new Set([...MINUTES, a.minutes])].map((m) => (
            <Pick key={m} pressed={a.minutes === m} onClick={() => set({ minutes: m })}>
              {m} minuti
            </Pick>
          ))}
        </div>
      </fieldset>
      <Choices
        legend="Con cosa ti alleni"
        options={EQUIPMENT}
        value={a.equipment}
        onChange={(equipment) => set({ equipment })}
        other="Altro che hai"
        field="equipment"
      />
      <OwnWords
        summary="Aggiungi esercizi che ami o eviti"
        label="Esercizi che ami o eviti"
        max={1000}
        value={a.preferences}
        onChange={(preferences) => set({ preferences })}
      />
    </>
  ),
}
