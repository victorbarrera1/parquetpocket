# OPFS validation status

OPFS was evaluated against the official DuckDB guidance and tested in the local Chromium/Playwright setup. The initial in-memory database and all CSV/Parquet functionality passed. Opening a fresh `opfs://parquet-pocket.duckdb` path failed with DuckDB's error that the file exists but is not a valid DuckDB database. The browser's OPFS root was empty immediately before the attempt, and a retry after clearing the origin-local entry produced the same error.

Because persistence and a backup could not be verified end-to-end, no OPFS persistence or backup control is shipped. The app starts in memory on every page load. A future implementation should verify a create → checkpoint → reload → read → browser download round trip in each supported browser before advertising durable sessions.

References:

- [DuckDB engineering article: Persistent Databases in the Browser with DuckDB-Wasm and OPFS](https://duckdb.org/2026/09/18/opfs-wasm)
- [DuckDB-Wasm instantiation and OPFS notes](https://duckdb.org/docs/current/clients/wasm/instantiation)

The article describes opening with `opfs://`, issuing `CHECKPOINT` to flush, and reopening the same database. It also notes the one-handle constraint and that DuckDB-Wasm SQL cannot move files into/out of OPFS. The reference is useful guidance, not evidence that this repository's browser/version combination passes those steps.
