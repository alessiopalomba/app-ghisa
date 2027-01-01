import { italianName } from '../lib/exerciseNames'

/** An exercise as the user reads it: the Italian name, and the English one beside it, small and in another colour. */
export function ExerciseName({ title, id }: { title: string; id?: string | null }) {
  // Ghisa's catalogue (ids "gx-") is already in Italian: a word shared with Hevy's English titles must not rename it.
  const it = id?.startsWith('gx-') ? undefined : italianName(title)
  if (!it) return <span className="ex-name">{title}</span>
  return (
    <span className="ex-name">
      <span className="ex-it">{it}</span>
      <small className="ex-en" lang="en">
        {title}
      </small>
    </span>
  )
}
