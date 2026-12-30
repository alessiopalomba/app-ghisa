# CLAUDE.md - app-ghisa-ui

Web UI of Ghisa (React, TypeScript, Vite). The rules of the project are in `../app-ghisa/CLAUDE.md` and
`../app-ghisa/docs/visione.md`: read them first. This repository is public.

- Never commit to `main`: branch, pull request, merge only with the checks green.
- `npm test` and `npm run build` before a pull request. Every change comes with tests, with invented data.
- Phone first (iPhone, installed on the Home screen), used in the gym: big targets, few taps, nothing typed gets lost.
- Never read `.env*`. To try it use the throwaway backend (`scripts/try.sh` in app-ghisa) on port 5174, never the one in use.
- Text for the user in Italian; code, commits and pull requests in English.
