import type { ReactNode } from 'react'
import type { Answers } from '../../../shared/model/interview'
import type { Injury } from '../../../shared/types/types'
import { FOOD_SCREENS } from './InterviewFoodTopics'
import { HEALTH_SCREEN } from './InterviewHealthTopic'
import { BASIC_SCREENS } from './InterviewTopicsBasic'

export const SCREENS = { ...BASIC_SCREENS, ...HEALTH_SCREEN, ...FOOD_SCREENS } satisfies Record<
  string,
  (answers: Answers, change: (patch: Partial<Answers>) => void, injuries: Injury[]) => ReactNode
>
