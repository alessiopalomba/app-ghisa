import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toDate } from '../../../shared/format/format'
import { MEALS, type MealType, shiftDate } from '../../../shared/model/nutrition'
import { Guidance } from '../../../shared/ui/Guidance'
import { Chips, PageTitle, Panel } from '../../../shared/ui/ui'
import { AddFood } from '../components/AddFood'
import { CopyPrevious } from '../components/CopyPrevious'
import { DayTotals, DayView } from '../components/FoodDiary'
import { SavedMeals } from '../components/SavedMeals'
import { useToday } from '../hooks/useToday'
import { mealNow } from '../model/foodRules'

const mealOptions = Object.entries(MEALS).map(([value, label]) => ({ value: value as MealType, label }))
const MEAL_FORM = 'segna-pasto'
export function FoodPage() {
  const [params, setParams] = useSearchParams()
  const today = useToday()
  const asked = params.get('giorno')
  const date = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(toDate(asked).getTime()) ? asked : today
  const [picked, setPicked] = useState(() => ({ on: today, meal: mealNow() }))
  const meal = picked.on === today ? picked.meal : mealNow()
  const setMeal = (value: MealType) => setPicked({ on: today, meal: value })
  const go = (days: number) => {
    const next = shiftDate(date, days)
    setParams(next === today ? {} : { giorno: next }, { replace: true })
  }
  const title =
    date === today
      ? 'Oggi'
      : date === shiftDate(today, -1)
        ? 'Ieri'
        : toDate(date).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })
  return (
    <>
      <PageTitle title="Cibo" />
      <div className="day-nav">
        <button className="btn btn-ghost btn-icon" type="button" aria-label="Giorno precedente" onClick={() => go(-1)}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <h2 aria-live="polite">{title}</h2>
        <button className="btn btn-ghost btn-icon" type="button" aria-label="Giorno successivo" onClick={() => go(1)}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <DayTotals key={`totali/${date}`} date={date} />
      {/* The coach's suggestion for this meal goes here. */}
      <section id={MEAL_FORM} className="meal-form" tabIndex={-1} aria-label="Segna un pasto">
        <Panel title="Segna un pasto">
          <div className="stack">
            <CopyPrevious key={date} date={date} />
            <Chips label="Pasto" options={mealOptions} value={meal} onChange={setMeal} />
            <SavedMeals key={`${date}/${meal}`} date={date} meal={meal} />
            <AddFood date={date} meal={meal} />
          </div>
        </Panel>
      </section>
      <DayView key={`diario/${date}`} date={date} today={date === today} />
      <Guidance />
    </>
  )
}
