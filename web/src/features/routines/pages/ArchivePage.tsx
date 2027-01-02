import { ArchiveRestore, ChevronDown, Folder, Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { ConfirmAction } from '../../../shared/feedback/ConfirmAction'
import { SaveStatus } from '../../../shared/feedback/Save'
import { formatDate, formatRest } from '../../../shared/format/format'
import { useApi } from '../../../shared/hooks/useApi'
import type { ArchivedRoutine, RoutineArchiveEntry, RoutineEditExercise } from '../../../shared/types/types'
import { ExerciseName } from '../../../shared/ui/ExerciseName'
import { Empty, Loaded, PageTitle } from '../../../shared/ui/ui'

interface Row {
  templateId: string
  title?: string | null
  restSeconds?: number | null
  sets: unknown[]
}

function ExerciseTable({ exercises }: { exercises: Row[] | RoutineEditExercise[] }) {
  return (
    <table className="table table-compact">
      <thead>
        <tr>
          <th>#</th>
          <th>Esercizio</th>
          <th className="num">Serie</th>
          <th className="num">Recupero</th>
        </tr>
      </thead>
      <tbody>
        {exercises.map((exercise, index) => (
          <tr key={`${exercise.templateId}-${index}`}>
            <td>{index + 1}</td>
            <td>
              <ExerciseName title={exercise.title ?? exercise.templateId} />
            </td>
            <td className="num">{exercise.sets.length}</td>
            <td className="num">{exercise.restSeconds == null ? '–' : formatRest(exercise.restSeconds)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** A closed card: many routines fit a screen, and what can be done with one is at its top. */
function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="panel routine routine-closed">
      <summary>
        <h2>{title}</h2>
        <ChevronDown className="chevron" size={20} aria-hidden="true" />
      </summary>
      {children}
    </details>
  )
}

/** The routines put away, which come back with one tap. */
function Archived({ list, onDone }: { list: ArchivedRoutine[]; onDone: (message: string) => void }) {
  return list.map(({ archivedAt, routine }) => (
    <Card key={routine.id} title={routine.title}>
      <p className="mute">
        Archiviata il {formatDate(archivedAt)}
        {routine.folder && ` · cartella «${routine.folder}»`}
      </p>
      <ConfirmAction
        method="POST"
        path={`/api/own-routines/${routine.id}/restore`}
        icon={ArchiveRestore}
        label="Rimetti tra le schede"
        question={`«${routine.title}» torna tra le schede.`}
        confirm="Sì, rimettila"
        onDone={() => onDone(`«${routine.title}» è di nuovo tra le schede.`)}
      />
      <ExerciseTable exercises={routine.exercises} />
    </Card>
  ))
}

/** The copies made before routines could be archived in Ghisa, grouped by the folder they came from. */
function OldCopies({ list }: { list: RoutineArchiveEntry[] }) {
  const groups = new Map<string, RoutineArchiveEntry[]>()
  for (const entry of list) {
    const folder = entry.folderTitle ?? 'Senza cartella'
    groups.set(folder, [...(groups.get(folder) ?? []), entry])
  }
  return [...groups.entries()].map(([folder, entries]) => (
    <section key={folder} className="stack folder-group" aria-label={folder}>
      <h2 className="folder-title">
        <Folder size={20} aria-hidden="true" />
        {folder}
        <span className="mute">{entries.length === 1 ? '1 copia' : `${entries.length} copie`}</span>
      </h2>
      {entries.map((entry) => (
        <Card key={entry.id} title={entry.title}>
          <p className="mute">Copia del {formatDate(entry.archivedAt)}</p>
          <ConfirmAction
            method="DELETE"
            path={`/api/routine-archive/${entry.id}`}
            icon={Trash2}
            label="Elimina la copia"
            question={`Elimino per sempre la copia di «${entry.title}». Non si può recuperare.${
              entry.hiddenInGhisa && !entry.movedOnHevy ? ' La scheda torna tra quelle da portare in Ghisa.' : ''
            }`}
            confirm="Sì, elimina per sempre"
          />
          <ExerciseTable exercises={entry.exercises} />
        </Card>
      ))}
    </section>
  ))
}

export function ArchivePage() {
  const archived = useApi<ArchivedRoutine[]>('/api/own-routines/archived')
  const copies = useApi<RoutineArchiveEntry[]>('/api/routine-archive')
  const [message, setMessage] = useState<string>()
  return (
    <>
      <PageTitle className="routine-page-title" title="Archivio" subtitle="Le schede messe da parte: niente va perso" />
      <SaveStatus saved={message} />
      <Loaded state={archived}>
        {(list) => (
          <Loaded state={copies}>
            {(old) =>
              list.length === 0 && old.length === 0 ? (
                <Empty>
                  Nessuna scheda in archivio. Ci finiscono le schede che archivi e quelle delle fasi chiuse.
                </Empty>
              ) : (
                <div className="stack">
                  <Archived list={list} onDone={setMessage} />
                  <OldCopies list={old} />
                </div>
              )
            }
          </Loaded>
        )}
      </Loaded>
    </>
  )
}
