import unittest
from unittest.mock import AsyncMock
from worker import process_one


class WorkerTests(unittest.IsolatedAsyncioTestCase):
    async def exercise(self, items=None, history=None, claim=True, spawn_error=False):
        ready = {"ID":"1","Agent type":"Claude Code","Agent status":"Ready","Run location":"Local"}
        self.reads = iter(items or [ready, ready])
        self.events = []
        async def queue(action, **kw):
            if action == "poll":
                return {"id":"1","ticket":"fixture"}
            if action == "read":
                return next(self.reads)
            self.events.append(kw["state"])
        async def graph(name, **kw):
            self.events.append((name, kw))
            if name == "list_runs":
                return history or []
            if name == "claim_item":
                return {"claimed":claim,"run_id":"R-2"}
        launcher = AsyncMock(side_effect=OSError() if spawn_error else None, return_value="demo")
        await process_one(queue, graph, launcher)
        return launcher

    async def test_normal(self):
        (await self.exercise()).assert_awaited_once_with("1","R-2")
        self.assertEqual(self.events[-1],"review")
        self.assertIn(("claim_item",dict(pipeline_id=1,agent_type="Claude Code",run_location="Local",kind="run")),self.events)

    async def test_reassigned(self):
        for field,value in [("Agent type","Codex"),("Run location","Cloud"),("Agent status","Plan"),("Status","Awaiting decision")]:
            item={"ID":"1","Agent type":"Claude Code","Run location":"Local","Agent status":"Ready",field:value}
            (await self.exercise(items=[item])).assert_not_awaited()
            self.assertEqual(self.events,["released"])

    async def test_active_and_racing_claims(self):
        (await self.exercise(history=[{"status":"claimed","expired":False}])).assert_not_awaited()
        (await self.exercise(claim=False)).assert_not_awaited()

    async def test_stale_after_claim(self):
        item={"ID":"1","Agent type":"Claude Code","Run location":"","Agent status":"Ready"}
        (await self.exercise(items=[item,{}])).assert_not_awaited()
        self.assertEqual(self.events[-2][1]["status"],"released")

    async def test_launch_failure(self):
        await self.exercise(spawn_error=True)
        self.assertEqual(self.events[-2][1]["status"],"failed")
        self.assertEqual(self.events[-1],"failed")


if __name__ == "__main__":
    unittest.main()
