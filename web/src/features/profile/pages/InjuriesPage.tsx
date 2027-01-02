import { CircleCheck, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useIsAdmin } from '../../../shared/api/AuthGate'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { SaveStatus } from '../../../shared/feedback/Save'
import { formatDate } from '../../../shared/format/format'
import { ESTIMATE_SOURCES, INJURY_KINDS, INJURY_STATUSES, muscleLabel } from '../../../shared/format/labels'
import { confirmLeave } from '../../../shared/hooks/unsaved'
import { useApi } from '../../../shared/hooks/useApi'
import { dropDraft, hasDraft } from '../../../shared/model/nutrition'
import type { Injury } from '../../../shared/types/types'
import { InjuryIcon } from '../../../shared/ui/icons'
import { Empty, Loaded, PageTitle, Panel } from '../../../shared/ui/ui'
import { AdvicePanel } from '../components/AdvicePanel'
import { InjuryForm } from '../components/InjuryForm'

/** One line about the estimate: who made it, how long, and when the user should be back. */
export function estimateLine(injury: Injury): string {
  if (injury.estimatedRecoveryDays == null || injury.expectedReturnOn == null || injury.daysLeft == null) {
    return 'Nessuna stima dei tempi: chiedila al medico.'
  }
  const who = injury.estimateSource ? ESTIMATE_SOURCES[injury.estimateSource] : 'Stima'
  const left =
    injury.daysLeft < 0
      ? `data passata da ${-injury.daysLeft} giorni: fai il punto con il medico`
      : `tra ${injury.daysLeft} giorni`
  return `${who}: ${injury.estimatedRecoveryDays} giorni dal ${formatDate(injury.estimateSetOn!)}, rientro previsto il ${formatDate(injury.expectedReturnOn)} (${left})`
}

function InjuryCard({
  injury,
  onEdit,
  onSaved,
  onDeleted,
}: {
  injury: Injury
  onEdit: () => void
  onSaved: () => void
  onDeleted: () => void
}) {
  const admin = useIsAdmin()
  return (
    <li className={`signal ${injury.status === 'RESOLVED' ? 'signal-good' : 'signal-warn'}`}>
      <div className="signal-head">
        <span className="badge">
          {injury.status === 'RESOLVED' ? (
            <CircleCheck size={18} aria-hidden="true" />
          ) : (
            <InjuryIcon size={18} aria-hidden="true" />
          )}
        </span>
        <span className="signal-tag">
          {INJURY_STATUSES[injury.status]} · {INJURY_KINDS[injury.kind]}
        </span>
      </div>
      <h3>{injury.bodyArea}</h3>
      {injury.muscleGroups.length > 0 && <p className="mute">{injury.muscleGroups.map(muscleLabel).join(' · ')}</p>}
      {injury.description && <p>{injury.description}</p>}
      {injury.currentCondition && (
        <p>
          <strong>Ora:</strong> {injury.currentCondition}
        </p>
      )}
      <p className="mute">
        Dal {formatDate(injury.startedOn)}
        {injury.resolvedOn ? `, risolto il ${formatDate(injury.resolvedOn)}` : ''}
      </p>
      {injury.status !== 'RESOLVED' && <p>{estimateLine(injury)}</p>}
      <button className="btn btn-ghost" type="button" onClick={onEdit}>
        <Pencil size={16} aria-hidden="true" />
        Modifica
      </button>
      <ConfirmAction
        method="DELETE"
        path={`/api/injuries/${injury.id}`}
        icon={Trash2}
        label="Elimina infortunio"
        onDone={onDeleted}
        question={`Elimino l'infortunio «${injury.bodyArea}» da Ghisa. Non si può recuperare.`}
        confirm="Sì, elimina"
      />
      {admin && injury.status !== 'RESOLVED' && <AdvicePanel injury={injury} onSaved={onSaved} />}
    </li>
  )
}

export function InjuriesPage() {
  const [reload, setReload] = useState(0)
  // The id, not the object: the form follows what the server has now.
  const [editing, setEditing] = useState<string | null>(() => (hasDraft('injury.new') ? 'new' : null))
  // Read fresh: what is edited here is written back whole, so the copy kept on the phone must not stand in.
  const injuries = useApi<Injury[]>('/api/injuries', reload, true)
  const [done, setDone] = useState(false)
  const all = injuries.status === 'ok' ? injuries.data : null
  const injury = all?.find((i) => i.id === editing) ?? null
  // A change left half written opens again, once, when the list is there.
  const restored = useRef(false)
  useEffect(() => {
    if (!all || restored.current) return
    restored.current = true
    const left = all.find((i) => hasDraft(`injury.${i.id}`))
    if (left) setEditing((now) => now ?? left.id)
  }, [all])
  const close = () => setEditing(null)
  const reloadList = () => setReload((n) => n + 1)
  const saved = () => {
    close()
    setDone(true)
    reloadList()
  }
  // An estimate saved from a card leaves the open form where it is.
  const advised = () => {
    setDone(true)
    reloadList()
  }
  const deleted = (id: string) => {
    dropDraft(`injury.${id}`)
    setDone(false)
    if (editing === id) close()
    reloadList()
  }
  const edit = (id: string) => {
    if (id === editing || !confirmLeave()) return
    setDone(false)
    setEditing(id)
  }
  return (
    <>
      <PageTitle title="Infortuni" subtitle="Come stai e quando puoi tornare a spingere" />
      <p className="mute fineprint">
        Non è una diagnosi: il grado e i tempi li stabilisce il medico. Le segnalazioni di Ghisa servono solo a tenerne
        conto negli allenamenti.
      </p>
      {editing === 'new' || injury ? (
        <Panel title={injury ? `Modifica: ${injury.bodyArea}` : 'Nuovo infortunio'}>
          <InjuryForm key={editing} initial={injury} onSaved={saved} onCancel={close} />
        </Panel>
      ) : (
        <button className="btn" type="button" onClick={() => edit('new')}>
          Aggiungi un infortunio
        </button>
      )}
      <SaveStatus key={reload} saved={done} />
      <Loaded state={injuries}>
        {(list) => {
          const open = list.filter((i) => i.status !== 'RESOLVED')
          const done = list.filter((i) => i.status === 'RESOLVED')
          return list.length === 0 ? (
            <Empty>Nessun infortunio registrato.</Empty>
          ) : (
            <>
              {open.length > 0 && (
                <Panel title="In corso">
                  <ul className="signals">
                    {open.map((i) => (
                      <InjuryCard
                        key={i.id}
                        injury={i}
                        onEdit={() => edit(i.id)}
                        onSaved={advised}
                        onDeleted={() => deleted(i.id)}
                      />
                    ))}
                  </ul>
                </Panel>
              )}
              {done.length > 0 && (
                <Panel title="Risolti">
                  <ul className="signals">
                    {done.map((i) => (
                      <InjuryCard
                        key={i.id}
                        injury={i}
                        onEdit={() => edit(i.id)}
                        onSaved={advised}
                        onDeleted={() => deleted(i.id)}
                      />
                    ))}
                  </ul>
                </Panel>
              )}
            </>
          )
        }}
      </Loaded>
    </>
  )
}
