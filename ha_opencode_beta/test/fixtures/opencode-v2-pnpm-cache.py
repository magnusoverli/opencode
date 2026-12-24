#!/usr/bin/env python3
"""Exercise pnpm cache eviction before V2 generation tree validation."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
ADDON_ROOT = Path(__file__).resolve().parents[2]
MIGRATOR_PATH = ADDON_ROOT / "rootfs" / "usr" / "local" / "bin" / "opencode-v2-migrate.py"
TARGET_VERSION = "2.5.1"
MANAGED_WORKSPACE = "/run/opencode-v2/workspace"


def load_migrator():
    spec = importlib.util.spec_from_file_location("opencode_v2_migrate", MIGRATOR_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def make_generation(root, name):
    generation = root / "generations" / name
    for relative in ("home", "config", "state", "data/opencode", "cache"):
        (generation / relative).mkdir(parents=True, exist_ok=True)
    (generation / "data/opencode/opencode.db").write_bytes(b"fixture-database")
    (generation / "generation.json").write_text(json.dumps({
        "format": "ha-opencode-v2-migration/v1",
        "generation": name,
        "status": "validated",
        "target_version": TARGET_VERSION,
        "workspace_projection": MANAGED_WORKSPACE,
    }))
    (root / "work").mkdir()
    (root / "current").write_text(name + "\n")
    return generation


def seed_pnpm_cache(generation, outside):
    store = generation / "data/pnpm/store/v10/files/13"
    store.mkdir(parents=True)
    package = store / "package.js"
    package.write_text("fixture-store-content")
    os.link(package, store / "package-hardlink.js")
    projects = generation / "data/pnpm/store/v10/projects"
    projects.mkdir(parents=True)
    project = outside / "project"
    project.mkdir()
    (project / "marker").write_text("outside-project")
    (projects / "fixture").symlink_to(project, target_is_directory=True)
    home_store = generation / "home/.local/share/pnpm/store/v3/files"
    home_store.mkdir(parents=True)
    home_file = home_store / "file"
    home_file.write_text("home-store")
    os.link(home_file, home_store / "file-link")


class PnpmCacheEviction(unittest.TestCase):
    def test_prepare_evicts_pnpm_cache_and_preserves_generation_state(self):
        migrator = load_migrator()
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary) / "v2"
            outside = Path(temporary) / "outside"
            outside.mkdir()
            name = "a" * 32
            generation = make_generation(root, name)
            seed_pnpm_cache(generation, outside)
            (generation / "config/opencode").mkdir(parents=True, exist_ok=True)
            settings = generation / "config/opencode/settings.json"
            settings.write_text('{"keep": true}')
            note = generation / "state/note.txt"
            note.write_text("keep")

            with self.assertRaises(migrator.MigrationError):
                migrator.validate_tree(generation)

            result = subprocess.run(
                [sys.executable, "-B", str(MIGRATOR_PATH), "prepare",
                 "--root", str(root), "--source-data", str(Path(temporary) / "missing-source"),
                 "--target-version", TARGET_VERSION],
                text=True, capture_output=True, timeout=10,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(
                json.loads(result.stdout),
                {"status": "already_activated", "generation": name},
            )
            self.assertFalse((generation / "data/pnpm").exists())
            self.assertFalse((generation / "home/.local/share/pnpm").exists())

            evicted = root / "cache" / "evicted-pnpm" / name / "data/pnpm/store/v10"
            package = evicted / "files/13/package.js"
            self.assertTrue(package.is_file())
            self.assertEqual(package.read_text(), "fixture-store-content")
            self.assertEqual(package.stat().st_nlink, 2)
            link = evicted / "projects/fixture"
            self.assertTrue(link.is_symlink())
            self.assertEqual((outside / "project/marker").read_text(), "outside-project")
            home_file = root / "cache" / "evicted-pnpm" / name / "home/.local/share/pnpm/store/v3/files/file"
            self.assertTrue(home_file.is_file())
            self.assertEqual(home_file.stat().st_nlink, 2)

            self.assertEqual(settings.read_text(), '{"keep": true}')
            self.assertEqual(note.read_text(), "keep")
            self.assertEqual((generation / "data/opencode/opencode.db").read_bytes(), b"fixture-database")
            self.assertEqual((outside / "project/marker").read_text(), "outside-project")

            other = generation / "data/keep"
            other.mkdir()
            original = other / "file"
            original.write_text("state")
            os.link(original, other / "hardlink")
            with self.assertRaises(migrator.MigrationError) as raised:
                migrator.validate_tree(generation)
            self.assertEqual(raised.exception.code, "unsafe_hardlink")

    def test_prepare_refuses_symlinked_data_parent_without_touching_target(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary) / "v2"
            outside = Path(temporary) / "outside"
            name = "b" * 32
            generation = make_generation(root, name)
            outside.mkdir()
            external_pnpm = outside / "pnpm/store/v10/files"
            external_pnpm.mkdir(parents=True)
            target = external_pnpm / "keep.js"
            target.write_text("outside-data")
            shutil.rmtree(generation / "data")
            (generation / "data").symlink_to(outside, target_is_directory=True)

            result = subprocess.run(
                [sys.executable, "-B", str(MIGRATOR_PATH), "prepare",
                 "--root", str(root), "--source-data", str(Path(temporary) / "missing-source"),
                 "--target-version", TARGET_VERSION],
                text=True, capture_output=True, timeout=10,
            )
            self.assertEqual(result.returncode, 1)
            self.assertIn("unsafe_symlink", result.stderr)
            self.assertEqual(target.read_text(), "outside-data")
            self.assertTrue((generation / "data").is_symlink())
            self.assertFalse((root / "cache" / "evicted-pnpm").exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
