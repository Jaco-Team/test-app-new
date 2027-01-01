from pathlib import Path
import json
import os
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]


class PullRequestRunnerTest(unittest.TestCase):
    def test_build_has_no_registry_access_and_is_required_for_pull_requests(self):
        workflow = (ROOT / ".github/workflows/production-image.yml").read_text()
        checks, publish = workflow.split("\n  publish:\n")
        job = checks.split("\n  ui_checks:\n")[1]
        self.assertIn("if: github.event_name == 'pull_request'", job)
        self.assertIn("vars.SITE_API_TEST_BASE_URL", job)
        self.assertIn("bash tests/contracts/check-runner.sh", job)
        self.assertIn("contents: read", job)
        self.assertNotIn("packages: write", checks)
        self.assertNotIn("secrets.", checks)
        self.assertNotIn("continue-on-error", job)
        self.assertIn("github.event_name == 'workflow_dispatch'", publish)
        self.assertIn("NEXT_PUBLIC_SITE_ISOLATED=false", publish)
        script = (ROOT / "tests/contracts/check-runner.sh").read_text()
        for snippet in ["set -euo pipefail", "test:backend-contract", "--target runner",
                        "NEXT_PUBLIC_SITE_ISOLATED=true", "--network none", "bank-return.mts",
                        'initial-assets.mts "$PLAYWRIGHT_BASE_URL"', "isolatedCity.spec.ts", "startup.spec.ts",
                        "accessibility.spec.ts", "profileSession.spec.ts", "paymentIsolation.spec.ts", "test:contract-sync"]:
            self.assertIn(snippet, script)
        for snippet in ["--push", "docker push", "docker login"]:
            self.assertNotIn(snippet, script)

    def test_no_catalog_skips_or_production_api_in_ci(self):
        for url in ["", "https://jacofood.ru/backend/", "https://api2.jacochef.ru/"]:
            with self.subTest(url=url):
                result = subprocess.run(
                    ["node", "--test", "tests/contracts/site-catalog.test.mts"],
                    cwd=ROOT, env={**os.environ, "CI": "1", "SITE_API_TEST_BASE_URL": url},
                    capture_output=True, timeout=10, text=True,
                )
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("тестового", result.stdout + result.stderr)

    def test_cart_examples_match_by_value_and_detect_the_changed_file(self):
        with tempfile.TemporaryDirectory() as backend:
            peer = Path(backend) / "tests/Fixtures/Site"
            peer.mkdir(parents=True)
            names = ["site-responses.json", "cart-quote-cases.json"]
            for name in names:
                data = json.loads((ROOT / "tests/contracts" / name).read_text())
                (peer / name).write_text(json.dumps(data, sort_keys=True))

            def check():
                return subprocess.run(
                    ["node", "--test", "tests/contracts/sync-fixtures.test.mts"],
                    cwd=ROOT, env={**os.environ, "LARAVEL_SITE_ROOT": backend},
                    capture_output=True, timeout=10, text=True,
                )

            self.assertEqual(check().returncode, 0)
            for name in names:
                with self.subTest(name=name):
                    path = peer / name
                    original = path.read_text()
                    path.write_text("{}")
                    result = check()
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn(name, result.stdout + result.stderr)
                    path.write_text(original)

    def test_node_version_and_staged_extensions(self):
        self.assertEqual((ROOT / ".nvmrc").read_text().strip(), "24")
        for manifest in ["package.json", "stories/package.json"]:
            data = json.loads((ROOT / manifest).read_text())
            self.assertEqual(data["engines"]["node"], "^24.0.0")
        rules = json.loads((ROOT / "package.json").read_text())["lint-staged"]
        self.assertEqual(sum("mts" in glob for glob in rules), 2)
