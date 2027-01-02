import { Info } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { spokenName } from '../format/exerciseNames'
import { difficultyLabel, equipmentLabel } from '../format/labels'
import { NOT_FOUND, useApi } from '../hooks/useApi'
import { guidePath } from '../offline/offlineCopy'
import type { ExerciseGuide } from '../types/types'
import { ExerciseName } from './ExerciseName'
import { ErrorState, Loaded } from './ui'

/** The source asks to be credited with its address. */
const AUTHOR = 'https://movekit.com'
const LICENCE = 'https://creativecommons.org/licenses/by/4.0/deed.it'

/** The licence named in the text is the link; a text that does not name it gets the link after it. */
function Attribution({ text }: { text: string }) {
  const [source, name, after] = text.split(/(licenza CC BY 4\.0)/i)
  const [before, author, between] = source!.split(/(MoveKit)/)
  return (
    <p className="mute fineprint">
      {before}
      {author && (
        <a className="link" href={AUTHOR} target="_blank" rel="noreferrer">
          {author} ({AUTHOR})
        </a>
      )}
      {between}
      {!name && ' '}
      <a className="link" href={LICENCE} target="_blank" rel="noreferrer">
        {name ?? 'Licenza CC BY 4.0'}
      </a>
      {after}
    </p>
  )
}

function GuideText({ guide }: { guide: ExerciseGuide }) {
  const { description, instructions, difficulty, equipment, attribution } = guide
  return (
    <>
      {description && <p>{description}</p>}
      {instructions.length > 0 && (
        <ol>
          {instructions.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      )}
      {!description && instructions.length === 0 && (
        <p className="mute">Per questo esercizio non c&apos;è ancora una spiegazione.</p>
      )}
      {equipment.length > 0 && <p>Attrezzi: {equipment.map(equipmentLabel).join(', ')}</p>}
      {difficulty && <p>Livello: {difficultyLabel(difficulty)}</p>}
      {attribution && <Attribution text={attribution} />}
    </>
  )
}

/** A sheet over the page, so what one was doing stays as it was. In the body: lists around the button do not style it. */
function GuideSheet({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const guide = useApi<ExerciseGuide>(guidePath(id))
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const sheet = dialog.current!
    // Older engines and the tests have no modal dialog: it still shows.
    if (sheet.showModal) sheet.showModal()
    else sheet.setAttribute('open', '')
    sheet.querySelector('h2')!.focus()
  }, [])
  // Closed before it goes, so the page is no longer inert when the focus goes back to the button.
  const close = () => {
    dialog.current?.close?.()
    onClose()
  }
  return createPortal(
    <dialog
      ref={dialog}
      className="linked-sheet guide-sheet"
      aria-label={`Come si fa: ${spokenName(title)}`}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <h2 tabIndex={-1}>
        <ExerciseName title={title} />
      </h2>
      {guide.status === 'error' && guide.message !== NOT_FOUND ? (
        <ErrorState message="Questa spiegazione non è ancora sul telefono: per scaricarla serve la rete." />
      ) : (
        <Loaded state={guide}>{(data) => <GuideText guide={data} />}</Loaded>
      )}
      <div className="guide-foot">
        <button className="btn btn-ghost" type="button" onClick={close}>
          Chiudi
        </button>
      </div>
    </dialog>,
    document.body,
  )
}

export function GuideButton({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (!open && wasOpen.current) button.current?.focus()
    wasOpen.current = open
  }, [open])
  return (
    <>
      <button
        ref={button}
        className="btn btn-ghost guide-btn live-guide"
        type="button"
        aria-label={`Come si fa: ${spokenName(title)}`}
        onClick={() => setOpen(true)}
      >
        <Info size={16} aria-hidden="true" />
        Come si fa
      </button>
      {open && <GuideSheet id={id} title={title} onClose={() => setOpen(false)} />}
    </>
  )
}
