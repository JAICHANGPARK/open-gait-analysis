#!/usr/bin/env python3
"""CLI exporter: convert GVHMR hmr4d_results.pt to GaitLab gvhmr-gaitlab-v1 JSON."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from smpl_to_gaitlab import convert_hmr4d_pt


def main() -> None:
    parser = argparse.ArgumentParser(description="Convert GVHMR hmr4d_results.pt into GaitLab JSON")
    parser.add_argument("--input", required=True, help="Path to hmr4d_results.pt")
    parser.add_argument("--output", required=True, help="Output JSON file path")
    parser.add_argument("--fps", type=float, default=30.0, help="Video FPS (default: 30)")
    parser.add_argument("--width", type=int, default=640, help="Video width in px (default: 640)")
    parser.add_argument("--height", type=int, default=480, help="Video height in px (default: 480)")
    parser.add_argument("--height-cm", type=float, default=170.0, help="Subject height in cm (default: 170)")
    parser.add_argument("--smpl-model-dir", default=None, help="Path to SMPL model directory (optional if joints_global exists)")
    args = parser.parse_args()

    payload = convert_hmr4d_pt(
        pt_path=args.input,
        fps=args.fps,
        width=args.width,
        height=args.height,
        height_cm=args.height_cm,
        smpl_model_dir=args.smpl_model_dir,
    )

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Exported {len(payload['frames'])} GVHMR frames -> {out_path}")


if __name__ == "__main__":
    main()
