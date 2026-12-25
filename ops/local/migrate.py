"""Prepare the local database: run every migration, then add the local workspace.

Runs as the database owner in the one-shot `migrate` service, then exits.
Safe to rerun: Alembic skips finished migrations and an existing workspace is
left as it is. Never prints a connection string or password.
"""
import os
import re
import sys

import psycopg
from alembic import command
from alembic.config import Config

WORKSPACE = re.compile(r"[a-z][a-z0-9-]{0,62}")  # same rule as access.workspaces


def main():
    workspace = os.environ.get("HOROLOGY_WORKSPACE", "")
    if not WORKSPACE.fullmatch(workspace):
        sys.exit("HOROLOGY_WORKSPACE must start with a lowercase letter and use only "
                 "lowercase letters, digits and hyphens (63 characters at most)")
    command.upgrade(Config("alembic.ini"), "head")
    with psycopg.connect(os.environ["DATABASE_URL"]) as db:
        db.execute("INSERT INTO access.workspaces (name, display_name) VALUES (%s, %s) "
                   "ON CONFLICT (name) DO NOTHING", (workspace, workspace))
    print(f"Database is ready for workspace {workspace}")


if __name__ == "__main__":
    main()
