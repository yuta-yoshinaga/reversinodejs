---
trigger: always_on
---
# Contract Rules

Absolute conditions for delegated tasks:

- **Do not commit**: never run `git commit`.
- **Preserve uncommitted changes**: never run `git reset`, `git checkout --`, `git stash`, `git restore`, or `git push`. “Do not touch this file” means do not edit it, never revert it.
- **Delete temporary files**: remove work files such as `patch_*.sh` and `grep_output.txt` when done.
- **Implementation and unit test together**: always add a unit test in the same change when adding or modifying implementation (required).
- **Verify first**: compile and run what you wrote before reporting. For this repository, use `npm run build`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run dist:check` as applicable. Tests read `dist/`, so run the build first.
- **Restore negative controls**: if you add `if (true)`, commented-out code, or another negative control, restore it and rerun the test in the restored state.
- **Separate startup errors**: if a command fails to start (missing module, binary, or wrong directory), report a setup error, not a failure of the thing being tested.
- **Search commands**: use `grep -rn`; `rg` (ripgrep) is not installed.
- **Report final state**: finish by reporting `git status --porcelain` and `git log --oneline -1`.
- **Incorrect conditions**: if an instruction's condition seems wrong, do not silently adjust the numbers or implementation; explain why and stop.
