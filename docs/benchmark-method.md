# Benchmark method

`npm run bench` runs the Playwright Chromium test `profiles local CSV...` against the Vite app. It loads the local 50,000-row fixtures, profiles the CSV, and runs the same grouped aggregate directly against `read_csv_auto('demo.csv', ...)` and `read_parquet('demo.parquet')`. The test asserts exact canonical result parity and writes `artifacts/benchmark.json`, `artifacts/egress-trace.json`, and `artifacts/demo.png`.

The UI reports the first scan and the second scan in one page session. This is not a clean browser process cold-start measurement: the app has already loaded DuckDB-WASM and fetched both files from localhost. CSV type inference is included in the measured query. No CPU pinning, multi-run statistic, or device-independent claim is made. File bytes are exact filesystem sizes of the checked-in fixture.

The egress trace records browser requests and their origins. It verifies that the tested flow requested the app, bundled engine, local Parquet extension, and fixtures only from the local Vite origin. This is scoped evidence for that Playwright test, not a universal network-security claim.
