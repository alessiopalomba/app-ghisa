const sources = import.meta.glob<string>('../**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// The app never names the model behind the coach (#206); only the privacy page says who receives the data.
const allowed = [
  '../shared/ui/PrivacyPage.tsx',
  // Being split by another change: remove these once their strings are reworded.
  '../features/onboarding/components/Interview.tsx',
  '../features/live-workout/pages/LiveWorkoutPage.tsx',
  '../features/routines/pages/ProgramPage.tsx',
  '../features/today/components/DailyCheck.tsx',
]
const comments = /\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm

it('names Claude in no string outside the privacy page', () => {
  const naming = Object.entries(sources)
    .filter(([file]) => !file.includes('.test.') && !allowed.includes(file))
    .filter(([, code]) => /\bClaude\b/.test(code.replace(comments, '')))
    .map(([file]) => file)
  expect(Object.keys(sources).length).toBeGreaterThan(allowed.length)
  expect(naming).toEqual([])
})
