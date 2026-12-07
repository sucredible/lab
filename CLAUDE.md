# CLAUDE.md

Homeroom class dashboard for a Korean teacher. UI text is Korean.

- Stack: Vite + TypeScript (strict), no framework. Data lives in localStorage (`homeroom-dashboard-v1`); keep the stored shape backward compatible or migrate it in `parseState`.
- Put pure logic in `src/state.ts` and test it in `tests/`. DOM code goes in feature modules (`timetable.ts`, `submissions.ts`), wired in `main.ts`.
- Before pushing, run `npm run check` and `npm run build`. CI runs the same.
- The repository is public: never commit real student data.
