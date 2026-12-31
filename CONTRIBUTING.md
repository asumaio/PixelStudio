# Contributing

Thanks for helping. For larger changes, open an issue first so we can agree on the approach.

How to run the project, how the code is laid out, the conventions and the tests are in
[docs/development.md](docs/development.md).

## Branches and pull requests

`main` is what runs on the live site, so it only receives finished work.

1. Branch from an up-to-date `main`, named after the change: `feat/…`, `fix/…`, `perf/…`, `ui/…`, `docs/…` or `chore/…`.
2. Keep one subject per branch, so that it can be reviewed and reverted on its own.
3. Open a pull request. CI runs the lint, the type check and all the tests.
4. Merge with **Squash and merge** once CI passes, then delete the branch.

The weekly community vote workflow also commits its pictures to `main`.
