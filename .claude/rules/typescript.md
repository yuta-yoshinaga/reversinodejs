---
globs: ["src/**/*.ts", "test/**/*.js"]
---
# TypeScript Development Rules

- Keep the existing `import X = require(...)` and `export = X` style unless the task explicitly changes it.
- Write TSDoc comments (`/** */`, `@param name - text`, `@returns`) on classes, methods and properties, and run `npm run docs`.
- Run `npm run lint` and `npm run typecheck` and resolve findings.
- Follow TDD: write a failing test, make it pass, then refactor.
- Tests use the built `dist/` files; run `npm run build` before tests and keep `dist/` in sync with `src/` using `npm run dist:check`.
- Keep tests deterministic. Fix `Math.random` when testing CPU play.
- Do not add Biome rule exclusions; disabled rules correspond to existing violations in `src/`.
- Remove confirmed dead code encountered during a change.
