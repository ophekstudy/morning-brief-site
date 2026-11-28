# Morning Brief

Morning Brief is a small project that collects a daily brief from public sources, stores the result as structured data, and presents it in a simple web interface. The collector gathers the day’s information, the data files preserve the brief in a stable shape, and the web app reads that data to display the current and previous briefs.

## Layout

- `collector/` — Python code that fetches sources and builds daily briefs.
- `web/` — React and TypeScript web app that displays briefs.
- `schema/` — the shape of the brief data; the canonical definition of what a brief contains.
- `data/` — generated brief data, including `briefs.json`.

## Python environment

Python runs from a virtual environment in `.venv`.

- Create/activate the environment before running Python commands.
- Install collector dependencies inside `.venv`.
- Run Python tools from the project with the virtual environment active.

## Running tests

### Collector (Python)

From the repository root, with `.venv` active:

```powershell
.\.venv\Scripts\Activate.ps1
pytest collector
```

### Web (React/TypeScript)

From the `web/` directory:

```powershell
npm test
```

## Rules

1. **Every HTTP call has a timeout and retries.** No outbound request may wait forever or fail permanently on a transient error without a bounded retry policy.
2. **Keys are read from the environment, never written in code, tests, logs, or the data file.** Secrets and API keys must come from environment variables or secret stores; do not hardcode them or persist them in repository files or output.
3. **The schema changes before the code that uses it.** When the brief data shape changes, update `schema/` first, then update collector, web, tests, and data handling to match.
