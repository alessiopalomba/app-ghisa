/**
 * What the phone keeps to work without network (issue #61): the last answer of the few calls a workout needs, and who
 * was using the app. All of it goes at logout.
 */
const PREFIX = 'ghisa.copy:'
const KEPT = /^\/api\/(me|own-routines|routines(\/[^/]+)?|exercise-templates|last-sets|routine-folders|routine-archive|plans\/active|workouts)$/

export const isKept = (path: string) => KEPT.test(path)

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
    if (before !== null && before !== email) forget('ghisa.draft.')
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

/** At logout: everything about the user (copies, workouts, chat). The theme stays. */
export function forgetPersonalData(): void {
  forget('ghisa.')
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
