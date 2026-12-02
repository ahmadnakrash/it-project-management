"""Optional one-time migration of the old local database to an empty MySQL database."""
import sqlite3
import sys
from pathlib import Path
from database import connection, TABLES

COLUMNS = {
    "projects": "id name department location start_date end_date budget_cents status",
    "employees": "id name department",
    "tasks": "id project_id employee_id title deadline priority status milestone planned_hours actual_hours",
    "expenses": "id project_id category amount_cents expense_date",
}


def migrate(path):
    source = Path(path).expanduser().resolve(strict=True)
    old = sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)
    try:
        old.execute("BEGIN")
        with connection() as cursor:
            for table in TABLES:
                cursor.execute(f"SELECT COUNT(*) AS count FROM {table}")
                if cursor.fetchone()["count"]:
                    raise ValueError("Import nur in eine leere MySQL-Datenbank möglich.")
            for table in TABLES:
                columns = COLUMNS[table].split()
                column_list = ", ".join(columns)
                placeholders = ", ".join(["%s"] * len(columns))
                rows = old.execute(f"SELECT {column_list} FROM {table}").fetchall()
                if rows:
                    cursor.executemany(f"INSERT INTO {table} ({column_list}) VALUES ({placeholders})", rows)
                print(f"{table}: {len(rows)} Datensätze")
    finally:
        old.close()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Aufruf: python migrate_legacy.py /Pfad/zur/projects.db")
    migrate(sys.argv[1])
