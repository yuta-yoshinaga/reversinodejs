---
globs: ["src/**/*.ts", "test/**/*.js"]
---
# TypeScript Development Rules

- Keep the existing `import X = require(...)` and `export = X` style unless the task explicitly changes it.
- Write TSDoc comments (`/** */`, `@param name - text`, `@returns`) on classes, methods and properties, and run `npm run docs`.
- Run `npm run lint` and `npm run typecheck` and resolve findings.
- Follow TDD: write a failing test, make it pass, then refactor.
- Tests use the built `dist/` files. `npm test` builds them first; before `node --test`, run `npm run build`. Do not commit `dist/`.
- Keep tests deterministic. Fix `Math.random` when testing CPU play.
- Do not add Biome rule exclusions; disabled rules correspond to existing violations in `src/`.
- Remove confirmed dead code encountered during a change.
