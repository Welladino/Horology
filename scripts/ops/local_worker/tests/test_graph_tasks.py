import unittest
from contextlib import asynccontextmanager

from graph_tasks import entity_map, run_graph_task

CARDS = {
    1: {"bucket": "company", "relationships": [
        {"relation": "competes with", "direction": "outgoing", "entity_id": 2, "entity": "Beehiiv", "evidence": 3},
        {"relation": "uses", "direction": "incoming", "entity_id": 9, "entity": "Our app", "evidence": 1}],
        "mentions": [{"document_id": 5, "title": "Pricing", "doc_type": "research", "drive_url": "https://docs.google.com/document/d/x"},
                     {"document_id": 5, "title": "Pricing", "doc_type": "research", "drive_url": "https://docs.google.com/document/d/x"}]},
    2: {"bucket": "company", "relationships": [
        {"relation": "competes with", "direction": "incoming", "entity_id": 1, "entity": "ConvertKit", "evidence": 3}],
        "mentions": []},
}


def fake_graph(calls, sync=None):
    async def graph(name, **kw):
        calls.append(name)
        if name == "list_entities":
            return [{"id": 1, "name": "ConvertKit", "bucket": "company"}, {"id": 2, "name": "Beehiiv", "bucket": "company"}]
        if name == "entity_documents":
            return CARDS[kw["entity_id"]]
        if name == "sync_graph":
            return sync or {"started": True}
    return graph


class GraphTaskTests(unittest.IsolatedAsyncioTestCase):
    async def test_map_links_are_deduplicated_and_named(self):
        snapshot = await entity_map(fake_graph([]))
        self.assertEqual(snapshot["entities"], 2)
        self.assertEqual([(l["fromId"], l["relation"], l["toId"]) for l in snapshot["links"]],
                         [(1, "competes with", 2), (9, "uses", 1)])
        self.assertEqual(snapshot["links"][1]["from"], "Our app")
        self.assertEqual(snapshot["links"][0]["toBucket"], "company")
        self.assertEqual(len(snapshot["sources"]), 1, "one source per document")

    async def run_task(self, kind, sync=None, fail=False):
        sent, calls = [], []

        async def queue(action, **kw):
            sent.append((action, kw))

        @asynccontextmanager
        async def session():
            if fail:
                raise RuntimeError("graph down")
            yield fake_graph(calls, sync)

        outcome = await run_graph_task(queue, session, {"kind": kind, "ticket": "t1"})
        return outcome, sent, calls

    async def test_sync_reports_started_or_busy(self):
        outcome, sent, calls = await self.run_task("sync")
        self.assertEqual((outcome, calls, sent[0][0], sent[0][1]["state"]), ("sync", ["sync_graph"], "graph-report", "done"))
        outcome, sent, _ = await self.run_task("sync", sync={"started": False, "retry_after_seconds": 200})
        self.assertEqual(sent[0][1]["state"], "failed")
        self.assertIn("4 min", sent[0][1]["message"])
        _, sent, _ = await self.run_task("sync", sync={"started": False, "reason": "needs_cloud", "next_step": "Needs the cloud."})
        self.assertEqual((sent[0][1]["state"], sent[0][1]["message"]), ("failed", "Needs the cloud."))

    async def test_map_sends_snapshot(self):
        outcome, sent, _ = await self.run_task("map")
        self.assertEqual((outcome, sent[0][0], sent[0][1]["ticket"]), ("map", "graph-map", "t1"))
        self.assertEqual(len(sent[0][1]["links"]), 2)

    async def test_failure_is_reported_not_raised(self):
        outcome, sent, _ = await self.run_task("map", fail=True)
        self.assertEqual(outcome, "failed")
        self.assertEqual(sent[0][1]["state"], "failed")
        self.assertIn("graph down", sent[0][1]["message"])


if __name__ == "__main__":
    unittest.main()
