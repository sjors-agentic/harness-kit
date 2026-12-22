#!/bin/sh
# Frozen install for a consumer repo, by lockfile: bun when it has bun.lock or bun.lockb, else npm ci.
# check.yml and templates/gitlab-deps-bump.yml embed the lines below, because consumers run those files without this
# repo's scripts. tests/install-deps.test.ts runs each copy against the same lockfile cases.
set -eu
if [ -f bun.lock ] || [ -f bun.lockb ]; then
	bun install --frozen-lockfile
else
	npm ci
fi
