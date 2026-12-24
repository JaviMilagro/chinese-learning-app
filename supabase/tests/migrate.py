"""A throwaway Postgres with the migrations applied, for the tests here and in server/tests."""

from pathlib import Path
from typing import Any

import psycopg

here = Path(__file__).parent


def local_database(directory: str) -> tuple[Any, str]:
    """Starts Postgres in the directory and adds stand_in.sql. Returns the server and the database's address."""
    import pgserver

    server = pgserver.get_server(directory)
    with psycopg.connect(server.get_uri(), autocommit=True) as db:
        db.execute("create database t encoding 'UTF8' template template0")
    address = psycopg.conninfo.make_conninfo(server.get_uri(), dbname="t", client_encoding="utf8")
    with psycopg.connect(address, autocommit=True) as db:
        db.execute((here / "stand_in.sql").read_text(encoding="utf-8"))
    return server, address


def migrate(db: psycopg.Connection) -> bool:
    """Applies the migrations in order. Returns whether the server has pg_cron, without which its job is left out."""
    has_cron = bool(db.execute("select 1 from pg_available_extensions where name='pg_cron'").fetchone())
    for migration in sorted((here.parent / "migrations").glob("*.sql")):
        sql = migration.read_text(encoding="utf-8")
        if "create extension if not exists pg_cron" in sql and not has_cron:
            print("SKIP", migration.name, "(no pg_cron on this server; CI tests it on Supabase's image)")
            continue
        db.execute(sql)
    return has_cron
