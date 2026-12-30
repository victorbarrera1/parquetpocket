import unittest
from pathlib import Path
from parquetpocket import profile_file, query_file

ROOT = Path(__file__).resolve().parents[1]

class ProfileTests(unittest.TestCase):
    def test_csv_and_parquet_profile_same_row_count(self):
        csv = profile_file(ROOT / 'public/data/demo-50k.csv')
        parquet = profile_file(ROOT / 'public/data/demo-50k.parquet')
        self.assertEqual(csv['rows'], 50000)
        self.assertEqual(csv['rows'], parquet['rows'])
        self.assertEqual(csv['repeated_full_row_groups'], 50)

    def test_query_reads_active_data(self):
        result = query_file(ROOT / 'public/data/demo-50k.csv', 'SELECT COUNT(*) AS n FROM active_data')
        self.assertEqual(result, [{'n': 50000}])

    def test_query_rejects_remote_scanners(self):
        with self.assertRaises(ValueError):
            query_file(ROOT / 'public/data/demo-50k.csv', "SELECT * FROM read_parquet('https://example.test/x.parquet')")

if __name__ == '__main__':
    unittest.main()
