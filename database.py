"""Connection and transactions for the four MySQL tables."""
import os
from contextlib import contextmanager
from datetime import date
from decimal import Decimal
from pathlib import Path

import pymysql
from dotenv import load_dotenv
from pymysql.constants import CLIENT

load_dotenv(Path(__file__).with_name(".env"))
TABLES = ("projects", "employees", "tasks", "expenses")


@contextmanager
def connection():
    conn = pymysql.connect(
        host=os.getenv("MYSQL_HOST", "127.0.0.1"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.getenv("MYSQL_USER", "portfolio"),
        password=os.getenv("MYSQL_PASSWORD", ""),
        database=os.getenv("MYSQL_DATABASE", "it_project_management"),
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
        client_flag=CLIENT.FOUND_ROWS,
    )
    try:
        with conn.cursor() as cursor:
            yield cursor
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def execute(sql, params=()):
    with connection() as cursor:
        cursor.execute(sql, params)
        return cursor.rowcount


def read_data():
    """Read a consistent snapshot and convert SQL dates and decimals to JSON values."""
    with connection() as cursor:
        cursor.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
        cursor.execute("START TRANSACTION WITH CONSISTENT SNAPSHOT")
        data = {}
        for table in TABLES:
            cursor.execute(f"SELECT * FROM {table} ORDER BY id")
            data[table] = cursor.fetchall()
    for rows in data.values():
        for row in rows:
            for field, value in row.items():
                if isinstance(value, date):
                    row[field] = value.isoformat()
                elif isinstance(value, Decimal):
                    row[field] = float(value)
    return data


if __name__ == "__main__":
    with connection() as cursor:
        for statement in Path(__file__).with_name("schema.sql").read_text(encoding="utf-8").split(";"):
            if statement.strip():
                cursor.execute(statement)
    print("MySQL-Tabellen sind bereit.")
