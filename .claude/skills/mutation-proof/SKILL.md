---
name: mutation-proof
description: Prove a Node `node --test` test detects a targeted code change by running it once with a literal mutation and again after restoration.
allowed-tools: Read, Grep, Glob, Bash
argument-hint: "<file> <old-literal> <new-literal> -- <test command...>"
---

# Mutation Proof

Use this after adding a test that claims to cover a branch:

```bash
bash .claude/skills/mutation-proof/scripts/mutate.sh dist/Reversi.js 'this.revMasuSts(color, y, x);' '' -- node --test test/Reversi.test.js
```

Choose a mutation that breaks the behavior asserted by the test. The literal must match exactly once; zero or multiple matches abort. The script restores the original file before the second run and on interruption.

`PROVEN` means the mutated run failed and the restored run passed. Any nonzero exit counts as a failure, so read the output: a syntax or startup error under mutation proves nothing. `NOT PROVEN` means the test passed under mutation. `BROKEN BASELINE` means the restored test failed. The script reads the failure count from `ℹ fail N` (spec reporter) or `# fail N` (tap reporter); either missing summary means zero. More than the default three failures triggers a collateral failure warning. Set `MUTATION_MAX_FAILURES` to change that threshold.

Tests in this repository read `dist/`, so mutate a `.js` file under `dist/`. Mutating `src/` does not affect these tests and should produce `NOT PROVEN`.
`dist/` is not committed: run `npm run build` first. Use `node --test`, not `npm test`, because `npm test` rebuilds `dist/` and removes the mutation.
