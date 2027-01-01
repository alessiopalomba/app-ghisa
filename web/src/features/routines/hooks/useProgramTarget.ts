import { NOT_FOUND, useApi } from '../../../shared/hooks/useApi'
import { archivedByAdvance } from '../../../shared/model/phaseRoutines'
import type { OwnRoutine, Plan } from '../../../shared/types/types'

/** Where the routines of a program go: the phase asked for, else the one being followed. Without a plan, one is made. */
export function useProgramTarget(planId?: string | null, phaseId?: string | null, from?: string | null) {
  const plan = useApi<Plan>('/api/plans/active')
  const own = useApi<OwnRoutine[]>('/api/own-routines')
  const planData = plan.status === 'ok' ? plan.data : null
  const phase = planData && planId === planData.id ? planData.phases.find((p) => p.id === phaseId) : undefined
  // From the banner of the change of phase: the confirm also passes this one and archives its routines.
  const leaving = phase ? planData?.phases.find((p) => p.id === from) : undefined
  const closing = leaving?.state === 'ENDED' ? undefined : leaving
  const archives =
    closing && planData
      ? archivedByAdvance(planData, closing, own.status === 'ok' && Array.isArray(own.data) ? own.data : [])
      : 0
  return {
    planData,
    phase,
    target: phase ?? planData?.phases?.find((p) => p.state !== 'ENDED'),
    closing,
    archives,
    noPlan: plan.status === 'error' && plan.message === NOT_FOUND,
    loading: plan.status === 'loading',
  }
}
