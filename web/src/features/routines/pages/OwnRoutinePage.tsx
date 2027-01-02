import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { invalidateApi, load, useApi } from '../../../shared/hooks/useApi'
import { dropDraft } from '../../../shared/model/nutrition'
import { toEdit } from '../../../shared/model/ownRoutine'
import type { ExerciseTemplate, OwnRoutine } from '../../../shared/types/types'
import { ErrorState, Loaded, PageTitle } from '../../../shared/ui/ui'
import { RoutineEditor } from '../components/RoutineEditor'

/**
 * Creates ("nuova") or edits a routine of Ghisa. The id of a new one is made here, so saving twice makes one routine.
 * What is edited is downloaded now, never a copy kept from before: saving it would undo newer changes.
 */
export function OwnRoutinePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  // Where one came from to make it: the guided setup asks to come back.
  const back = (useLocation().state as { back?: string } | null)?.back ?? '/schede'
  const guided = back.startsWith('/guida')
  const [newId] = useState(() => crypto.randomUUID())
  const [reload, setReload] = useState(0)
  const [fetched, setFetched] = useState<{ all: OwnRoutine[]; version: number } | null>(null)
  const [failed, setFailed] = useState(false)
  // Asked by the user: the draft goes only once the newer routine is here.
  const discard = useRef(false)
  const templates = useApi<ExerciseTemplate[]>('/api/exercise-templates')
  const creating = id === 'nuova'
  useEffect(() => {
    let cancelled = false
    setFailed(false)
    load<OwnRoutine[]>('/api/own-routines', true)
      .then((all) => {
        if (cancelled) return
        if (discard.current) dropDraft(`routine.${id === 'nuova' ? 'new' : id}`)
        discard.current = false
        setFetched({ all, version: reload })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [reload, id])
  // A new routine needs the list only to suggest folders: it can be written without.
  const all = fetched?.all ?? (creating && failed ? [] : null)
  const found = all?.find((r) => r.id === id)
  return (
    <>
      <PageTitle
        className="routine-page-title"
        title={creating ? 'Nuova scheda' : 'Modifica scheda'}
        subtitle={guided ? 'Guida, passo 4' : undefined}
      />
      {failed && !creating && !fetched && (
        <ErrorState
          message="Non riesco a scaricare la scheda: controlla la connessione."
          back={{ to: '/schede', label: 'Torna alle schede' }}
          onRetry={() => setReload((n) => n + 1)}
        />
      )}
      {/* With the editor on screen its own button retries. */}
      {failed && !creating && fetched && (
        <p className="state state-error" role="alert">
          Non riesco a scaricare la scheda: controlla la connessione.
        </p>
      )}
      {!all && !failed && (
        <p className="state" role="status">
          Scarico la scheda…
        </p>
      )}
      {all && (
        <Loaded state={templates}>
          {(list) =>
            !creating && !found ? (
              <>
                <p className="state state-error" role="alert">
                  Scheda non trovata.
                </p>
                <Link className="btn btn-ghost" to="/schede">
                  Torna alle schede
                </Link>
              </>
            ) : creating && !list.some((t) => t.selectable !== false) ? (
              <div className="stack">
                <p className="mute" role="status">
                  L'elenco degli esercizi è ancora vuoto, quindi non si possono creare schede. Controlla la connessione
                  e riprova.
                </p>
                <button className="btn" type="button" onClick={invalidateApi}>
                  Riprova
                </button>
                <Link className="btn btn-ghost" to={back}>
                  {guided ? 'Torna alla guida' : 'Torna alle schede'}
                </Link>
              </div>
            ) : (
              <RoutineEditor
                cancelTo={back}
                key={creating ? id : `${id}-${fetched?.version}`}
                mode="own"
                templates={list}
                original={found ? toEdit(found) : { id: newId, title: '', folder: null, updatedAt: '', exercises: [] }}
                folders={[...new Set(all.flatMap((r) => (r.folder ? [r.folder] : [])))]}
                onReload={() => {
                  discard.current = true
                  setReload((n) => n + 1)
                }}
                onSaved={(routine) => navigate(back, { state: { saved: `Scheda «${routine.title}» salvata.` } })}
              />
            )
          }
        </Loaded>
      )}
    </>
  )
}
