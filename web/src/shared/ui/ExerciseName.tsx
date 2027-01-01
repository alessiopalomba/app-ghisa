import { italianName } from '../format/exerciseNames'

/** An exercise as the user reads it: the Italian name, and the English one beside it, small and in another colour. */
export function ExerciseName({ title }: { title: string }) {
  const it = italianName(title)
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
