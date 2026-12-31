import hashlib
import json
from pathlib import Path
import runpy
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]
build = runpy.run_path(str(ROOT / ".github/scripts/jaco-site/prepare-public-build.py"))
ADD, PURCHASE = build["OPTIONAL_EVENT_KEYS"]


class PublicConfigTest(unittest.TestCase):
    def setUp(self):
        self.data = {name: "" for name in build["PUBLIC_KEYS"]}
        self.data.update({name: "false" for name in build["BOOLEAN_KEYS"]})
        self.data.update({name: "fixture-token" for name in build["REQUIRED_TOKENS"]})
        self.data.update(
            NEXT_PUBLIC_SITE_API_BASE_URL="https://jacofood.ru/backend/",
            NEXT_PUBLIC_CAFE_REVIEW_API_URL="https://jacofood.ru/backend/cafe_review",
            NEXT_PUBLIC_VK_IMG="https://mainimg.jacofood.ru/",
            NEXT_PUBLIC_YANDEX_IMG="https://mainimg.jacofood.ru/",
            NEXT_PUBLIC_YANDEX_STORAGE="https://topimg.jacofood.ru/",
        )

    def test_existing_snapshot_keeps_fingerprint(self):
        raw = json.dumps(self.data, sort_keys=True, separators=(",", ":"))
        self.assertEqual(build["fingerprint"](self.data), hashlib.sha256(raw.encode()).hexdigest())

    def test_distinct_goals_reach_runner_and_affect_fingerprint(self):
        for goals in ({ADD: "cart-1"}, {PURCHASE: "order_1"}, {ADD: "cart", PURCHASE: "order"}):
            with self.subTest(goals=goals), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                env = root / "github-env"
                env.touch(mode=0o600)
                data = build["parse_public_config"](json.dumps({**self.data, **goals}))
                self.assertNotEqual(build["fingerprint"](data), build["fingerprint"](self.data))
                proof = dict.fromkeys(("VALIDATED_SOURCE_SHA", "VALIDATED_PUBLIC_CONFIG_SHA256",
                                       "VALIDATED_PUBLIC_CONFIG_VERSION", "VALIDATED_BUILD_REQUEST_ID"), "fixture")
                build["write_github_env"](env, root, {**data, **proof})
                for name, value in goals.items():
                    self.assertIn(f"{name}={value}", env.read_text().splitlines())

    def test_invalid_or_duplicate_goals_and_unknown_keys_are_rejected(self):
        for override in ({ADD: "same", PURCHASE: "same"}, {ADD: "bad id"},
                         {PURCHASE: "a" * 129}, {ADD: "bad\nvalue"}, {"UNKNOWN": "new"}):
            with self.subTest(override=override), self.assertRaises(ValueError):
                build["validate_public_config"]({**self.data, **override})
        self.data.pop("NEXT_PUBLIC_SBP_ENABLED")
        with self.assertRaisesRegex(ValueError, "KEYS_MISMATCH"):
            build["validate_public_config"](self.data)
