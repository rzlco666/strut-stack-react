# Changesets

This directory tracks versioned changes for publishable `@strut/*` packages distributed via GitHub Packages (`https://npm.pkg.github.com`).

## Adding a changeset

Run `bunx @changesets/cli` from the repository root, select the changed packages, choose the semver bump, and commit the generated markdown file with your PR.

## Automated releases

Merging to `main` triggers `.github/workflows/release.yml`:

1. If pending changesets exist, `changesets/action` opens or updates a "Version Packages" PR.
2. Merging the "Version Packages" PR builds all workspace packages (`bun run build:packages`) and publishes updated packages to GitHub Packages via `bun publish`.
