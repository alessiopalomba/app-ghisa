# Web rules

React, TypeScript, Vite. The rules of the project are in `../CLAUDE.md` and `../docs/visione.md`.

- `npm run lint`, `npm test` and `npm run build` before a pull request (`npm run format` fixes the layout).
- The API types are generated: never edit `src/shared/types/schema.d.ts`; `src/shared/types/types.ts` gives them the app's names.
- `npm test` measures coverage and fails below 90% of lines or 84% of branches (to be raised to 85%).
- Every change comes with tests, with invented data.
- Phone first (iPhone, installed on the Home screen), used in the gym: big targets, few taps, nothing typed gets lost.
- Never read `.env*`. To try it use the throwaway backend (`../backend/scripts/try.sh`) on port 5174, never the one in use.
- Text for the user in Italian; code, commits and pull requests in English.

## Layout of `src`

```
app/        main, App, layout/ (bars and shell), routes/ (pages that put several features together)
features/   one folder each: pages/, components/, hooks/, model/ (rules without React), <feature>.css
shared/     ui/, feedback/, api/, hooks/, offline/, format/, model/ (rules used by several features), types/
styles/     tokens.css, base.css, components.css (global rules)
testing/    test setup and the layout check
```

- Imports go `shared` -> `features` -> `app`, and a feature never imports another. What two features need moves to
  `shared`; a page made of several features goes in `app/routes`.
- Stylesheets: `app/styles.css` is the only list of them and its order is the cascade (styles, shared, features,
  app). A feature's rules go in its file, rules several features use in `shared/shared.css`, the bars and the shell
  in `app/app.css`. A rule that must override one of a later file belongs in that file.
- No `index.ts` re-exporting a folder. Tests sit next to what they test; tests are exempt from the import direction.
- `testing/dependencies.test.ts` checks these rules.
