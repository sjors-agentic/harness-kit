# Recipes that publish.yml still calls. Every other entry point is in Taskfile.yml.
# The publisher moves to the shared publish-npm action in #52; remove this file and `just` from .mise.toml once that lands and publish.yml calls Task.
set shell := ["sh", "-cu"]

install:
    bun install --frozen-lockfile

test:
    bun run test

typecheck:
    bun run typecheck

# publish.yml only: tags, writes the changelog and publishes through npm trusted publishing.
release:
    bunx semantic-release
