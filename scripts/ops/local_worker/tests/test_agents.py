import os
import stat
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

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
