"""Tests verifying inline sample PNGs are externalized from app/sprite-motion.html [00e3d661]."""

from __future__ import annotations

import re
import unittest
from pathlib import Path

_APP_DIR = Path(__file__).resolve().parent.parent / "app"
_PNG_SIG = b"\x89PNG\r\n\x1a\n"


class TestSampleBundleExternalization(unittest.TestCase):
    def test_html_bundle_omits_inline_base64_sample_pngs(self) -> None:
        html_path = _APP_DIR / "sprite-motion.html"
        html = html_path.read_text(encoding="utf-8")
        # Externalizing the 1.46 MB inline base64 samples shrinks the HTML below 250 KB.
        self.assertLess(len(html.encode("utf-8")), 250_000)
        large_data_uris = re.findall(r"data:image/png;base64,[A-Za-z0-9+/=]{1024,}", html)
        self.assertEqual(large_data_uris, [])

    def test_external_sample_png_assets_exist_and_match_html_urls(self) -> None:
        html = (_APP_DIR / "sprite-motion.html").read_text(encoding="utf-8")
        for var_name, expected_rel in [
            ("SAMPLE_SPRITE", "samples/blackguard-sprite.png"),
            ("SAMPLE_WEAPON", "samples/blackguard-weapon.png"),
        ]:
            self.assertIn(f'var {var_name} = "{expected_rel}";', html)
            asset = _APP_DIR / expected_rel
            self.assertTrue(asset.is_file(), f"Missing external sample asset: {asset}")
            header = asset.read_bytes()[:8]
            self.assertEqual(header, _PNG_SIG, f"Invalid PNG header in {asset}")


if __name__ == "__main__":
    unittest.main()
