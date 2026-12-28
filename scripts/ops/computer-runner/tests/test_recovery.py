import json
import tempfile
import unittest
from contextlib import asynccontextmanager
from pathlib import Path
from types import SimpleNamespace

from poll import graph_result, recover_run, remember_run
from worker import process_one


def reply(structured=None, text="", error=False):
    return SimpleNamespace(is_error=error, structured_content=structured,
                           content=[SimpleNamespace(text=text)] if text else [])


class GraphResultTests(unittest.TestCase):
    def test_reads_structured_and_text_replies(self):
        self.assertEqual(graph_result("list_runs", reply({"result": [{"run_id": "R-1"}]})), [{"run_id": "R-1"}])
        claim = graph_result("claim_item", reply(text='{"claimed": true, "run_id": "R-111"}'))
        self.assertEqual(claim, {"claimed": True, "run_id": "R-111"})

    def test_errors_and_unreadable_replies_raise_with_detail(self):
        with self.assertRaisesRegex(RuntimeError, "claim_item: not allowed"):
            graph_result("claim_item", reply(text="not allowed", error=True))
        with self.assertRaisesRegex(RuntimeError, "could not be confirmed"):
            graph_result("claim_item", reply(text="plain words"))


class RunErrorTests(unittest.IsolatedAsyncioTestCase):
    async def exercise(self, fail_on):
        item = {"ID": "1", "Agent type": "Claude Code", "Agent status": "Ready", "Run location": "Local"}
        self.reports, self.finished, claimed = [], [], []

        async def queue(action, **kw):
            if action == "read":
                return item
            self.reports.append(kw)

        async def graph(name, **kw):
            if name == fail_on:
                raise RuntimeError("graph broke")
            if name == "list_runs":
                return []
            if name == "claim_item":
                return {"claimed": True, "run_id": "R-7"}
            self.finished.append(kw)

        async def launch(*args):
            return "session"
        with self.assertRaisesRegex(RuntimeError, "graph broke"):
            await process_one(queue, graph, {"Claude Code": launch}, request={"id": "1", "ticket": "t"},
                              on_claim=claimed.append)
        return claimed

    async def test_error_before_claim_fails_the_ticket(self):
        self.assertEqual(await self.exercise("claim_item"), [])
        self.assertEqual(self.finished, [])
        self.assertEqual(self.reports[-1]["state"], "failed")
        self.assertIn("graph broke", self.reports[-1]["message"])

    async def test_error_after_launch_leaves_the_run_to_the_session(self):
        item = {"ID": "1", "Agent type": "Claude Code", "Agent status": "Ready", "Run location": "Local"}
        reports, finished, calls = [], [], []

        async def queue(action, **kw):
            return item if action == "read" else reports.append(kw)

        async def graph(name, **kw):
            calls.append(name)
            if name == "list_runs":
                if calls.count("list_runs") == 2:
                    raise RuntimeError("timed out")
                return []
            if name == "claim_item":
                return {"claimed": True, "run_id": "R-7"}
            finished.append(kw)

        async def launch(*args):
            return "session"
        with self.assertRaises(RuntimeError):
            await process_one(queue, graph, {"Claude Code": launch}, request={"id": "1", "ticket": "t"})
        self.assertEqual(finished, [])
        self.assertEqual([r["state"] for r in reports], ["claimed", "failed"])
        self.assertEqual(reports[-1]["runId"], "R-7")


class ResumeTests(unittest.IsolatedAsyncioTestCase):
    async def exercise(self, history):
        item = {"ID": "92", "Agent type": "Claude Code", "Agent status": "Ready", "Run location": "Local"}
        self.reports, self.calls, launched = [], [], []

        async def queue(action, **kw):
            return item if action == "read" else self.reports.append(kw)

        async def graph(name, **kw):
            self.calls.append(name)
            if name == "list_runs":
                return history
            if name == "claim_item":
                return {"claimed": True, "run_id": "R-200"}

        async def launch(*args):
            launched.append(args)
            return "session"
        await process_one(queue, graph, {"Claude Code": launch}, request={"id": "92", "ticket": "t"},
                          programs={"Claude Code": "/bin/claude"}, resume="R-111")
        return launched

    async def test_continues_the_earlier_claim_without_claiming_again(self):
        launched = await self.exercise([{"run_id": "R-111", "status": "claimed", "expired": False}])
        self.assertEqual(launched, [("92", "R-111", "/bin/claude")])
        self.assertNotIn("claim_item", self.calls)

    async def test_claims_afresh_once_the_earlier_claim_expired(self):
        launched = await self.exercise([{"run_id": "R-111", "status": "claimed", "expired": True}])
        self.assertEqual(launched[0][1], "R-200")

    async def test_does_not_take_over_a_run_an_agent_started(self):
        launched = await self.exercise([{"run_id": "R-111", "status": "running", "expired": False}])
        self.assertEqual(launched, [])
        self.assertEqual(self.reports[-1]["message"], "Another run holds this item.")


class RecoveryTests(unittest.IsolatedAsyncioTestCase):
    async def recover(self, runs, graph_up=True):
        folder = Path(tempfile.mkdtemp())
        path = folder / "run.json"
        remember_run(path, {"id": "92", "ticket": "t"}, "R-111")
        self.reports, self.finished = [], []

        async def queue(action, **kw):
            self.reports.append(kw)

        async def graph(name, **kw):
            if name == "list_runs":
                return runs
            self.finished.append(kw)

        @asynccontextmanager
        async def session():
            if not graph_up:
                raise RuntimeError("down")
            yield graph
        await recover_run(path, queue, session, quiet=True)
        return path

    async def test_keeps_a_valid_claim_to_continue(self):
        path = await self.recover([{"run_id": "R-111", "status": "claimed", "expired": False}])
        self.assertEqual((self.finished, self.reports), ([], []))
        self.assertTrue(path.exists())

    async def test_closes_an_expired_claim(self):
        path = await self.recover([{"run_id": "R-111", "status": "claimed", "expired": True}])
        self.assertEqual(self.finished, [])
        self.assertEqual(self.reports[0]["state"], "released")
        self.assertFalse(path.exists())

    async def test_leaves_a_run_the_session_owns(self):
        await self.recover([{"run_id": "R-111", "status": "running"}])
        self.assertEqual(self.finished, [])
        self.assertEqual(self.reports[0]["state"], "released")

    async def test_keeps_the_record_while_the_graph_is_down(self):
        path = await self.recover([], graph_up=False)
        self.assertEqual(self.reports, [])
        self.assertEqual(json.loads(path.read_text())["run_id"], "R-111")


if __name__ == "__main__":
    unittest.main()
