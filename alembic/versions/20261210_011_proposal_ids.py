"""Proposal IDs: the register allocator also numbers the Pipeline's Proposals tab.

The strategist and watchers add proposals in parallel, so a proposal gets its
permanent number from reserve_id like Decision and Document rows. There is no
synced copy of the Proposals tab, so the counter and the caller's live_max are
the floor.
"""
from alembic import op

revision = '20261210_011'
down_revision = '20261029_010'
branch_labels = None
depends_on = None

TABLES = ('register_ids', 'register_reservations')


def _check(names):
    for table in TABLES:
        op.execute(f"ALTER TABLE {table} DROP CONSTRAINT {table}_register_check")
        op.execute(f"ALTER TABLE {table} ADD CONSTRAINT {table}_register_check CHECK (register IN ({names}))")


def upgrade():
    _check("'decision', 'document', 'proposal'")


def downgrade():
    op.execute("DELETE FROM register_reservations WHERE register = 'proposal'")
    op.execute("DELETE FROM register_ids WHERE register = 'proposal'")
    _check("'decision', 'document'")
