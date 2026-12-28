---
trigger: always_on
---
# Node Rules

- Run `npm run lint` and resolve findings.
- Run `npm run typecheck` and resolve findings.
- Use TDD: Red, Green, Refactor.
- Run `npm test`; tests read `dist/`, so run `npm run build` first.
- Keep `dist/` synchronized with source by running `npm run build` after source changes and checking with `npm run dist:check`.
- Run `npm run coverage`; dist line and branch coverage must each be at least 80%.
- Keep tests deterministic. Fix `Math.random` when testing CPU play.
- Remove confirmed dead code when encountered.
