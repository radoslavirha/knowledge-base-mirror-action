# knowledge-base-mirror-action

GitHub Action that mirrors a repository's docs into a knowledge-base repository and rewrites relative links.

One call mirrors one repository. The action only writes files: the caller checks out both
repositories, commits and pushes.

## What it writes

The destination folder is deleted and written again on every run:

- the tracked files matching `paths`, at the same relative paths; symlinks are skipped;
- `.source`: the repository name, the mirrored commit and its URL;
- `_history.md`: every non-merge commit that touched `paths`, newest first;
- `repos: [<name>]` in the frontmatter of every `.md` file, unless the file already sets `repos`.

Relative links (inline links and definitions) in the copied `.md` files are resolved in the source
repository, where a leading `/` is its root:

| Target | Result |
| --- | --- |
| Mirrored file | kept |
| Folder with a mirrored `README.md` (any case) | link to that README |
| Tracked in the source repository, not mirrored | the source repository's `blob` or `tree` web page |
| Missing in the source repository, or outside it | kept |
| External URL, `kb:`, `#anchor` | kept |

Images and HTML are left as written.

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `source` | yes | | Checkout of the repository to mirror, with full history (`fetch-depth: 0`) |
| `destination` | yes | | Folder the mirror is written to. **Wiped on every run** |
| `paths` | yes | | Git pathspecs of the docs, one per line |
| `repository` | yes | | The source repository as `owner/name` |
| `server-url` | no | `github.server_url` | Server of the source repository, used in web links |
| `ref` | no | checked-out branch | Branch the web links point at |
| `packages-token` | no | `github.token` | Token used to install dependencies from GitHub Packages |

## Outputs

| Output | Description |
| --- | --- |
| `commit` | Sha of the mirrored source commit |

## Usage

```yaml
name: Sync mirror

on:
  schedule:
    - cron: '0 3 * * *'
  workflow_dispatch:

permissions:
  contents: write
  packages: read

jobs:
  mirror:
    runs-on: ubuntu-latest
    strategy:
      # One push to the knowledge base at a time.
      max-parallel: 1
      matrix:
        repository: [your-org/first-app, your-org/second-app]
    steps:
      - uses: actions/checkout@v7

      - uses: actions/checkout@v7
        with:
          repository: ${{ matrix.repository }}
          path: source
          fetch-depth: 0

      - name: Name the mirror folder
        id: name
        run: echo "name=${REPOSITORY#*/}" >> "$GITHUB_OUTPUT"
        env:
          REPOSITORY: ${{ matrix.repository }}

      - uses: radoslavirha/knowledge-base-mirror-action@v1
        id: mirror
        with:
          source: source
          destination: mirror/${{ steps.name.outputs.name }}
          paths: |
            README.md
            docs/*.md
          repository: ${{ matrix.repository }}

      - name: Commit and push
        run: |
          git config user.name 'github-actions[bot]'
          git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
          git add --all mirror
          git diff --cached --quiet && exit 0
          git commit -m "mirror: ${{ matrix.repository }} @ ${{ steps.mirror.outputs.commit }}"
          git pull --rebase
          git push
```

A private source repository also needs a `token` with read access on its checkout step.

## Packages access

The action runs `npm ci` to install `@radoslavirha/knowledge-base-links` from GitHub Packages, which
needs a token even for a public package. It uses `packages-token`, by default the workflow's
`github.token`, so give the job `packages: read`.

Whether the `github.token` of a repository under another owner can install the package is not
verified. If `npm ci` fails with `401` or `403`, pass a personal access token with `read:packages`:

```yaml
          packages-token: ${{ secrets.PACKAGES_TOKEN }}
```
