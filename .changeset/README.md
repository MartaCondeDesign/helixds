# Changesets

Every pull request that changes what a published `@helixds/*` package ships adds a changeset:

```bash
pnpm changeset
```

It asks which packages change, whether it's a **patch** (a fix), **minor** (something new, or — while
Helix is `0.x` — a breaking change) or **major** (reserved for `1.0`), and one line for the changelog. Commit the
file it writes here with the rest of the PR.

All `@helixds/*` packages share one version number (`fixed` in `config.json`): `@helixds/react` and
`@helixds/tokens` read the same contracts and tokens, so a mismatched pair is never something to debug.
Private packages (`private: true`) are never versioned or published.

When it merges, `.github/workflows/release.yml` opens (or updates) a **Version Packages** pull request
that bumps the versions and writes each package's `CHANGELOG.md`. Merging that one publishes to npm.

Changes that don't reach a package (stories, docs, scripts, evals, CI) need no changeset.

## Breaking changes

A change that makes an app's code stop working (a prop or value removed or renamed, a type changed, an
export gone) says so, and says how to move, in two paragraphs of its changeset:

```md
**Breaking:** FAB's `actions` prop is now `options` (#96).

**Migration:** rename the prop, `<FAB actions={items} />` → `<FAB options={items} />`.
```

Name what changed in backticks in **Breaking:**, and give the before → after in **Migration:**, so a person
or an agent updating an app can apply it without reading the diff. The notes reach users in each package's
`CHANGELOG.md` (shipped in the npm package) and in the root `CHANGELOG.md` › Migration notes, per version.

`pnpm verify:changesets` (pre-commit with `--staged`, CI with `--base`) fails when a **Breaking:** has no
**Migration:**, or when a prop leaves a published package's `*.types.ts` and no changeset's **Breaking:**
names it.
