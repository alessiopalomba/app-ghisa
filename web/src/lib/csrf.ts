/** The anti-forgery token the backend hands out as a cookie; every POST and PUT sends it back in a header (ADR 0021). */
export function csrfHeaders(cookie: string = document.cookie): Record<string, string> {
  const match = cookie.split('; ').find((part) => part.startsWith('XSRF-TOKEN='))
  return match ? { 'X-XSRF-TOKEN': decodeURIComponent(match.slice('XSRF-TOKEN='.length)) } : {}
}
