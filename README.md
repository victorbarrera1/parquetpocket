# ParquetPocket

**A local-first CSV and Parquet profiler, powered by DuckDB-WASM.** Open a file, inspect the inferred schema, null counts, distinct values, repeated full rows, and run read-only queries against `active_data`. Import and export stay in the browser. The app uses local JavaScript, WASM, and a locally vendored DuckDB Parquet extension; no CDN is needed at runtime.

![ParquetPocket demo](artifacts/demo.png)

## Quick start (web app)

Requirements: Node.js 20 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Pick **Try the 50k demo** or import a `.csv`, `.parquet`, or `.pq` file. For a production build:

```sh
npm run build
npm run preview -- --host 0.0.0.0
```

The static build can be served from any static HTTP host. Serve the complete `dist/` directory: its WASM worker, engine, bundled Parquet extension, and app assets need to stay together. Browser file APIs require a secure context (HTTPS or localhost).

## What it does

- Guided local import for CSV and Parquet.
- Type inference plus exact row, null-cell, per-column distinct, and repeated full-row group counts. It suggests `NOT NULL` and `UNIQUE` candidates from the observed sample; suggestions are not constraints applied to future data.
- Read-only Quick Query against `active_data`; URL and file-scanning functions are blocked there.
- Query results preserve exact decimal scale when displaying Arrow decimal values.
- CSV export and Parquet ZSTD export.
- A same-query CSV/Parquet format check with first-scan and warm-rerun timings and exact aggregate parity.
- A Python CLI/API for local profiling and read-only queries.

Files are read into the local DuckDB-WASM instance. The tested flow uses no upload endpoint. This is not an absolute security guarantee: the browser, host page, installed extensions, and user-authored queries are outside the scope of a broad security claim. Quick Query blocks URL and file-scan functions, and the supplied Playwright trace records no request outside localhost for the tested import/profile/query/benchmark flow.

## Benchmark and test evidence

The deterministic demo uses 50,000 fictional rows. It contains 8 columns, 6,867 null cells, and 50 repeated full-row groups. The files included in this project are:

- CSV: **3,915,981 bytes** (3.92 MB)
- Parquet with ZSTD: **195,256 bytes** (195.3 KB)
- Size ratio: **20.05× smaller** for this Parquet fixture

Playwright ran the same grouped aggregate directly over each local file. The recorded Chromium session observed CSV first/warm scans of **142.0/119.4 ms** and Parquet first/warm scans of **25.8/10.9 ms**. The aggregate results matched exactly. These are one-machine, one-browser-session timings, not controlled performance claims. “First” means the first aggregate scan after the app loaded; “warm” means the immediate second scan in the same page. CSV type detection (`sample_size=-1`) is included, and the browser/device were not benchmark-controlled.

Supporting artifacts:

- `artifacts/benchmark.json` — machine-readable file sizes, timings, and parity.
- `artifacts/egress-trace.json` — Playwright request log; `externalRequests` is empty. It shows local-only app, engine, extension, and fixture requests.
- `artifacts/demo.png` — browser capture after profiling and comparison.

Run the checks:

```sh
npm test
```

To install the local browser used by Playwright if it is not present:

```sh
npx playwright install chromium
```

The test covers app startup, fixture profile, Parquet import, CSV and Parquet downloads (including the Parquet `PAR1` header/footer), exact aggregate parity, decimal display, and zero cross-origin requests in the sample flow. Python CLI/API tests: `python -m pip install -e . && python -m unittest discover -s tests -p 'test_*.py' -v`.

## Deterministic demo data

The generator is pure deterministic arithmetic; it uses no random source. It accepts 50,000 to 300,000 rows:

```sh
npm run dataset -- 50000
python -m pip install -r requirements.txt
python scripts/prepare-parquet.py
```

The Python step writes the matching ZSTD Parquet fixture. The fixtures are dedicated to CC0 1.0; see `public/data/LICENSE.txt`. They contain synthetic accounts and events only.

## CLI and Python API

```sh
python -m pip install -e .
parquetpocket profile public/data/demo-50k.csv
parquetpocket query public/data/demo-50k.csv \
  'SELECT region, COUNT(*) AS rows FROM active_data GROUP BY region ORDER BY rows DESC'
```

Programmatic use:

```python
from parquetpocket import profile_file, query_file

report = profile_file("local.csv")
rows = query_file("local.parquet", "SELECT COUNT(*) AS n FROM active_data")
```

The API returns Python dictionaries/lists and supports `.csv`, `.parquet`, and `.pq` files. It rejects non-SELECT/WITH statements and obvious remote/file-scanner tokens.

## OPFS status

OPFS was tested but not enabled. In this DuckDB-WASM/Chromium combination, opening a fresh `opfs://parquet-pocket.duckdb` failed with DuckDB reporting that the path existed but was not a valid DuckDB database. Clearing the browser's OPFS entry did not make the create/reopen flow pass. Since durable persistence and backup could not be verified, the app remains in-memory and does not expose an OPFS backup button. Details are in `docs/opfs-validation.md`.

## License and attribution

- Original app, CLI, scripts, and documentation: MIT (`LICENSE`).
- Demo records: CC0 1.0 (`public/data/LICENSE.txt`).
- DuckDB-WASM, Arrow, Vite, Playwright, Python DuckDB, and the official Parquet extension retain their separate third-party licenses and notices (`THIRD_PARTY_LICENSES.md`).
- Research references: [DuckDB OPFS article](https://duckdb.org/2026/09/18/opfs-wasm), [WASM instantiation docs](https://duckdb.org/docs/current/clients/wasm/instantiation), [WASM extension docs](https://duckdb.org/docs/current/clients/wasm/extensions), and [WASM query/export docs](https://duckdb.org/docs/current/clients/wasm/query).

This repository is a local project handoff, not a published application.
