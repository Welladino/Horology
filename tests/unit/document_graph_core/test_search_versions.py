"""Search puts documents replaced by a newer version after current ones; no database needed."""
import asyncio
from datetime import datetime
from unittest.mock import AsyncMock, patch

from graph_core.sections import service as sections


def section(doc_id, similarity, superseded_by=None, index=0):
    return {"id": doc_id, "doc_type": "plan", "title": f"Doc {doc_id}", "created_by_agent": None, "supersedes_id": None,
            "source": "sheet", "drive_url": None, "created_at": datetime(2026, 12, 8), "domain": None,
            "business_entity": None, "pipeline_id": None, "chunk_index": index, "passage": "text",
            "similarity": similarity, "superseded_by": superseded_by}


def test_replaced_versions_come_after_current_documents():
    repository = AsyncMock()
    repository.nearest_sections.return_value = [section(1, 0.9, superseded_by=3), section(2, 0.8), section(1, 0.7, 3, 1),
                                                section(3, 0.6), section(4, 0.5, superseded_by=5)]
    with patch.object(sections, "_repository", return_value=repository), \
            patch.object(sections.embeddings, "embed", AsyncMock(return_value=[0.1])):
        found = asyncio.run(sections.search_passages("test-ws", "pricing", 4, 2))
    assert [(r["id"], r["superseded_by"]) for r in found] == [(2, None), (3, None), (1, 3), (4, 5)]
    assert [p["section"] for p in found[2]["passages"]] == [0, 1]
