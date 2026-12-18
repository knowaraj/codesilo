# codesilo

[![npm version](https://img.shields.io/npm/v/codesilo)](https://www.npmjs.com/package/codesilo)
[![npm downloads](https://img.shields.io/npm/dm/codesilo)](https://www.npmjs.com/package/codesilo)
[![npm total downloads](https://img.shields.io/npm/dt/codesilo)](https://www.npmjs.com/package/codesilo)
[![npm unpacked size](https://img.shields.io/npm/unpacked-size/codesilo)](https://www.npmjs.com/package/codesilo)
[![node](https://img.shields.io/node/v/codesilo)](https://nodejs.org)
[![license](https://img.shields.io/npm/l/codesilo)](./LICENSE)

**Who actually owns your codebase?**  
Instant, local-first git ownership, bus factor, and staleness per folder — right in your terminal.

```bash
npx codesilo
```

No accounts, no cloud sync, no config files. Point `codesilo` at any Git repository to immediately see who wrote what, where knowledge is dangerously siloed, and which areas haven't been touched in months.

---

## Why `codesilo`?

Every engineering team hits the same questions:

- **"Who should review this PR or own this incident?"** — `CODEOWNERS` goes stale; `codesilo` reads the actual commit history.
- **"What happens if Alice goes on vacation (or leaves)?"** — Spot **bus factor = 1** silos before they become emergencies.
- **"Which parts of the repo are abandoned?"** — See how recently each folder was touched alongside who owns it.
- **"How has ownership shifted this year?"** — Slice history with `--since "6 months ago"` or drill into monorepo packages with `-d 2`.

---

## Example Output

```text
AREA        OWNERSHIP               OWNER               BUS  LAST
──────────  ──────────────────────  ──────────────────  ───  ───────
src         █████████████░░░   83%  Alice                 1  today    ⚠
packages    ██████████░░░░░░   62%  Bob                   2  14d ago
docs        ████████░░░░░░░░   50%  Carol                 2  3mo ago
scripts     ███████████████░   94%  Alice                 1  1y ago   ⚠
.           ███████░░░░░░░░░   44%  Dave                  3  5d ago
```

### Reading the Table

| Column | Meaning |
| --- | --- |
| **AREA** | Folder path rolled up to the requested `--depth` (`.` for root-level files) |
| **OWNERSHIP** | Visual bar + percentage of total lines added/deleted by the top contributor |
| **OWNER** | Contributor with the highest line churn in that area |
| **BUS** | **Bus factor** — minimum number of people whose combined changes exceed **50%** of the area |
| **LAST** | Time since the most recent commit touching a live tracked file in that area (`today`, `14d ago`, `3mo ago`, `1y ago`) |
| **`⚠`** | High-risk silo: **bus factor is 1** and a single author wrote **>80%** of the area |

### Color Coding

- **Green** — Healthy distribution (`<= 60%` owned by the top contributor)
- **Yellow** — Concentrated ownership (`> 60%` owned by the top contributor)
- **Red + `⚠`** — Single-owner risk (`bus === 1` and `> 80%` share)

---

## Installation & Quick Start

Requires **Node.js >= 18** and **Git**.

Run without installing:

```bash
npx codesilo
```

Or install globally:

```bash
npm install -g codesilo
codesilo
```

---

## Common Recipes

```bash
# Inspect current repository (depth 1, top 20 folders)
codesilo

# Drill down 2 levels deep (great for monorepos & src/* modules)
codesilo -d 2

# Focus only on recent ownership (e.g., last 6 months or 1 year)
codesilo --since "6 months ago"
codesilo -d 2 --since "1 year ago"

# Inspect a specific repository or subdirectory
codesilo /path/to/repo
codesilo packages/api -d 2

# Show only the top 5 busiest areas
codesilo -n 5

# Export structured JSON for scripts, dashboards, or CI checks
codesilo --json
```

### Scripting with `--json` + `jq`

```bash
# List all high-risk silo areas (busFactor == 1 and share > 0.8)
codesilo --json | jq '.[] | select(.busFactor == 1 and .share > 0.8) | {path, owner, share}'
```

---

## CLI Reference

```text
Usage: codesilo [options] [dir]
```

| Argument / Option | Description | Default |
| --- | --- | --- |
| `[dir]` | Path to a Git repository or a subdirectory inside one | `.` |
| `-d, --depth <n>` | Folder depth for rolling up file stats (positive integer) | `1` |
| `-n, --top <n>` | Maximum number of rows to output (positive integer) | `20` |
| `--since <when>` | Limit commit history using any Git date string (e.g. `"1 year ago"`, `"2025-01-01"`) | All history |
| `--json` | Print JSON array instead of the formatted terminal table | `false` |
| `-V, --version` | Output the CLI version | — |
| `-h, --help` | Display help | — |

---

## How It Works

`codesilo` is designed to be fast and accurate out of the box using native `git` commands:

1. **Live files only (`git ls-files`)**: Only files currently tracked in the working tree are counted, so deleted files and old experiments don't pollute current ownership.
2. **Real code churn (`git log --relative --no-merges --numstat`)**:
   - Excludes merge commits (`--no-merges`) so integrators don't get false credit.
   - Ignores binary files (`-`) and counts lines added + deleted per author per file.
   - Uses `--relative` so running `codesilo packages/web` scopes cleanly to that subdirectory.
3. **Identity normalization (`.mailmap`)**: Uses `%aN`, so if your repo has a [`.mailmap`](https://git-scm.com/docs/gitmailmap) file, duplicate author names/emails are automatically merged.
4. **Bus factor**: Contributors in each area are sorted by total lines changed; the bus factor is the smallest count of contributors needed to cross **50%** of total churn.
5. **Sorting**: Areas are ranked by total lines changed (highest-churn areas first).

> **Tip:** If one developer appears under two names (e.g., `Alice` and `Alice Smith`), add a `.mailmap` file to your repo root and `codesilo` will combine their stats automatically.

---

## JSON Output Schema

When `--json` is passed, `codesilo` outputs an array of objects:

```json
[
  {
    "path": "src",
    "total": 1240,
    "owner": "Alice",
    "share": 0.8306451612903226,
    "busFactor": 1,
    "last": 1734500000
  }
]
```

| Field | Type | Description |
| --- | --- | --- |
| `path` | `string` | Rolled-up folder path (`.` for root files) |
| `total` | `number` | Total lines added + deleted across all contributors |
| `owner` | `string` | Top contributor name |
| `share` | `number` | Top contributor's share of `total` (`0` to `1`) |
| `busFactor` | `number` | Minimum contributors needed to exceed 50% of `total` |
| `last` | `number` | Unix timestamp (seconds) of the most recent commit in this area |

---

## Development

```bash
git clone https://github.com/knowaraj/codesilo.git
cd codesilo
npm install

npm run dev -- .        # Run from source with tsx
npm run typecheck       # Type-check with TypeScript
npm run build           # Bundle ESM CLI to dist/cli.js via tsup
npm test                # Run unit & integration tests
```

---

## Roadmap

- [ ] Per-file ownership view
- [ ] Interactive TUI (`ink`)
- [ ] Follow file renames across history
- [ ] `--fail-under-bus <n>` threshold flag for CI pipelines

---

## License

[MIT](./LICENSE)
