import { HttpError } from '../../shared/hooks/useApi'

export const API = '/api/nutrition'
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Errore sconosciuto')
/** The server will not take this food however often it is sent. */
export const isRefused = (e: unknown) => e instanceof HttpError && e.status === 400
