import { guidance } from '../lib/nutrition'
import { useIsAdmin } from './AuthGate'

export function Guidance() {
  return <p className="mute fineprint">{guidance(useIsAdmin())}</p>
}
