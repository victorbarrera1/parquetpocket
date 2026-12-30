# Third-party components and notices

ParquetPocket's original application, scripts, and documentation are MIT licensed (see `LICENSE`). The generated demo records have a separate CC0 1.0 dedication (`public/data/LICENSE.txt`).

| Component | Version | License / source | Use |
| --- | --- | --- | --- |
| DuckDB-Wasm npm package | 1.32.0 | MIT, package metadata and [DuckDB-Wasm project](https://github.com/duckdb/duckdb-wasm) | Browser SQL/WASM engine |
| DuckDB Parquet WASM extension | engine v1.4.3, wasm_eh | Distributed unmodified from the official [DuckDB extension repository](https://extensions.duckdb.org/v1.4.3/wasm_eh/parquet.duckdb_extension.wasm); extension remains signed | Local Parquet import/export |
| Apache Arrow JS | transitive dependency of DuckDB-Wasm | Apache-2.0, package metadata | Arrow result protocol |
| Vite | version pinned in `package-lock.json` | MIT | Development/build server |
| Playwright | version pinned in `package-lock.json` | Apache-2.0 | Browser tests and capture |
| DuckDB Python | `>=1.3.2,<2.0` | MIT, PyPI package metadata | Optional local CLI/API and fixture generation |

The DuckDB-Wasm documentation says extensions are fetched when loaded and supports mirroring them with `custom_extension_repository`. This project vendors the official Parquet extension and points the repository at `/ext` so the browser test and local app load it from the same origin. It does not contact the extension CDN at runtime in the tested flow. The included extension was downloaded unchanged with `curl --compressed` from the exact official URL above; SHA-256 is recorded in `docs/THIRD_PARTY_SHA256SUMS.txt`.

This manifest identifies direct runtime/build dependencies. `package-lock.json` records the exact full npm dependency tree. The full npm tree was scanned with `license-checker` against the lockfile metadata: MIT, Apache-2.0, MPL-2.0, ISC, BSD-3-Clause, and 0BSD are present. The two MPL-2.0 packages are Lightning CSS and its Linux binary used by Vite; they retain their package license. No missing/unknown licenses were reported after declaring the root package MIT. No dependency ships its own user account, analytics service, or API-key integration in this project.


DuckDB v1.4.3 MIT license included alongside the vendored extension: LICENSE-DuckDB.txt. Source: https://raw.githubusercontent.com/duckdb/duckdb/v1.4.3/LICENSE
