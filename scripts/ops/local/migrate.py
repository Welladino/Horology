"""Prepare the owner's Neon database: run every migration, add the local workspace, check the graph's login.

Runs as the database owner in the one-shot `migrate` service, then exits.
Safe to rerun: Alembic skips finished migrations and an existing workspace is
left as it is. Never prints a connection string or password.

With --check it only signs in as the owner, for `./horology database`.
"""
import os
import re
import sys

import psycopg
from alembic import command
from alembic.config import Config

WORKSPACE = re.compile(r"[a-z][a-z0-9-]{0,62}")  # same rule as access.workspaces


def direct(url):
    """Migrations need Neon's direct host; the Console shows the pooled one by default."""
    return re.sub(r"(@[^/?]*)-pooler(\.[^/?]*\.neon\.tech)", r"\1\2", url)


def sign_in(owner):
    try:
        psycopg.connect(owner, connect_timeout=20).close()
    except psycopg.OperationalError:
        sys.exit("Could not sign in to the database. Check NEON_DATABASE_URL in scripts/ops/local/.env.")


def main():
    owner = direct(os.environ["NEON_DATABASE_URL"])
    if sys.argv[1:] == ["--check"]:
        sign_in(owner)
        return
    workspace = os.environ.get("HOROLOGY_WORKSPACE", "")
    if not WORKSPACE.fullmatch(workspace):
        sys.exit("HOROLOGY_WORKSPACE must start with a lowercase letter and use only "
                 "lowercase letters, digits and hyphens (63 characters at most)")
    sign_in(owner)
    os.environ["DATABASE_URL"] = owner  # read by alembic/env.py
    command.upgrade(Config("alembic.ini"), "head")
    with psycopg.connect(owner) as db:
        db.execute("INSERT INTO access.workspaces (name, display_name) VALUES (%s, %s) "
                   "ON CONFLICT (name) DO NOTHING", (workspace, workspace))
    try:
        psycopg.connect(os.environ["GRAPH_DATABASE_URL"], connect_timeout=20).close()
    except psycopg.OperationalError:
        # Never reset it here: a cloud install on the same database may be using it.
        sys.exit("This database already has a horology_graph login with another password. "
                 "Put its password in GRAPH_DB_PASSWORD in scripts/ops/local/.env, or use a new Neon project.")
    print(f"Database is ready for workspace {workspace}")


if __name__ == "__main__":
    main()
