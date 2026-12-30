from pathlib import Path
import duckdb


def _scan(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix == ".csv":
        return "read_csv_auto(?, header=true, sample_size=-1)"
    if suffix in {".parquet", ".pq"}:
        return "read_parquet(?)"
    raise ValueError("File must end in .csv, .parquet, or .pq")


def profile_file(path: str | Path) -> dict:
    """Return row count, inferred field summaries, and exact duplicate full-row groups."""
    path = Path(path).expanduser().resolve()
    if not path.is_file():
        raise FileNotFoundError(path)
    con = duckdb.connect(database=":memory:")
    try:
        con.execute(f"CREATE TABLE active_data AS SELECT * FROM {_scan(path)}", [str(path)])
        columns = [r[0] for r in con.execute("DESCRIBE active_data").fetchall()]
        qident = lambda x: '"' + x.replace('"', '""') + '"'
        fields = []
        for name, dtype, *_ in con.execute("DESCRIBE active_data").fetchall():
            q = f"SELECT COUNT(*) FILTER (WHERE {qident(name)} IS NULL), COUNT(DISTINCT {qident(name)}), MIN(CAST({qident(name)} AS VARCHAR)) FROM active_data"
            nulls, distinct, example = con.execute(q).fetchone()
            rules = []
            if nulls == 0:
                rules.append("NOT NULL candidate")
                if distinct == con.execute("SELECT COUNT(*) FROM active_data").fetchone()[0]:
                    rules.append("UNIQUE candidate")
            fields.append({"name": name, "type": dtype, "nulls": nulls, "distinct": distinct, "candidate_rules": rules, "example": example})
        selected = ", ".join(map(qident, columns))
        repeated = con.execute(f"SELECT COUNT(*) FROM (SELECT {selected} FROM active_data GROUP BY ALL HAVING COUNT(*) > 1)").fetchone()[0]
        return {"path": str(path), "rows": con.execute("SELECT COUNT(*) FROM active_data").fetchone()[0], "fields": fields, "repeated_full_row_groups": repeated}
    finally:
        con.close()


def query_file(path: str | Path, sql: str) -> list[dict]:
    """Run a SELECT/WITH query against an in-memory table named active_data."""
    path = Path(path).expanduser().resolve()
    if not path.is_file():
        raise FileNotFoundError(path)
    if not sql.lstrip().lower().startswith(("select", "with")):
        raise ValueError("Only SELECT or WITH queries are allowed")
    if any(token in sql.lower() for token in ("http://", "https://", "s3://", "gcs://", "read_csv", "read_parquet", "read_json", "httpfs")):
        raise ValueError("Remote URLs and file scanners are disabled in this API")
    con = duckdb.connect(database=":memory:")
    try:
        con.execute(f"CREATE TABLE active_data AS SELECT * FROM {_scan(path)}", [str(path)])
        cursor = con.execute(sql)
        names = [column[0] for column in cursor.description]
        return [dict(zip(names, row)) for row in cursor.fetchall()]
    finally:
        con.close()
