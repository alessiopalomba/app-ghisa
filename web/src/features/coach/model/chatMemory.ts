import type { ChatMessage } from '../../../shared/types/types'

const KEY = 'ghisa.chat'
const ID_KEY = 'ghisa.chat.id'
const MAX = 20

/**
 * The conversation with Claude, kept for the life of the tab (sessionStorage): changing page or reloading does not lose it, closing
 * the tab does. It holds health talk, so it is not kept longer or sent anywhere else.
 */
export function loadChat(): ChatMessage[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? '[]')
    return Array.isArray(parsed)
      ? parsed
          .filter(
            (m): m is ChatMessage =>
              m != null && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string',
          )
          .slice(-MAX)
      : []
  } catch {
    return []
  }
}

/** The saved chat on the server that the one on screen continues, or null for a new one. */
export function loadChatId(): string | null {
  try {
    return sessionStorage.getItem(ID_KEY)
  } catch {
    return null
  }
}

export function saveChat(history: ChatMessage[], id: string | null = loadChatId()): void {
  try {
    if (history.length === 0 || !id) sessionStorage.removeItem(ID_KEY)
    else sessionStorage.setItem(ID_KEY, id)
    if (history.length === 0) sessionStorage.removeItem(KEY)
    else sessionStorage.setItem(KEY, JSON.stringify(history.slice(-MAX)))
  } catch {
    // Storage blocked or full: the conversation still works, it just is not kept.
  }
}
