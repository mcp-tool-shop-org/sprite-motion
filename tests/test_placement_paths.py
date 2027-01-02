"""Wave G23 [e0c76470] — Roster export path containment regression tests."""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))

from placement_paths import resolve_roster_output_path, safe_output_stem


class TestPlacementPaths(unittest.TestCase):
    def test_safe_output_stem_accepts_valid_identifiers(self) -> None:
        for valid in ("blackguard", "knight_01", "raider-captain.v2"):
            self.assertEqual(safe_output_stem(valid), valid)

    def test_safe_output_stem_rejects_traversal_separators_and_reserved_names(self) -> None:
        invalid_cases = [
            "",
            None,
            123,
            ".",
            "..",
            "../evil",
            "..\\evil",
            "sub/char",
            "sub\\char",
            "bad..name",
            "bad\x00name",
            "-leading",
            "CON",
            "nul.glb",
            "com1",
            "lpt9.txt",
            "a" * 200,
        ]
        for bad in invalid_cases:
            with self.subTest(bad=bad):
                with self.assertRaises(ValueError):
                    safe_output_stem(bad)

    def test_resolve_roster_output_path_confines_to_outdir(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            outdir = os.path.join(tmp, "exports")
            os.makedirs(outdir)
            resolved = resolve_roster_output_path(outdir, "blackguard")
            self.assertEqual(os.path.dirname(resolved), os.path.realpath(outdir))
            self.assertEqual(os.path.basename(resolved), "blackguard_placed.glb")

    def test_resolve_roster_output_path_rejects_invalid_outdir_dir_and_symlink(self) -> None:
        with self.assertRaises(ValueError):
            resolve_roster_output_path("", "blackguard")
        with self.assertRaises(ValueError):
            resolve_roster_output_path("bad\x00dir", "blackguard")

        with tempfile.TemporaryDirectory() as tmp:
            outdir = os.path.join(tmp, "exports")
            os.makedirs(outdir)

            # Reject directory collision
            colliding_dir = os.path.join(outdir, "dirchar_placed.glb")
            os.makedirs(colliding_dir)
            with self.assertRaises(ValueError):
                resolve_roster_output_path(outdir, "dirchar")

            # Reject symlink pointing outside outdir (skip cleanly if OS denies symlink privilege)
            outside = os.path.join(tmp, "outside.glb")
            Path(outside).write_bytes(b"glTF")
            sym_path = os.path.join(outdir, "symchar_placed.glb")
            try:
                os.symlink(outside, sym_path)
            except OSError:
                return
            with self.assertRaises(ValueError):
                resolve_roster_output_path(outdir, "symchar")


if __name__ == "__main__":
    unittest.main()
