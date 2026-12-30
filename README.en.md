# ParquetPocket

**A local-first CSV and Parquet profiler powered by DuckDB-WASM.** Open a file to inspect inferred types, null counts, distinct values, repeated full-row groups, and read-only SQL against `active_data`. Imports and exports run in the browser. JavaScript, WASM, and the DuckDB Parquet extension are served locally; no CDN is needed at runtime.

![ParquetPocket demo](artifacts/demo.png)

## Quick start

Requirements: Node.js 20+ and npm.

```sh
npm ci
npm run dev
```

Open the local Vite URL and choose **Try the 50k demo** or import a `.csv`, `.parquet`, or `.pq` file. Build a static app with `npm run build`; serve the complete `dist/` directory so the engine, worker, extension, and app assets remain together. Browser file APIs need a secure context (HTTPS or localhost).

## Features

- Guided local CSV/Parquet import.
- Exact row, null-cell, per-field distinct, and repeated full-row group counts, plus suggested `NOT NULL`/`UNIQUE` candidates (suggestions only, not constraints enforced on future data).
- Read-only Quick Query against `active_data`; URL and file-scan functions are blocked there.
- Query results preserve exact decimal scale when displaying Arrow decimal values.
- CSV and ZSTD Parquet export.
- Same-query CSV/Parquet checks with first-scan and warm-rerun timings plus exact aggregate parity.
- Python CLI and API for local profiling and read-only queries.

The tested flow makes no upload request. This is not an absolute security guarantee; the browser, host page, extensions, and user-authored queries are outside any broad security claim. Quick Query blocks URL and file-scanner functions. The Playwright trace records no requests outside localhost for the tested flow.

## Measured demo

The deterministic fictional fixture contains 50,000 rows, 8 columns, 6,867 null cells, and 50 repeated full-row groups.

- CSV: **3,915,981 bytes** (3.92 MB)
- ZSTD Parquet: **195,256 bytes** (195.3 KB)
- This Parquet fixture is **20.05× smaller**.

Playwright ran the same grouped aggregate directly over each local file. The recorded Chromium session observed CSV first/warm scans of **142.0/119.4 ms** and Parquet first/warm scans of **25.8/10.9 ms**. Aggregate results matched exactly. These are single-run observations, not controlled performance claims. “First” is the first aggregate scan after load; “warm” is the immediate second scan in the same page. CSV type inference (`sample_size=-1`) is included; device and browser performance were not controlled.

- `artifacts/benchmark.json` — sizes, timings, and parity.
- `artifacts/egress-trace.json` — Playwright requests; no cross-origin requests were seen.
- `artifacts/demo.png` — captured app state.

## Test

```sh
npm test
```

If needed, install the Playwright browser with `npx playwright install chromium`. Tests cover startup, the 50k profile, Parquet import, CSV/Parquet downloads (including `PAR1` framing), exact aggregate parity, decimal display, and a zero-cross-origin request trace for the sample flow. Python CLI/API tests: `python -m pip install -e . && python -m unittest discover -s tests -p 'test_*.py' -v`.

## Regenerate fixtures

```sh
npm run dataset -- 50000  # 50,000–300,000 rows
python -m pip install -r requirements.txt
python scripts/prepare-parquet.py
```

The generator uses deterministic arithmetic and no random source. Both fixture files are fictional and dedicated to CC0 1.0; see `public/data/LICENSE.txt`.

## CLI and Python API

```sh
python -m pip install -e .
parquetpocket profile public/data/demo-50k.csv
parquetpocket query public/data/demo-50k.csv \
  'SELECT region, COUNT(*) AS rows FROM active_data GROUP BY region ORDER BY rows DESC'
```

```python
from parquetpocket import profile_file, query_file
profile = profile_file("local.csv")
rows = query_file("local.parquet", "SELECT COUNT(*) AS n FROM active_data")
```

The API returns Python dictionaries/lists and accepts `.csv`, `.parquet`, and `.pq`. It rejects non-SELECT/WITH statements and obvious remote/file-scanner tokens.

## OPFS status

OPFS was tested but is not enabled. In this DuckDB-WASM/Chromium combination, opening a fresh `opfs://parquet-pocket.duckdb` failed because DuckDB reported the path existed but was not a valid DuckDB database. Clearing the browser OPFS entry did not make the create/reopen flow pass. Since durable persistence and backup could not be verified, the app stays in memory and has no OPFS backup control. See `docs/opfs-validation.md`.

## Licenses and sources

Original code and docs are MIT (`LICENSE`); generated data is CC0 1.0 (`public/data/LICENSE.txt`). DuckDB-WASM, Arrow, Vite, Playwright, Python DuckDB, and the official Parquet extension retain their own licenses, described in `THIRD_PARTY_LICENSES.md`.

Research: [DuckDB OPFS article](https://duckdb.org/2026/09/18/opfs-wasm), [WASM instantiation](https://duckdb.org/docs/current/clients/wasm/instantiation), [extensions](https://duckdb.org/docs/current/clients/wasm/extensions), and [query/export](https://duckdb.org/docs/current/clients/wasm/query).
