#!/usr/bin/env python3
"""Zero-dependency HTTP bridge connecting GaitLab Web UI to a local GVHMR installation.

Endpoints:
  GET  /health           -> Runtime/GVHMR availability & compute device
  POST /api/analyze      -> Run GVHMR demo.py on uploaded video and return gvhmr-gaitlab-v1 JSON
  POST /api/convert-pt   -> Convert uploaded hmr4d_results.pt to gvhmr-gaitlab-v1 JSON
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import re
import subprocess
import sys
import tempfile
from email.parser import BytesParser
from email.policy import default as email_policy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import unquote

from smpl_to_gaitlab import convert_hmr4d_pt

MAX_UPLOAD_BYTES = 250 * 1024 * 1024  # 250 MB safety cap
ALLOWED_VIDEO_EXTS = {".mp4", ".mov", ".webm", ".mkv", ".avi", ".m4v"}
LOCALHOST_ORIGIN_RE = re.compile(r"^https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$")


def detect_runtime(gvhmr_dir: str | None) -> dict[str, Any]:
    repo_candidate = gvhmr_dir or os.environ.get("GVHMR_REPO_DIR")
    repo_path = Path(repo_candidate).expanduser().resolve() if repo_candidate else None
    demo_script = repo_path / "tools" / "demo" / "demo.py" if repo_path else None
    gvhmr_available = bool(demo_script and demo_script.is_file())

    device = "cpu"
    try:
        import torch  # type: ignore

        if torch.cuda.is_available():
            device = "cuda"
        elif getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
            device = "mps"
    except ImportError:
        device = "cpu"

    return {
        "gvhmrAvailable": gvhmr_available,
        "gvhmrRepo": str(repo_path) if repo_path else None,
        "device": device,
        "pythonVersion": platform.python_version(),
    }


def _extract_upload_bytes(headers: Any, body: bytes, fallback_name: str = "upload.mp4") -> tuple[bytes, str]:
    ctype = headers.get("Content-Type", "")
    header_name = headers.get("X-Video-Filename") or headers.get("X-Filename") or fallback_name
    if "multipart/form-data" in ctype.lower():
        raw_msg = f"Content-Type: {ctype}\r\nMIME-Version: 1.0\r\n\r\n".encode("latin1") + body
        msg = BytesParser(policy=email_policy).parsebytes(raw_msg)
        for part in msg.iter_parts():
            disp = part.get("Content-Disposition", "")
            if "filename=" in disp:
                payload = part.get_payload(decode=True) or b""
                fname = part.get_filename() or header_name
                return payload, fname
    return body, header_name


def _probe_video_meta(video_path: Path) -> tuple[float, int, int]:
    fps, width, height = 30.0, 640, 480
    try:
        proc = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height,r_frame_rate",
                "-of",
                "json",
                str(video_path),
            ],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        if proc.returncode == 0:
            info = json.loads(proc.stdout)
            stream = (info.get("streams") or [{}])[0]
            width = int(stream.get("width") or width)
            height = int(stream.get("height") or height)
            rfr = str(stream.get("r_frame_rate") or "30/1")
            if "/" in rfr:
                num, den = rfr.split("/", 1)
                if float(den) > 0:
                    fps = float(num) / float(den)
            else:
                fps = float(rfr)
    except Exception:
        pass
    return fps, width, height


def _parse_bounded_float(raw: str | None, default: float, lo: float, hi: float, name: str) -> float:
    val = float(raw) if raw not in (None, "") else default
    if not (lo <= val <= hi):
        raise ValueError(f"{name} must be between {lo} and {hi}")
    return val


def _parse_bounded_int(raw: str | None, default: int, lo: int, hi: int, name: str) -> int:
    val = int(raw) if raw not in (None, "") else default
    if not (lo <= val <= hi):
        raise ValueError(f"{name} must be between {lo} and {hi}")
    return val


def create_handler(
    gvhmr_dir: str | None,
    smpl_model_dir: str | None,
    allow_unsafe_pt: bool = False,
    extra_origins: set[str] | None = None,
):
    allowed_extra = extra_origins or set()

    class GvhmrHandler(BaseHTTPRequestHandler):
        def _is_allowed_origin(self, origin: str | None) -> bool:
            if not origin:
                return False
            return bool(LOCALHOST_ORIGIN_RE.match(origin) or origin in allowed_extra)

        def _send_cors(self) -> None:
            origin = self.headers.get("Origin")
            if self._is_allowed_origin(origin):
                self.send_header("Access-Control-Allow-Origin", origin)  # type: ignore[arg-type]
                self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header(
                "Access-Control-Allow-Headers",
                "Content-Type, X-Video-Filename, X-Filename, X-Height-Cm, X-Static-Cam, X-Fps, X-Width, X-Height",
            )
            self.send_header("Access-Control-Max-Age", "86400")

        def _send_json(self, status: int, payload: dict[str, Any]) -> None:
            raw = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self._send_cors()
            self.end_headers()
            self.wfile.write(raw)

        def do_OPTIONS(self) -> None:  # noqa: N802
            self.send_response(204)
            self._send_cors()
            self.end_headers()

        def do_GET(self) -> None:  # noqa: N802
            path = self.path.split("?", 1)[0]
            if path == "/health":
                info = detect_runtime(gvhmr_dir)
                self._send_json(
                    200,
                    {
                        "status": "ok",
                        "schema": "gvhmr-gaitlab-v1",
                        **info,
                    },
                )
                return
            self._send_json(404, {"error": f"Unknown endpoint: {path}"})

        def do_POST(self) -> None:  # noqa: N802
            path = self.path.split("?", 1)[0]
            raw_len = self.headers.get("Content-Length", "0") or "0"
            try:
                length = int(raw_len)
            except ValueError:
                self._send_json(400, {"error": "Malformed Content-Length header"})
                return
            if length < 0:
                self._send_json(400, {"error": "Negative Content-Length header"})
                return
            if length > MAX_UPLOAD_BYTES:
                self._send_json(413, {"error": f"Payload exceeds {MAX_UPLOAD_BYTES // (1024 * 1024)} MB limit"})
                return
            body = self.rfile.read(length) if length > 0 else b""

            if path == "/api/convert-pt":
                if not body:
                    self._send_json(400, {"error": "Empty .pt payload"})
                    return
                try:
                    fps = _parse_bounded_float(self.headers.get("X-Fps"), 30.0, 1.0, 240.0, "X-Fps")
                    width = _parse_bounded_int(self.headers.get("X-Width"), 640, 16, 8192, "X-Width")
                    height = _parse_bounded_int(self.headers.get("X-Height"), 480, 16, 8192, "X-Height")
                    height_cm = _parse_bounded_float(self.headers.get("X-Height-Cm"), 170.0, 50.0, 250.0, "X-Height-Cm")
                except ValueError as exc:
                    self._send_json(400, {"error": str(exc)})
                    return
                with tempfile.TemporaryDirectory(prefix="gvhmr_pt_") as tmpdir:
                    pt_path = Path(tmpdir) / "hmr4d_results.pt"
                    pt_path.write_bytes(body)
                    try:
                        result = convert_hmr4d_pt(
                            pt_path,
                            fps=fps,
                            width=width,
                            height=height,
                            height_cm=height_cm,
                            smpl_model_dir=smpl_model_dir,
                            allow_unsafe_pickle=allow_unsafe_pt,
                        )
                        self._send_json(200, result)
                    except PermissionError as exc:
                        self._send_json(403, {"error": str(exc)})
                    except Exception as exc:
                        self._send_json(422, {"error": str(exc)})
                return

            if path == "/api/analyze":
                info = detect_runtime(gvhmr_dir)
                if not info["gvhmrAvailable"]:
                    self._send_json(
                        503,
                        {
                            "error": (
                                "GVHMR repository is not configured on this bridge host. "
                                "Set GVHMR_REPO_DIR (or pass --gvhmr-dir) pointing to zju3dv/GVHMR, "
                                "or run export_gvhmr_json.py on Google Colab / a CUDA GPU and click 'Import GVHMR JSON'."
                            ),
                            "gvhmrAvailable": False,
                            "device": info["device"],
                        },
                    )
                    return

                video_bytes, filename = _extract_upload_bytes(self.headers, body, "input.mp4")
                if not video_bytes:
                    self._send_json(400, {"error": "Empty video upload"})
                    return

                try:
                    height_cm = _parse_bounded_float(self.headers.get("X-Height-Cm"), 170.0, 50.0, 250.0, "X-Height-Cm")
                except ValueError as exc:
                    self._send_json(400, {"error": str(exc)})
                    return
                static_cam = str(self.headers.get("X-Static-Cam") or "").lower() in ("1", "true", "yes")
                repo_path = Path(info["gvhmrRepo"])
                demo_py = repo_path / "tools" / "demo" / "demo.py"

                with tempfile.TemporaryDirectory(prefix="gvhmr_run_") as tmpdir:
                    tmp = Path(tmpdir)
                    decoded_name = unquote(filename)
                    ext = Path(decoded_name).suffix.lower()
                    if ext not in ALLOWED_VIDEO_EXTS:
                        ext = ".mp4"
                    video_path = tmp / f"input{ext}"
                    out_dir = tmp / "out"
                    out_dir.mkdir(parents=True, exist_ok=True)
                    video_path.write_bytes(video_bytes)

                    fps, width, height = _probe_video_meta(video_path)
                    cmd = [
                        sys.executable,
                        str(demo_py),
                        f"--video={video_path}",
                        f"--output_root={out_dir}",
                    ]
                    if static_cam:
                        cmd.append("-s")

                    try:
                        proc = subprocess.run(
                            cmd,
                            cwd=str(repo_path),
                            capture_output=True,
                            text=True,
                            timeout=600,
                            check=False,
                        )
                        if proc.returncode != 0:
                            tail = (proc.stderr or proc.stdout)[-800:]
                            self._send_json(500, {"error": f"GVHMR failed (exit {proc.returncode}): {tail}"})
                            return

                        pt_files = list(out_dir.rglob("hmr4d_results.pt"))
                        if not pt_files:
                            self._send_json(500, {"error": "GVHMR completed but hmr4d_results.pt was not found."})
                            return

                        result = convert_hmr4d_pt(
                            pt_files[0],
                            fps=fps,
                            width=width,
                            height=height,
                            height_cm=height_cm,
                            smpl_model_dir=smpl_model_dir,
                        )
                        self._send_json(200, result)
                    except subprocess.TimeoutExpired:
                        self._send_json(504, {"error": "GVHMR inference timed out (>600s)."})
                    except Exception as exc:
                        self._send_json(500, {"error": str(exc)})
                return

            self._send_json(404, {"error": f"Unknown endpoint: {path}"})

        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            sys.stderr.write(f"[gvhmr-bridge] {format % args}\n")

    return GvhmrHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="GaitLab Local GVHMR 3D Bridge Server")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8765, help="Bind port (default: 8765)")
    parser.add_argument("--gvhmr-dir", default=None, help="Path to cloned zju3dv/GVHMR repository")
    parser.add_argument("--smpl-model-dir", default=None, help="Path to licensed SMPL model folder")
    parser.add_argument(
        "--allow-unsafe-pt",
        action="store_true",
        default=os.environ.get("GAITLAB_ALLOW_UNSAFE_PT") == "1",
        help="Allow weights_only=False pickle fallback on /api/convert-pt (trusted local files only)",
    )
    args = parser.parse_args()

    info = detect_runtime(args.gvhmr_dir)
    server = ThreadingHTTPServer(
        (args.host, args.port),
        create_handler(args.gvhmr_dir, args.smpl_model_dir, allow_unsafe_pt=args.allow_unsafe_pt),
    )
    print(f"GaitLab GVHMR Bridge listening on http://{args.host}:{args.port}")
    print(
        f"  device={info['device']} | gvhmrAvailable={info['gvhmrAvailable']} "
        f"| repo={info['gvhmrRepo']} | allowUnsafePt={args.allow_unsafe_pt}"
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down GVHMR bridge...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
