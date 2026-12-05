---

name: strut-release
description: "Build, audit packed tarballs, version with Changesets, and publish @strut/* packages to GitHub Packages (https://npm.pkg.github.com)."
---

# Strut Package Release

Publishable packages: `@strut/tokens`, `@strut/core`, `@strut/db`, `@strut/ui-web`, `@strut/admin-ui`, `@strut/api`, `@strut/cli`, `@strut/mcp-server` (`@strut/web` is private and ignored in `.changeset/config.json`).

## Step 1 — Build and verify monorepo

```bash
bun run build:packages
bun run check:all
```

Confirm 0 errors and 0 warnings across `lint`, `typecheck`, `check:hex`, `check:security`, `test`, `mcp:test`, and `build`.

## Step 2 — Check internal dependency ranges and Changesets

1. Audit internal `@strut/*` dependency specs across `packages/*/package.json`:
   - `workspace:*` packs as an exact pin (forces lockstep updates on consumers).
   - Switch to `workspace:^` when single-package patch/minor flexibility is needed for consumer `bun update @strut/*`.
2. Record release notes with Changesets:

   ```bash
   bunx @changesets/cli
   ```

   `.changeset/config.json` uses `"access": "restricted"`, `"baseBranch": "main"`, `"updateInternalDependencies": "patch"`, and `"ignore": ["@strut/web"]`.
3. For a local version preview, run `bunx @changesets/cli version` (or let `.github/workflows/release.yml` open the `"chore(release): version packages"` PR automatically when changesets merge to `main`).

## Step 3 — Pack and audit every tarball

Pack all 8 publishable packages into a scratch directory (never commit `.tgz` files):

```bash
# Run per package directory in packages/{tokens,core,db,ui-web,admin-ui,api,cli,mcp-server}:
bun pm pack --destination <scratch-dir>
```

Inspect every packed `.tgz` (`package/package.json` and archive file list) and verify:

1. **Zero `workspace:` leaks** in `dependencies`, `peerDependencies`, or `optionalDependencies`.
2. **Compiled artifacts present**: `dist/*.js`, `dist/*.d.ts`, and `README.md` exist in every tarball.
3. **Package-specific assets & bins present**:
   - `@strut/ui-web`: `catalog.json` + `./command-palette` and `./data-table` outputs.
   - `@strut/db`: `drizzle/` migrations + subpath exports (`schema`, `rls`, `migrate`, `seed-data`, `seed-enterprise`).
   - `@strut/cli`: `templates/` + `bin` (`dist/index.js`, `dist/create-strut.js`).
   - `@strut/mcp-server`: `bin` (`dist/index.js` with `#!/usr/bin/env bun` banner).
4. **Consumer smoke test (recommended)**: scaffold a throwaway app using `bunx create-strut <tmp-dir> --local-tarballs <scratch-dir>` and verify `bun install`, `typecheck`, `test`, and `build`.

## Step 4 — Irreversible publish gate

STOP and obtain explicit user confirmation before executing any irreversible publish action:

- Pushing version bumps / merging the Release PR to `main` (triggers `.github/workflows/release.yml` -> `changesets/action@v1` -> `bun publish --access restricted --registry https://npm.pkg.github.com`, skipping already-published versions).
- Running manual `bun publish --access restricted --registry https://npm.pkg.github.com` locally.

## Completion criteria

- `bun run build:packages` and `bun run check:all` exit 0 with 0 warnings.
- All 8 tarballs pass the zero-`workspace:`-leak, `dist/` + `.d.ts`, `README.md`, and `bin`/asset audit.
- User explicitly confirmed before any live push to `main` or `bun publish`.
