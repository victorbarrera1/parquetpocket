import argparse
import json
from .core import profile_file, query_file


def main() -> None:
    parser = argparse.ArgumentParser(prog="parquetpocket", description="Profile local CSV and Parquet files with DuckDB.")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("profile", help="print a JSON profile")
    p.add_argument("file")
    q = sub.add_parser("query", help="run a read-only SELECT/WITH query against active_data")
    q.add_argument("file")
    q.add_argument("sql")
    args = parser.parse_args()
    value = profile_file(args.file) if args.command == "profile" else query_file(args.file, args.sql)
    print(json.dumps(value, indent=2, default=str))

if __name__ == "__main__":
    main()
