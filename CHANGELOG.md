# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Sprite motion editor (`app/sprite-motion.html`) with command palette, iterated through v1–v3 canonical builds, an expanded build spec, and a slim build for Claude Design.
- 3D skeleton poser and 3D editor variants (`app/sprite-motion-3d.html`) with role-tagging and a canonical pose library.
- Blender bridge pipeline (`pipeline/apply_placement.py`) to apply placement data at the exact attach point, later extended to be roster-capable and pose-aware so it bakes the editor's pose before placing weapons.
- `pipeline/build_manifest.py` to auto-generate the roster manifest from GLB folders.
- Posing contract scaffold: role profile, blackguard role map, and pose schema (`pipeline/roleProfile.json`, `pipeline/roleMap.blackguard.example.json`, `pipeline/pose.example.json`).
- Claude-drivable posing: role-keyed world-axis poses with mesh-bake, multi-axis role poses with dual quaternion skinning (DQS) bake, and research-grounded deform fix for rigid armor.
- `place_on_hand` bridge mode so weapons ride the posed hand.
- `--deform-fix` bridge option closing the rigid-armor "candy-wrapper" artifact via master limb control.
- Weapon grip-to-tip joint chain support and `depthY`/`tipAnchor` handling in the bridge.
- Project documentation: README, Claude Design build prompts (v1–v3, 3D, 3D-pose, 3D-roles), and posing-system design notes.

### Removed

- `src/` React exploration and Vite build tooling, clearing outstanding Dependabot alerts.
