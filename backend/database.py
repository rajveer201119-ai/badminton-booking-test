import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv


load_dotenv(Path(__file__).with_name(".env"))


def connect() -> psycopg.Connection:
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        raise RuntimeError("Set DATABASE_URL before connecting to PostgreSQL.")

    return psycopg.connect(database_url, connect_timeout=5, prepare_threshold=None)
