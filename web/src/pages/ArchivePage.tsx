import { ArrowLeft, CloudCheck, Eye, EyeOff, Folder, HardDrive, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ConfirmAction } from '../components/ConfirmAction'
import { ExerciseName } from '../components/ExerciseName'
import { Empty, Loaded, PageTitle, Panel } from '../components/ui'
import { formatDate, formatRest } from '../lib/format'
import type { RoutineArchiveEntry } from '../lib/types'
import { useApi } from '../lib/useApi'

/** The copies grouped by the Hevy folder they came from, the newest folder first. */
function groupByFolderTitle(list: RoutineArchiveEntry[]): [string, RoutineArchiveEntry[]][] {
  const groups = new Map<string, RoutineArchiveEntry[]>()
  for (const entry of list)
    groups.set(entry.folderTitle ?? 'Senza cartella', [
      ...(groups.get(entry.folderTitle ?? 'Senza cartella') ?? []),
      entry,
    ])
  return [...groups.entries()]
}

/** The routines of finished phases: the copy Ghisa kept, whether or not Hevy has moved them to its Archivio folder. */
export function ArchivePage() {
  const archive = useApi<RoutineArchiveEntry[]>('/api/routine-archive')
  return (
    <>
      <PageTitle
        title="Archivio"
        subtitle="Le schede delle fasi finite: Ghisa ne tiene una copia completa, niente va perso"
      />
      <div className="panel-actions">
        <Link className="btn btn-ghost" to="/schede">
          <ArrowLeft size={16} aria-hidden="true" />
          Le schede attive
        </Link>
      </div>
      <Loaded state={archive}>
        {(list) =>
          list.length === 0 ? (
            <Empty>Nessuna scheda in archivio. Si archivia dalla pagina Piano, quando una fase è finita.</Empty>
          ) : (
            <div className="stack">
              {groupByFolderTitle(list).map(([folder, entries]) => (
                <section key={folder} className="stack folder-group" aria-label={folder}>
                  <h2 className="folder-title">
                    <Folder size={20} aria-hidden="true" />
                    {folder}
                    <span className="mute">{entries.length === 1 ? '1 scheda' : `${entries.length} schede`}</span>
                  </h2>
                  {entries.map((entry) => (
                    <Panel
                      key={entry.id}
                      title={entry.title}
                      actions={
                        entry.movedOnHevy ? (
                          <span className="chip-static">
                            <CloudCheck size={14} aria-hidden="true" />
                            &nbsp;Anche su Hevy, in «Archivio»
                          </span>
                        ) : entry.hiddenInGhisa ? (
                          <span className="chip-static">
                            <EyeOff size={14} aria-hidden="true" />
                            &nbsp;Nascosta in Ghisa, su Hevy è dov'era
                          </span>
                        ) : (
                          <span className="chip-static">
                            <HardDrive size={14} aria-hidden="true" />
                            &nbsp;Solo la copia in Ghisa
                          </span>
                        )
                      }
                    >
                      <p className="mute">Archiviata il {formatDate(entry.archivedAt)}</p>
                      <table className="table">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Esercizio</th>
                            <th className="num">Serie</th>
                            <th className="num">Recupero</th>
                          </tr>
                        </thead>
                        <tbody>
                          {entry.exercises.map((exercise, index) => (
                            <tr key={`${exercise.templateId}-${index}`}>
                              <td>{index + 1}</td>
                              <td>
                                <ExerciseName title={exercise.title ?? exercise.templateId} />
                              </td>
                              <td className="num">{exercise.sets.length}</td>
                              <td className="num">
                                {exercise.restSeconds == null ? '–' : formatRest(exercise.restSeconds)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {entry.hiddenInGhisa && !entry.movedOnHevy ? (
                        <ConfirmAction
                          method="DELETE"
                          path={`/api/routine-archive/${entry.id}`}
                          icon={Eye}
                          label="Mostra di nuovo tra le schede"
                          question="Tolgo la copia dall'archivio e la scheda ricompare tra le schede di Ghisa. Su Hevy non cambia niente."
                          confirm="Sì, mostrala"
                        />
                      ) : (
                        <ConfirmAction
                          method="DELETE"
                          path={`/api/routine-archive/${entry.id}`}
                          icon={Trash2}
                          label="Cancella la copia"
                          question={`Cancello per sempre la copia di «${entry.title}» dall'archivio di Ghisa. Non si può recuperare. Su Hevy non cambia niente${entry.movedOnHevy ? ': la scheda resta nella cartella «Archivio»' : ''}.`}
                          confirm="Sì, cancella per sempre"
                        />
                      )}
                    </Panel>
                  ))}
                </section>
              ))}
            </div>
          )
        }
      </Loaded>
    </>
  )
}
