/**
 * What the phone keeps to work without network (issue #61): the last answer of the few calls a workout needs, and who
 * was using the app. All of it goes at logout.
 */
const PREFIX = 'ghisa.copy:'
const KEPT =
  /^\/api\/(me|own-routines(\/(archived|pending))?|routines(\/[^/]+)?|exercise-templates(\/[^/]+)?|last-sets|injuries|routine-folders|routine-archive|plans\/active|workouts|week\/(schedule|morning|morning\/days|runs|checks|agenda\?zone=[^&]+))$/

export const isKept = (path: string) => KEPT.test(path)

export const guidePath = (id: string) => `/api/exercise-templates/${encodeURIComponent(id)}`

export function readCopy<T>(path: string): T | undefined {
  try {
    const text = localStorage.getItem(PREFIX + path)
    return text == null ? undefined : (JSON.parse(text) as T)
  } catch {
    return undefined
  }
}

const emailOf = (me: unknown) => (me as { email?: string | null } | undefined)?.email

export function keepCopy(path: string, data: unknown): void {
  if (path === '/api/me') forgetDraftsOfOthers(emailOf(data) ?? '')
  // Another account: what was kept for the previous one goes.
  const before = path === '/api/me' ? readCopy(path) : undefined
  if (before !== undefined && emailOf(before) !== emailOf(data)) dropCopies()
  try {
    localStorage.setItem(PREFIX + path, JSON.stringify(data))
  } catch {
    // No room: the app works, only not without network.
  }
}

function forget(prefix: string): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) localStorage.removeItem(key)
  } catch {
    // Storage blocked: nothing was kept.
  }
}

/** Drafts hold health data. The owner is kept apart from the copies, which an expired session drops. */
function forgetDraftsOfOthers(email: string): void {
  try {
    const before = localStorage.getItem('ghisa.account')
    // No account kept (logged out, or cleared): whatever is left is nobody's to read.
    if (before !== email) forget('ghisa.draft.')
    localStorage.setItem('ghisa.account', email)
  } catch {
    // Storage blocked: nothing was kept.
  }
}

/** True if someone logged in from this browser and has not logged out: the login page then says why it is back. */
export function wasLoggedIn(): boolean {
  try {
    return Boolean(localStorage.getItem('ghisa.account'))
  } catch {
    return false
  }
}

export const dropCopy = (path: string) => forget(PREFIX + path)
export const dropCopies = () => forget(PREFIX)

/** On a shared phone: the workouts another account has not sent yet. They are theirs, not for this logout to drop. */
function othersUnsent(email: string): [string, string][] {
  const another = (item: { owner?: string | null } | null) => typeof item?.owner === 'string' && item.owner !== email
  const kept: [string, string][] = []
  try {
    const outbox = (JSON.parse(localStorage.getItem('ghisa.outbox') ?? '[]') as { owner?: string | null }[]).filter(
      another,
    )
    if (outbox.length > 0) kept.push(['ghisa.outbox', JSON.stringify(outbox)])
    const active = localStorage.getItem('ghisa.workout')
    if (active && another(JSON.parse(active) as { owner?: string | null })) kept.push(['ghisa.workout', active])
  } catch {
    // Unreadable or blocked: nothing to keep.
  }
  return kept
}

/** At logout: everything about the user (copies, workouts, chat). The theme stays. */
export function forgetPersonalData(email?: string | null): void {
  const others = email ? othersUnsent(email) : []
  forget('ghisa.')
  try {
    for (const [key, value] of others) localStorage.setItem(key, value)
  } catch {
    // No room: they were there a moment ago.
  }
  try {
    sessionStorage.clear()
  } catch {
    // Storage blocked.
  }
  void markWorkout(false)
}

/** Tells the service worker whether a workout is under way: it cannot read localStorage. */
export async function markWorkout(underWay: boolean): Promise<void> {
  if (typeof caches === 'undefined') return
  try {
    const flags = await caches.open('ghisa-flags')
    if (underWay) await flags.put('/workout', new Response(''))
    else await flags.delete('/workout')
  } catch {
    // Without the flag the page just comes from the network.
  }
}
