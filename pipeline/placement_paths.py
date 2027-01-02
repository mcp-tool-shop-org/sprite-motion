"""Pure-Python path containment helpers for sprite-motion roster exports.

Kept dependency-free (no bpy / numpy) so security guards can be unit-tested
offline and shared directly by ``pipeline/apply_placement.py``.
"""

from __future__ import annotations

import os
import re

_SAFE_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
_WINDOWS_RESERVED_RE = re.compile(
    r"^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)", re.IGNORECASE
)


def safe_output_stem(name: object, label: str = "skeleton") -> str:
    """Validate an identifier used as a single filename stem (no traversal)."""
    if not isinstance(name, str) or not name:
        raise ValueError(f"{label} must be a non-empty string")
    if "\0" in name or "/" in name or "\\" in name or ".." in name:
        raise ValueError(f"{label} contains forbidden path characters")
    if not _SAFE_NAME_RE.match(name):
        raise ValueError(f"{label} must match {_SAFE_NAME_RE.pattern}")
    if _WINDOWS_RESERVED_RE.match(name):
        raise ValueError(f"{label} uses a reserved device name")
    return name


def resolve_roster_output_path(
    outdir: object, skeleton_name: object, suffix: str = "_placed.glb"
) -> str:
    """Resolve and confine a roster export path strictly inside ``outdir``.

    Validates ``skeleton_name`` via :func:`safe_output_stem`, rejects symlinks
    (including dangling symlinks) and directories at the destination, and
    confirms the canonical path stays directly inside ``realpath(outdir)``.
    """
    if not isinstance(outdir, str) or not outdir or "\0" in outdir:
        raise ValueError("outdir must be a non-empty path without NUL bytes")
    name = safe_output_stem(skeleton_name, "skeleton")
    real_outdir = os.path.realpath(outdir)
    candidate = os.path.join(real_outdir, f"{name}{suffix}")
    if os.path.islink(candidate):
        raise ValueError(f"output path must not be a symlink: {candidate}")
    if os.path.isdir(candidate):
        raise ValueError(f"output path must not be a directory: {candidate}")
    real_candidate = os.path.realpath(candidate)
    try:
        common = os.path.commonpath([real_outdir, real_candidate])
    except ValueError as exc:
        raise ValueError(
            f"output path escapes output directory: {real_candidate}"
        ) from exc
    if (
        common != real_outdir
        or os.path.dirname(real_candidate) != real_outdir
        or real_candidate == real_outdir
    ):
        raise ValueError(f"output path escapes output directory: {real_candidate}")
    return real_candidate
