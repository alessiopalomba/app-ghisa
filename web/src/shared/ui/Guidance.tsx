import { useIsAdmin } from '../api/AuthGate'
import { guidance } from '../model/nutrition'

export function Guidance() {
  return <p className="mute fineprint">{guidance(useIsAdmin())}</p>
}
