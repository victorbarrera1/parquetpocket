"""Optional Parquet fixture writer; requires duckdb Python package."""
from pathlib import Path
import duckdb
root = Path(__file__).resolve().parents[1]
csv = root / 'public/data/demo-50k.csv'
out = root / 'public/data/demo-50k.parquet'
con = duckdb.connect()
con.execute(f"COPY (SELECT * FROM read_csv_auto(\'{csv}\')) TO \'{out}\' (FORMAT PARQUET, COMPRESSION ZSTD, PARQUET_VERSION V1)")
print({'csv_bytes': csv.stat().st_size, 'parquet_bytes': out.stat().st_size})
