"""Local CSV/Parquet profiling API backed by DuckDB."""
from .core import profile_file, query_file
__all__ = ["profile_file", "query_file"]
