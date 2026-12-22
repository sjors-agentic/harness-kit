# Engineering

This file describes how to build and check this repo. `AGENTS.md` holds the rules for changing it (byte-stable output, no runtime dependencies, release versioning).

## Stack

| Part | Version | Use |
| --- | --- | --- |
| bun | 1.4.5 | Runtime for the TypeScript source (no build step), package manager, test runner. Pinned in `.mise.toml`, `package.json` and the reusable workflows' `bun-version` input; keep them equal. |
| TypeScript | 7.0.2 | Type check only (`tsc`, no emit). |
| Task | 3.55.0 | The task runner. It wraps every script, and its shared tasks come from ci-workflows at an exact tag (`Taskfile.yml`, `.taskrc.yml`). Pinned in `.mise.toml`. |
| mise | 2026.11.10 | Installs bun, task and node from `.mise.toml`, locally and in `ci.yml` (through the shared workflows' setup-ci) and bun and task in `publish.yml` (`jdx/mise-action`, SHA-pinned). Its own version is the action's `version` input. |
| Node | 26.13 or later in the release workflows (`engines`: `>=24.10`) | Installed by mise from `.mise.toml` in `ci.yml`, and by `actions/setup-node` in `publish.yml`. It runs semantic-release, which needs 26.13 or later, and gives `publish.yml` its npm. `engines` is the floor for the published package, not the release runtime. |
| semantic-release | 26.0.2 | Tags `vX.Y.Z`, writes the changelog, publishes. |

Dependencies are dev-only and locked in `bun.lock`. The package has no runtime dependencies.

## Layout

See the Layout section of `AGENTS.md`. Source is in `src/`, vendored runtime modules in `runtime/`, tests and fixtures in `tests/`, reusable and own workflows in `.github/workflows/`.

## Commands

| Task | Runs |
| --- | --- |
| `task ts-install` | `bun install --frozen-lockfile` |
| `task test` | the frozen install, then `bun test` |
| `task check` | the frozen install, then `tsc`; `ci.yml`'s lint job runs it |
| `task pack-check` | `bun run pack-check`: packs the tarball, installs it with bun, runs the CLI |
| `task release-cli-check` | `bunx --no-install semantic-release --version`: starts the release CLI under this Node |
| `task test-and-pack` | `bun test`, then `pack-check` and `release-cli-check`: the CI test job |
| `task verify` | `check`, `test`, `pack-check`, `release-cli-check` |
| `task release-dry-run` | `semantic-release --dry-run` on the current branch, with npm publishing off. Needs `GITHUB_TOKEN` |
| `task typecheck` | `bun run typecheck` (`tsc`); `publish.yml` runs it before the release |
| `task release` | `bunx semantic-release`; only `publish.yml` runs it |

`task verify` is the CI gate, and `ci.yml` calls the `check` and `test-and-pack` tasks (`test-and-pack` runs `bun test`, `pack-check` and `release-cli-check`), so a green `task verify` (which includes `release-cli-check`, the release CLI start under Node 26.13 or later) predicts a green CI run. `publish.yml` calls the `ts-install`, `test`, `typecheck` and `release` tasks. The `package.json` scripts (`test`, `typecheck`, `pack-check`) stay as the commands the tasks run. There is no build step and no linter; `check` is the type check.

## Consumers on either lockfile

A consumer migrates from npm to bun on its own schedule, so the tooling reads the lockfile:

- `check.yml` runs `bun install --frozen-lockfile` when `bun.lock` (or `bun.lockb`) exists, and `npm ci` otherwise. `scripts/install-deps.sh` is the tested source of that dispatch; `check.yml` and the GitLab template embed its body, and `tests/install-deps.test.ts` keeps the copies equal. The rest of the job runs under bun either way.
- `harness-kit update` uses bun when a bun lockfile exists, npm when only `package-lock.json` exists, and bun when neither does (`src/package-manager.ts`).
- `templates/gitlab-deps-bump.yml` chooses `bun install --frozen-lockfile` or `npm ci` the same way.
- The Renovate preset's `harness-kit` group covers the `bun` and `npm` managers.

## Approved departures

Bun is the default for installing, running scripts and tests. Three places use npm:

- Publishing stays on npm. In `publish.yml`, semantic-release tags the release with its npm publish off. The shared `sjors-agentic/ci-workflows/actions/publish-npm` action then runs `npm publish --provenance` on the tag, after npm is upgraded. It reads the tag through `.github/release-families.yml`. It publishes only the tag that this run's semantic-release created: a small plugin (`scripts/release-tag-output.mjs`) writes it to the step output, so a run that releases nothing publishes nothing, even when `HEAD` carries a tag. To publish an existing tag that an earlier run failed to publish, run `publish.yml` with `workflow_dispatch` and `republish-tag` (it must be a `vX.Y.Z` tag on `main`; no release runs; the tag-family table comes from the dispatch commit, so tags older than `.github/release-families.yml` can be recovered too). Both paths pass `protect-latest: true`, so the action refuses a version below npm's `latest`; a recovery of an older release than the current `latest` fails and has to be published by hand under another dist-tag. Publishing uses npm trusted publishing (OIDC) with provenance, and `bun publish` is not confirmed to support it.
- Consumers' pi packages publish the same way: the release preset's `publishPi` runs `npm publish ./pi --provenance --access public`, and the reusable `release.yml` with `npm-publish: true` installs npm 11.5.1 or later for it. `bun publish` has no provenance or OIDC option.
- `templates/gitlab-deps-bump.yml` installs bun with `npm install --global bun@1.4.5`, because its image is `node:24` and ships no bun.
