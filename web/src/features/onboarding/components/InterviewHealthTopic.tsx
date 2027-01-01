import type { ReactNode } from 'react'
import { todayIso } from '../../../shared/format/format'
import { INJURY_KINDS, MUSCLE_KEYS, muscleLabel } from '../../../shared/format/labels'
import { type Answers, BODY_AREAS, chosenKind, italianDate, openFor } from '../../../shared/model/interview'
import type { Injury, InjuryKind } from '../../../shared/types/types'
import { Fold, OwnWords, Pick, toggle } from './InterviewFields'

type Change = (patch: Partial<Answers>) => void

export const HEALTH_SCREEN: Record<string, (a: Answers, set: Change, open: Injury[]) => ReactNode> = {
  ache: (a, set, open) => {
    const ache = (patch: Partial<Answers['ache']>) => set({ ache: { ...a.ache, ...patch } })
    return (
      <>
        {open.length > 0 && <p>Ho già annotato: {open.map((i) => i.bodyArea).join(', ')}.</p>}
        <div className="chips">
          <Pick pressed={a.ache.has === 'no'} onClick={() => ache({ has: 'no' })}>
            {open.length > 0 ? 'Niente di nuovo' : 'No, sto bene'}
          </Pick>
          <Pick pressed={a.ache.has === 'yes'} onClick={() => ache({ has: 'yes' })}>
            Sì
          </Pick>
        </div>
        {a.ache.has === 'yes' && (
          <>
            {openFor(open, a.ache.bodyArea) && (
              <p className="mute" role="status">
                Ho già annotato «{openFor(open, a.ache.bodyArea)!.bodyArea}»: aggiungo lì quello che scrivi.
              </p>
            )}
            <fieldset className="field">
              <legend>Dove</legend>
              <div className="chips">
                {BODY_AREAS.map((area) => (
                  <Pick
                    key={area}
                    pressed={!a.ache.typed && a.ache.bodyArea === area}
                    onClick={() => ache({ bodyArea: area, typed: false })}
                  >
                    {area}
                  </Pick>
                ))}
              </div>
              <label className="field">
                Oppure scrivi la zona
                <input
                  className="input"
                  placeholder="es. spalla destra"
                  maxLength={80}
                  value={a.ache.typed ? a.ache.bodyArea : ''}
                  onChange={(e) => ache({ bodyArea: e.target.value, typed: true })}
                />
              </label>
            </fieldset>
            <fieldset className="field">
              <legend>Di che tipo</legend>
              <div className="chips">
                {Object.entries(INJURY_KINDS).map(([value, label]) => (
                  <Pick
                    key={value}
                    pressed={chosenKind(a.ache, open) === value}
                    onClick={() => ache({ kind: value as InjuryKind })}
                  >
                    {label}
                  </Pick>
                ))}
              </div>
            </fieldset>
            <OwnWords
              label="Come stai ora"
              max={1000}
              value={a.ache.currentCondition}
              onChange={(currentCondition) => ache({ currentCondition })}
            />
            <Fold label={`Da quando: ${a.ache.startedOn === todayIso() ? 'oggi' : italianDate(a.ache.startedOn)}`}>
              <label className="field">
                Da quando
                <input
                  className="input"
                  type="date"
                  max={todayIso()}
                  value={a.ache.startedOn}
                  onChange={(e) =>
                    ache({ startedOn: e.target.value && e.target.value < todayIso() ? e.target.value : todayIso() })
                  }
                />
              </label>
            </Fold>
            <Fold label="Muscoli coinvolti (facoltativo)" filled={a.ache.muscleGroups.length > 0}>
              <div className="chips">
                {MUSCLE_KEYS.map((key) => (
                  <Pick
                    key={key}
                    pressed={a.ache.muscleGroups.includes(key)}
                    onClick={() => ache({ muscleGroups: toggle(a.ache.muscleGroups, key) })}
                  >
                    {muscleLabel(key)}
                  </Pick>
                ))}
              </div>
            </Fold>
          </>
        )}
      </>
    )
  },
}
