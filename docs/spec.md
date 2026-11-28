# Morning Brief — Spec (v1)

## Assumptions (simplest choices)

- **Static/public:** No server, database, or auth; all data lives in repo JSON fetched at runtime. Nothing personal.
- **Weather:** Open-Meteo, fixed Jerusalem (`31.7683, 35.2137`), `timezone=Asia/Jerusalem`. “Now” = current temp (°C) + short Hebrew condition label mapped from weathercode; also today’s high/low (°C).
- **FX:** Frankfurter, `USD→ILS` and `EUR→ILS`. Change = absolute delta vs previous stored day (`today - previous`); `null` when no previous day. Values stored at useful precision and formatted for display in the UI.
- **uv:** GitHub API `repos/astral-sh/uv/releases/latest`; show tag, publish date, and link.
- **Summary:** Gemini `gemini-3.1-flash-lite`, key from GitHub Actions secret `GEMINI_API_KEY`; prompt produces a 2-sentence Hebrew summary of that day’s brief. On failure, entry keeps `summary_he: null` and `summary_error`.
- **Schedule:** GitHub Actions cron `30 3 * * *` UTC (05:30 IST / 06:30 IDT, always before 07:00 Israel). Workflow also supports `workflow_dispatch`.
- **Storage:** `public/data/briefs.json` — JSON array of daily entries, **newest first**. Collector is idempotent: same Israel date replaces that day’s entry; otherwise prepends a new entry.
- **Partial failure:** Collector writes the day entry even if a source fails; failed source gets `error` string and null data fields. Page renders per-source failure inline.
- **UI:** One RTL Hebrew page, plain CSS, mobile-first, system fonts, no UI library. Shows loading, empty (`אין עדיין תדריכים`), fetch error, and per-source errors. History shows all previous days, newest first.
- **Deploy:** GitHub Actions builds Vite and deploys to GitHub Pages; Vite `base: "/morning-brief-site/"`. Collector commits `public/data/briefs.json` to `main` with a bot author after a successful run.

## Pieces

| Piece | Responsibility | Key files |
|---|---|---|
| **Collector** | Fetch 4 sources + Gemini, merge with existing JSON, write one daily entry | `scripts/collect.py`, `requirements.txt` |
| **Data file** | Canonical history read by page | `public/data/briefs.json` |
| **Web app** | Load JSON, render states, today + history | `src/*`, `index.html`, `vite.config.ts` |
| **Automation** | Daily collect+commit; build+deploy Pages | `.github/workflows/collect.yml`, `.github/workflows/deploy.yml` |

## Data shape — one entry in `public/data/briefs.json`

```json
{
  "date": "2026-11-28",
  "generated_at": "2026-11-28T03:32:10Z",
  "weather": {
    "temp_c": 22.4,
    "condition_he": "בהיר",
    "high_c": 26.1,
    "low_c": 17.3,
    "error": null
  },
  "fx": {
    "usd_ils": 3.7241,
    "usd_change": 0.0123,
    "eur_ils": 4.0125,
    "eur_change": -0.0081,
    "error": null
  },
  "uv": {
    "tag": "0.9.21",
    "name": "0.9.21",
    "published_at": "2026-11-27T10:00:00Z",
    "url": "https://github.com/astral-sh/uv/releases/tag/0.9.21",
    "error": null
  },
  "summary_he": "משפט ראשון על התדריך של היום. משפט שני שמסכם את המצב.",
  "summary_error": null
}
```

**Notes:** `date` is the Israel local date. Any failed source sets its data fields to `null` and `error` to a short readable code; other sources still populate. `*_change` is absolute ILS delta vs the previous entry, or `null`.

## Build order (small, checkable steps)

1. **Scaffold web app** — Vite React TS, RTL `index.html` (`lang="he" dir="rtl"`), base path, plain CSS reset. *Check:* `npm run dev/build` works; page shows Hebrew placeholder on mobile width.
2. **Define types + sample data** — TS types matching entry shape; add `public/data/briefs.json` with 2 sample entries (one complete, one with a source error). *Check:* file is valid JSON and matches types.
3. **Page states + rendering** — Fetch JSON, render loading/empty/error/today/history; per-source error display; newest-first history. *Check:* sample data, missing file, empty array, and partial-error entry each render correctly.
4. **Polish UI** — Readable RTL layout, spacing, date/number formatting, mobile pass, accessible labels/contrast. *Check:* visual pass on narrow/desktop widths; no UI library; Hebrew reads naturally.
5. **Collector skeleton** — `scripts/collect.py` + `requirements.txt`; reads/writes `briefs.json`; idempotent by Israel date; CLI runnable locally. *Check:* running twice same day yields one updated entry; no duplicate.
6. **Add sources one by one** — Implement Open-Meteo, Frankfurter, GitHub uv, then Gemini (`gemini-3.1-flash-lite`, `GEMINI_API_KEY`), each with isolated try/except writing source `error`. *Check:* each source can be run/mocked independently; forced failure produces partial entry, not crash.
7. **Collect workflow** — `.github/workflows/collect.yml` on cron `30 3 * * *` + dispatch; installs Python deps, runs collector, commits `public/data/briefs.json` if changed. *Check:* workflow YAML valid; dispatch/commit logic reviewed; commit step only on diff.
8. **Deploy workflow** — `.github/workflows/deploy.yml` builds Vite and deploys to GitHub Pages. *Check:* `npm ci && npm run build` passes in CI config; Pages serves site at repo base path and loads `data/briefs.json`.
