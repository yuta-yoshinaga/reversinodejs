# ReversiNodejs

## Overview

ReversiNodejs is an Express Reversi application. `src/index.ts` serves `public/` at `/` and handles `POST /FrontController` commands with `func` values `setSetting`, `resume`, `redraw`, `reset`, `reversiPlay`, and `undo`. The default port is 3000; set `PORT` to choose another port. Game state is stored in express-session's default MemoryStore, which is lost when the server restarts or after 30 minutes without a command, and in the `reversi-game` cookie, which then brings the game back.

## Required tools

- Node.js and npm. `.node-version` sets the version for CI and Render, so a change there changes the site too. Without the file, Render falls back to Node.js 14 and npm 6, which cannot read this lock file. Do not set `NODE_VERSION` on Render: it overrides the file.
- `jq` and `python3` for repository hooks.

## Commands

```sh
npm ci
npm run build
npm test
node --test test/Reversi.test.js
npm run coverage  # dist/ line and branch coverage must each be at least 80%
npm run lint
npm run typecheck
npm run docs  # needs npm ci --prefix typedoc
scripts/shared-page.sh check  # requires network access
PORT=8080 npm start
npm run dev
for t in .claude/hooks/*.test.sh .claude/hooks/lib/*.test.sh .agents/hooks/*.test.sh; do bash "$t" || echo "FAIL $t"; done
```

## Architecture

- The source uses `import X = require(...)` and `export = X`, so `dist/` stays CommonJS.
- `src/` is documented with TSDoc comments in Japanese. `.github/workflows/api-docs.yml` builds them with TypeDoc and publishes https://yuta-yoshinaga.github.io/reversinodejs/ on every push to `develop`; an undocumented class, method or property, or an unknown tag, fails the build. List a new class in `typedoc/index.ts`. `typedoc/` has its own package because TypeDoc needs TypeScript 6. Do not commit `_site/`.
- `Reversi` implements board state and rules. `ReversiPlay` coordinates turns, settings, CPU play, and callbacks. `ReversiConst` defines game constants. `ReversiHistory` records one move (color and point); `ReversiPoint` stores a coordinate. `ReversiSetting` holds game settings.
- `ReversiSearch` provides look-ahead for `DEF_TYPE_HARD` and `DEF_TYPE_FAIR`; its budget counts work rather than time.
- `ReversiPlayDelegate` forwards game events through `ReversiPlayInterface`; `ReversiPlayInterfaceImpl` creates JSON function callbacks. `CallbacksJson` contains those callbacks, `FuncsJson` represents one callback, and `ResJson` is the HTTP response shape.
- `ReversiPlay.replay` rebuilds a game from its moves, for `undo` and `restore`. `restore` treats the moves as untrusted input.
- **Do not commit `dist/`.** `npm install` and `npm ci` build it through the `prepare` script, and Render relies on that: it runs `npm install` and then `node dist/index.js`. So Render must install the development dependencies too: do not set `NODE_ENV=production` or `NPM_CONFIG_OMIT` there. `npm test` and `npm run coverage` build first, so do not run both at the same time; `node --test` alone does not build.
- `src/index.ts` configures express-session with the default in-memory store; `SESSION_SECRET` sets the session secret, and an unset or empty value generates a new secret at each startup. It rejects cross-origin POST requests and uses secure, HTTP-only, SameSite=Lax cookies behind the HTTPS proxy. `reversiPlay`, `reset`, `redraw`, and `undo` return 409 when neither session nor cookie has a game.
- A session lasts 30 minutes from its last command: `rolling` renews its cookie with every response, and a timer calls `store.all()`, because MemoryStore removes an expired session only when it reads it. Every response, static files included, has `X-Content-Type-Options: nosniff` and `Referrer-Policy: same-origin`.
- `GameCookie` writes the settings and the moves of an unfinished game into the `reversi-game` cookie, as reversigo does (its ADR-0002). The value is not signed, so treat it as untrusted input. The game of the session wins over the cookie. A change of the fields needs a new format number.
- `setSetting` and `resume` return 400 for invalid settings without changing the game, and accept board sizes from 6 to 16.
- `public/` is copied from [reversigo](https://github.com/yuta-yoshinaga/reversigo); fix shared page changes there. `scripts/shared-page.version` records the version, and update it with `scripts/shared-page.sh sync <tag>`. `public/` has no files of its own; only `index.html` differs, by the lines that the script replaces. Use `features: ['resume', 'redraw', 'undo', 'changeSettings', 'Moves', 'GameResult', 'Type3']`. Do not specify a dialect; this server speaks the current format.

## Testing

`test/Reversi.test.js` covers board rules. `test/search.test.js` checks the look-ahead search; `test/search.json` records correct moves found by reversigo v1.8.3. `test/golden.test.js` plays twelve games to completion and compares every response with `test/golden.json`, with `Math.random` fixed. `test/server.test.js` starts the real server; `startServerWithClock` gives it a clock that the test moves, for the time limit of the sessions. `test/result.test.js` checks the game result event and its record parameters. A golden test failure means behavior changed. Regenerate the fixture only for an intended behavior change with `UPDATE_GOLDEN=1 npm test`, and explain why in the commit.
`test/page.test.js` checks that the files of the page exist and that it starts with the options of this server. `test/resume.test.js` checks that games continue and redraw after a reload. `test/cookie.test.js` checks the game cookie. `test/undo.test.js` checks the move list, undo, and restoring a game from its moves.
The `Tests` CI job also runs `scripts/browser-test.sh` against reversigo's live browser test; it checks a local server on port 18080.

Lint runs Biome only; it does not format code. Rules disabled in `biome.json` are rules the current `src/` violates; do not disable additional rules.

## Git workflow

- `develop` is the default branch and pull request target.
- A push to `master` deploys production at https://reversinodejs.onrender.com when it changes a file of the site. `develop` has no site, so check a change locally before the release. Every push to `master` creates a tag and GitHub Release through `release-tag.yml`.
- The Build Filters of the Render service list the files of the site: `package.json`, `package-lock.json`, `.node-version`, `tsconfig.json`, `src/**` and `public/**`. When the build or the server starts to use another file, add its path to the service. Otherwise a change to that file alone does not deploy, and Render reports no error.
- The health check path of the service is `/`. It must keep answering 200 without starting a session.
- `GET /version` returns `RENDER_GIT_COMMIT` (or `unknown`) without creating a session. `scripts/verify-deploy.sh` checks production after pushes to `master` and daily; keep its `site_files` aligned with the Render Build Filters.
- `render services update` clears the Build Filters when the command does not name them. Pass every `--build-filter-path` and `--health-check-path /` with each update, and compare the service JSON before and after.
- `develop` and `master` accept a pull request only after Hook Tests, Lint, Tests, Shared Page, Analyze (javascript-typescript, none) and CodeQL pass, and `develop` also needs Build API Docs. Before a pull request renames or removes one of these jobs, change the branch protection, or no pull request can be merged.
- Commit, push, and pull request merge require an explicit instruction from the user in that session.
- Use Conventional Commits: `<type>[optional scope]: <description>`.

## Updates

- A weekly workflow checks the latest reversigo release and opens a pull request to update the shared page. If the update stalls, it opens an issue. Closing a pull request skips that release, and updates are never merged automatically.
- Renovate (`renovate.json`) opens pull requests against `develop` every Monday between 00:00 and 09:00 Asia/Tokyo. It waits seven days after release and does not merge updates automatically.
- Dependabot is limited to vulnerability fixes; its configuration is managed in repository settings, so do not add `dependabot.yml`.
- Release Actions updates need a separate pull request because their workflows cannot be tested by pull request CI.
- Renovate holds TypeScript major updates only in `typedoc/` because TypeDoc does not support TypeScript 7 yet, and skips nodemon 3.1.12 to 3.1.14 because they rely on a `minimatch` version with a reported vulnerability.

## Hooks and skill routing

Hooks in `.claude/hooks/`: `bulk-add-guard`, `git-restore-guard`, `proc-kill-guard`, `unquoted-heredoc-backtick-guard`, `worktree-branch-guard`, `commit-sanity`, and `npm-gate`. `npm-gate` runs lint, typecheck and test in parallel on commit, and checks for conflict markers in a one-line `git add && git commit` command. `git commit -a`, `-p`, and `<path>` are blocked; run `git add <file>` first.

Shared hooks here are copies of the versions in `repo-standards`. Make shared hook changes there, then update this repository with `scripts/shared-hooks.sh sync <SHA>`; CI checks the copies. The shared file list is `.claude/hooks/shared-hooks.manifest`. `npm-gate` is specific to this repository.

Hooks run before a command is approved, so start Python with `-I`, and in another repository do not run git commands that read the work tree (`status`, `diff`, `ls-files`): they start the program in its `core.fsmonitor`. `.agents/hooks/git-safety-guard` and `git-restore-guard` share the shell parser `.claude/hooks/lib/shell_segments.py`.

Use the `land-pr` skill to prepare and land a pull request, the `mutation-proof` skill to show a test catches a regression, and the `vacuous-test-hunter` agent to review test assertions. TypeScript rules are in `.claude/rules/typescript.md`.

## Known debt

`strict` is off in `tsconfig.json`, and `src/index.ts` and parts of `ReversiPlay` use `any` types.
