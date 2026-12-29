import os
import stat
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import agents


class AgentPathTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.root = Path(self.dir.name)

    def tearDown(self):
        self.dir.cleanup()

    def program(self, name, executable=True):
        path = self.root / name
        path.write_text("#!/bin/sh\n")
        if executable:
            path.chmod(path.stat().st_mode | stat.S_IXUSR)
        return str(path)

    def test_only_an_executable_named_for_the_agent_is_usable(self):
        codex = self.program("codex")
        self.assertEqual(agents.usable("Codex", codex), codex)
        self.assertEqual(agents.usable("Claude Code", codex), "")
        self.assertEqual(agents.usable("Codex", self.program("sh")), "")
        self.assertEqual(agents.usable("Codex", "codex"), "")
        self.assertEqual(agents.usable("Hermes", codex), "")
        (self.root / "plain").mkdir()
        self.assertEqual(agents.usable("Codex", str(self.root / "plain" / "codex")), "")

    def test_non_executable_file_is_not_usable(self):
        self.assertEqual(agents.usable("Codex", self.program("codex", executable=False)), "")

    def test_saved_path_wins_and_a_bad_one_is_not_replaced(self):
        codex = self.program("codex")
        self.assertEqual(agents.executable("Codex", {"Codex": codex}), codex)
        with patch.object(agents, "detect", return_value=[codex]):
            self.assertEqual(agents.executable("Codex", {"Codex": "/nowhere/codex"}), "")
            self.assertEqual(agents.executable("Codex", {}), codex)

    def test_check_reports_a_bad_saved_path_without_running_anything(self):
        with patch.object(agents, "run") as run:
            result = agents.check("Codex", "/nowhere/codex")
        run.assert_not_called()
        self.assertFalse(result["found"])

    def test_a_link_and_its_target_are_listed_once(self):
        target = self.program("docker")
        links = self.root / "bin"
        links.mkdir()
        (links / "docker").symlink_to(target)
        with patch.object(agents.shutil, "which", return_value=str(links / "docker")), \
                patch.object(agents, "SEARCH", [str(self.root)]):
            self.assertEqual(agents.detect("Hermes"), [str(links / "docker")])

    def test_detect_reads_usual_locations(self):
        codex = self.program("codex")
        with patch.object(agents, "SEARCH", [str(self.root)]), patch("agents.shutil.which", return_value=None):
            self.assertEqual(agents.detect("Codex"), [codex])


class AddressTests(unittest.TestCase):
    def test_accepts_every_apps_script_web_app_address_form(self):
        from poll import URL
        for url in ("https://script.google.com/macros/s/AKfy-x_1/exec",
                    "https://script.google.com/a/macros/example.com/s/AKfy-x_1/exec",
                    "https://script.google.com/a/example.com/macros/s/AKfy-x_1/exec"):
            self.assertTrue(URL.fullmatch(url), url)
        for url in ("https://script.google.com.evil.test/macros/s/x/exec", "http://script.google.com/macros/s/x/exec",
                    "https://script.google.com/macros/s/x/dev"):
            self.assertFalse(URL.fullmatch(url), url)


if __name__ == "__main__":
    unittest.main()


class DeepCheckTests(unittest.TestCase):
    def test_enabled_hermes_servers_keep_names_with_spaces(self):
        listing = ("  document-graph-https https://document-graph-36...   11 selected  ✓ enabled\n"
                   "  mcp-gateway      http://horology-mcp-gatew...   all          ✗ disabled\n"
                   "  Composio Coordinator https://backend.composio....   all          ✓ enabled\n")
        self.assertEqual(agents.enabled_servers(listing), ["document-graph-https", "Composio Coordinator"])

    def test_connector_lines_read_claude_mcp_list(self):
        out = ("claude.ai Horology-document-graph: https://document-graph-1.run.app/… - ✔ Connected\n"
               "claude.ai GitBook: https://mcp.gitbook.com/… - ! Needs authentication\n")
        lines = agents.mcp_lines(out, lambda n: n, "claude.mcp")
        self.assertEqual([l["level"] for l in lines], ["ok"])  # no gateway: it is optional
        self.assertEqual([(l["key"], l["level"]) for l in agents.mcp_lines("", lambda n: n, "claude.mcp")],
                         [("claude.mcp.document-graph", "bad")])
        out = ("claude.ai Horology-tools: https://mcp-gateway-1.run.app/… - ! Needs authentication\n"
               "claude.ai Horology-document-graph: https://document-graph-1.run.app/… - ✗ Failed to connect\n")
        self.assertEqual([l["level"] for l in agents.mcp_lines(out, lambda n: n, "claude.mcp")], ["bad", "warn"])
        local = "gateway: http://127.0.0.1:8767/mcp (HTTP) - \u2714 Connected"
        self.assertEqual([l["level"] for l in agents.mcp_lines(local, lambda n: n, "claude.mcp")], ["bad", "ok"])

    def test_codex_connections_read_auth_status_not_the_word_oauth(self):
        import json
        server = lambda url, auth: {"enabled": True, "transport": {"url": url}, "auth_status": auth}
        out = json.dumps([server("https://document-graph-1.run.app/mcp", "o_auth"),
                          server("https://mcp-gateway-1.run.app/mcp", "not_logged_in")])
        self.assertEqual([(l["level"], l["message"]) for l in agents.codex_mcp_lines(out)],
                         [("ok", "Signed in"), ("warn", "Needs you to sign in.")])
        self.assertEqual([l["level"] for l in agents.codex_mcp_lines("not json")], ["bad"])

    def test_codex_finds_a_document_graph_on_this_computer_by_name(self):
        import json
        def level(auth, url="http://127.0.0.1:8765/mcp"):
            server = {"name": "horology-document-graph", "enabled": True, "transport": {"url": url}, "auth_status": auth}
            return [l["level"] for l in agents.codex_mcp_lines(json.dumps([server]))]
        self.assertEqual(level("unknown"), ["ok"])  # what Codex says for a service without sign-in
        self.assertEqual(level("unsupported"), ["ok"])
        self.assertEqual(level("not_logged_in"), ["warn"])
        self.assertEqual(level("unknown", "https://graph.example.com/mcp"), ["warn"])

    def test_details_are_skipped_for_a_missing_agent(self):
        self.assertEqual(agents.details("Hermes", {"found": False, "path": ""}), [])

    def test_hermes_needs_docker_running_and_the_container_up(self):
        stopped = Mock(returncode=0, stdout="false\n")
        with patch.object(agents, "run", side_effect=[Mock(returncode=0, stdout="29.8.0"), stopped]):
            self.assertEqual(agents.hermes_status("docker"), (False, "", "The Hermes container is stopped. Run the Hermes bootstrap."))
        with patch.object(agents, "run", return_value=Mock(returncode=1, stdout="")):
            self.assertFalse(agents.hermes_status("docker")[0])
