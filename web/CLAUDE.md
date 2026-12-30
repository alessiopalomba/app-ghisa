# Web rules

React, TypeScript, Vite. The rules of the project are in `../CLAUDE.md` and `../docs/visione.md`.

- `npm run lint`, `npm test` and `npm run build` before a pull request (`npm run format` fixes the layout).
- The API types are generated: never edit `src/lib/schema.d.ts`; `src/lib/types.ts` gives them the app's names.
- `npm test` measures coverage and fails below 90% of lines or 84% of branches (to be raised to 85%).
- Every change comes with tests, with invented data.
- Phone first (iPhone, installed on the Home screen), used in the gym: big targets, few taps, nothing typed gets lost.
- Never read `.env*`. To try it use the throwaway backend (`../scripts/try.sh`) on port 5174, never the one in use.
- Text for the user in Italian; code, commits and pull requests in English.
