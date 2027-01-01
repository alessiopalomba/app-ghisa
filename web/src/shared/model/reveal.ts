/** Brings a box just added or changed into view and puts the focus on its first button. */
export function reveal(box: Element | null | undefined) {
  box?.scrollIntoView?.({ block: 'start' })
  box?.querySelector('button')?.focus({ preventScroll: true })
}
