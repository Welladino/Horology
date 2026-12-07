import asyncio
import os
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock, patch
from worker import claude_local, codex_local, process_one, item_prompt


class WorkerTests(unittest.IsolatedAsyncioTestCase):
    async def exercise(self, items=None, history=None, claim=True, spawn_error=False, agent_type=None, programs=None,
                       request=None):
        ready = {"ID":"1","Agent type":agent_type or "Claude Code","Agent status":"Ready","Run location":"Local"}
        self.reads = iter(items or [ready, ready])
        self.events = []
        self.reports = []

        async def queue(action, **kw):
            if action == "poll":
                request = {"id":"1","ticket":"fixture"}
                if agent_type is not None:
                    request["agentType"] = agent_type
                return request
            if action == "read":
                return next(self.reads)
            self.reports.append(kw)
            self.events.append(kw["state"])

        async def graph(name, **kw):
            self.events.append((name, kw))
            if name == "list_runs":
                return history or []
            if name == "claim_item":
                return {"claimed":claim,"run_id":"R-2"}

        self.launchers = {name: AsyncMock(side_effect=OSError() if spawn_error else None, return_value="demo")
                          for name in ("Claude Code", "Codex")}
        await process_one(queue, graph, self.launchers, request=request, programs=programs)
        if isinstance(agent_type, str) or agent_type is None:
            return self.launchers.get(agent_type or "Claude Code")

    async def test_normal(self):
        (await self.exercise()).assert_awaited_once_with("1","R-2","claude")
        self.assertEqual(self.events[-1],"review")
        self.assertIn(("claim_item",dict(pipeline_id=1,agent_type="Claude Code",run_location="Local",kind="run")),self.events)
        self.launchers["Codex"].assert_not_awaited()

    async def test_codex_uses_its_launcher_and_durable_status(self):
        history = [{"run_id": "R-2", "status": "done", "session_link": "saved-id"}]
        (await self.exercise(agent_type="Codex", history=history)).assert_awaited_once_with("1", "R-2", "codex")
        self.launchers["Claude Code"].assert_not_awaited()
        self.assertIn(("claim_item", dict(pipeline_id=1, agent_type="Codex", run_location="Local", kind="run")), self.events)
        self.assertEqual(self.reports[-1]["sessionLink"], "saved-id")
        self.assertTrue(self.reports[-1]["closed"])

    async def test_unsupported_agent_is_released_without_claim(self):
        for agent_type in ("Hermes", "ChatGPT Work", ["Codex"]):
            with self.subTest(agent_type=agent_type):
                await self.exercise(agent_type=agent_type)
                self.assertEqual(self.events, ["released"])
                for launch in self.launchers.values():
                    launch.assert_not_awaited()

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
        reassigned = {**item, "Agent type": "Codex"}
        (await self.exercise(items=[item,reassigned])).assert_not_awaited()
        self.launchers["Codex"].assert_not_awaited()
        self.assertEqual(self.events[-2][1]["status"],"released")

    async def test_launch_failure(self):
        await self.exercise(agent_type="Codex", spawn_error=True)
        self.assertEqual(self.events[-2][1]["status"],"failed")
        self.assertEqual(self.events[-1],"failed")
        self.assertIn("Codex", self.reports[-1]["message"])


    async def test_uses_the_program_this_computer_checked(self):
        launch = await self.exercise(agent_type="Codex", programs={"Codex": "/opt/homebrew/bin/codex"},
                                     request={"id": "1", "ticket": "fixture", "agentType": "Codex"})
        launch.assert_awaited_once_with("1", "R-2", "/opt/homebrew/bin/codex")

    async def test_missing_program_fails_the_run_without_launching(self):
        launch = await self.exercise(agent_type="Codex", programs={"Codex": ""})
        launch.assert_not_awaited()
        self.assertEqual(self.events[-1], "failed")
        self.assertIn("Computers page", self.reports[-1]["message"])

    async def test_heartbeat_checks_in_until_cancelled(self):
        from worker import heartbeat
        calls = []

        async def queue(action, **kw):
            calls.append(action)
        task = asyncio.create_task(heartbeat(queue, seconds=0.01))
        await asyncio.sleep(0.05)
        task.cancel()
        self.assertIn("ping", calls)


class LauncherTests(unittest.IsolatedAsyncioTestCase):
    async def test_uses_fixed_cli_arguments_and_removes_worker_credentials(self):
        prompt = item_prompt("1", "R-2")
        self.assertIn("Pipeline item 1, run R-2", prompt)
        self.assertIn("plugins/horology-workflows/skills/horology-supervisor/SKILL.md", prompt)
        self.assertIn("do not dispatch other items", prompt)
        thread_id = "0199a213-81c0-7800-8aa1-bbab2a035a53"
        cases = [
            (claude_local, ("claude", "-p", prompt, "--permission-mode", "auto", "--output-format", "json"),
             b'{"session_id":"claude-session"}', "claude-session"),
            (codex_local, ("codex", "exec", "--json", "--sandbox", "workspace-write",
                           "-c", 'approval_policy="never"', prompt),
             b'cli notice\nnull\n{"type":"turn.started"}\n'
             + f'{{"type":"thread.started","thread_id":"{thread_id}"}}\n'.encode(), thread_id),
        ]
        for launch, args, output, expected in cases:
            with self.subTest(cli=args[0]), patch.dict(os.environ, {"HOROLOGY_WORKER_TOKEN": "fixture"}):
                proc = Mock(communicate=AsyncMock(return_value=(output, None)))
                with patch("worker.asyncio.create_subprocess_exec", new=AsyncMock(return_value=proc)) as spawn:
                    self.assertEqual(await launch("1", "R-2", args[0]), expected)
                spawn.assert_awaited_once()
                self.assertEqual(spawn.await_args.args, args)
                self.assertEqual(spawn.await_args.kwargs["cwd"], Path(__file__).resolve().parents[4])
                self.assertEqual(spawn.await_args.kwargs["stdin"], asyncio.subprocess.DEVNULL)
                self.assertNotIn("HOROLOGY_WORKER_TOKEN", spawn.await_args.kwargs["env"])


if __name__ == "__main__":
    unittest.main()
