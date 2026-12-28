from __future__ import annotations

import json
import math
import sys
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from server import create_handler  # noqa: E402
from smpl_to_gaitlab import SMPL_IDX, convert_smpl_joints_to_gaitlab  # noqa: E402


def make_walking_smpl_sequence(num_frames: int = 90, fps: float = 30.0) -> list[list[list[float]]]:
    """Generate a physically grounded synthetic SMPL (L, 24, 3) Y-up walking sequence."""
    seq: list[list[list[float]]] = []
    speed_mps = 1.2
    for i in range(num_frames):
        t = i / fps
        phase = 2.0 * math.pi * 0.95 * t
        prog_z = speed_mps * t
        pel_y = 0.95 + 0.02 * abs(math.sin(phase))

        l_swing = math.sin(phase)
        r_swing = -l_swing
        l_lift = max(0.0, math.cos(phase)) * 0.08
        r_lift = max(0.0, -math.cos(phase)) * 0.08

        joints = [[0.0, pel_y, prog_z] for _ in range(24)]
        joints[SMPL_IDX["pelvis"]] = [0.0, pel_y, prog_z]
        joints[SMPL_IDX["nose"]] = [0.0, pel_y + 0.62, prog_z]
        # Standard right-handed SMPL Y-up walking along +Z:
        # subject's anatomical LEFT is +X, RIGHT is -X.
        joints[SMPL_IDX["leftShoulder"]] = [0.18, pel_y + 0.44, prog_z]
        joints[SMPL_IDX["rightShoulder"]] = [-0.18, pel_y + 0.44, prog_z]
        joints[SMPL_IDX["leftElbow"]] = [0.22, pel_y + 0.16, prog_z - l_swing * 0.12]
        joints[SMPL_IDX["rightElbow"]] = [-0.22, pel_y + 0.16, prog_z - r_swing * 0.12]
        joints[SMPL_IDX["leftWrist"]] = [0.22, pel_y - 0.04, prog_z - l_swing * 0.2]
        joints[SMPL_IDX["rightWrist"]] = [-0.22, pel_y - 0.04, prog_z - r_swing * 0.2]
        joints[SMPL_IDX["leftHip"]] = [0.1, pel_y - 0.04, prog_z]
        joints[SMPL_IDX["rightHip"]] = [-0.1, pel_y - 0.04, prog_z]
        joints[SMPL_IDX["leftKnee"]] = [0.1, pel_y - 0.46 + l_lift * 0.5, prog_z + l_swing * 0.18]
        joints[SMPL_IDX["rightKnee"]] = [-0.1, pel_y - 0.46 + r_lift * 0.5, prog_z + r_swing * 0.18]
        joints[SMPL_IDX["leftAnkle"]] = [0.1, 0.06 + l_lift, prog_z + l_swing * 0.34]
        joints[SMPL_IDX["rightAnkle"]] = [-0.1, 0.06 + r_lift, prog_z + r_swing * 0.34]
        joints[SMPL_IDX["leftToe"]] = [0.1, 0.0 + l_lift, prog_z + l_swing * 0.34 + 0.14]
        joints[SMPL_IDX["rightToe"]] = [-0.1, 0.0 + r_lift, prog_z + r_swing * 0.34 + 0.14]
        seq.append(joints)
    return seq


class GvhmrBridgeTests(unittest.TestCase):
    def test_convert_smpl_joints_gravity_and_progression(self) -> None:
        seq = make_walking_smpl_sequence(num_frames=90, fps=30.0)
        payload = convert_smpl_joints_to_gaitlab(
            joints_global=seq,
            fps=30.0,
            width=720,
            height=404,
            height_cm=170.0,
            y_up=True,
            device="cpu",
        )
        self.assertEqual(payload["schema"], "gvhmr-gaitlab-v1")
        self.assertEqual(payload["engine"], "gvhmr")
        self.assertEqual(len(payload["frames"]), 90)

        first = payload["frames"][0]
        last = payload["frames"][-1]
        # Gravity flip: Y-up head (+0.62 above pelvis) becomes negative Y in GaitLab (+Y down)
        self.assertLess(first["worldKeypoints"]["nose"]["y"], -0.5)
        # Feet below pelvis -> positive Y in GaitLab
        self.assertGreater(first["worldKeypoints"]["leftAnkle"]["y"], 0.7)
        # Monotonic world progression along ground plane
        self.assertEqual(first["worldProgressPctH"], 0.0)
        self.assertGreater(last["worldProgressPctH"], 190.0)
        # Stance toe clearance hits near 0%H
        min_l_toe = min(f["terrainClearancePctH"]["leftToe"] for f in payload["frames"])
        min_r_toe = min(f["terrainClearancePctH"]["rightToe"] for f in payload["frames"])
        self.assertLess(min_l_toe, 0.5)
        self.assertLess(min_r_toe, 0.5)
        # Right-handedness check: cross(rightHip - leftHip, down=(0,1,0)) must align with heel -> toe forward
        wkp = first["worldKeypoints"]
        rx = wkp["rightHip"]["x"] - wkp["leftHip"]["x"]
        rz = wkp["rightHip"]["z"] - wkp["leftHip"]["z"]
        fx, fz = -rz, rx  # cross((rx,0,rz), (0,1,0))
        ftx = wkp["rightFootIndex"]["x"] - wkp["rightHeel"]["x"]
        ftz = wkp["rightFootIndex"]["z"] - wkp["rightHeel"]["z"]
        self.assertGreater(fx * ftx + fz * ftz, 0.0)
        # Pinhole projected 2D coords stay inside frame
        for name in ("leftHip", "rightHip", "leftAnkle", "rightAnkle"):
            kp = first["keypoints"][name]
            self.assertGreaterEqual(kp["x"], 0.0)
            self.assertLessEqual(kp["x"], 1.0)
            self.assertGreaterEqual(kp["y"], 0.0)
            self.assertLessEqual(kp["y"], 1.0)

    def test_joints_incam_ydown_projection_is_upright(self) -> None:
        seq_global = make_walking_smpl_sequence(num_frames=3, fps=30.0)
        # Convert Y-up global joints into OpenCV Y-down camera coordinates 4m in front of camera
        seq_incam = []
        for frame in seq_global:
            cam_f = []
            for j in frame:
                cam_f.append([j[0], -j[1] + 0.9, j[2] + 4.0])
            seq_incam.append(cam_f)

        payload = convert_smpl_joints_to_gaitlab(
            joints_global=seq_global,
            joints_incam=seq_incam,
            fps=30.0,
            width=640,
            height=480,
            height_cm=170.0,
            y_up=True,
            incam_y_up=False,
            device="cpu",
        )
        kp = payload["frames"][0]["keypoints"]
        self.assertLess(kp["nose"]["y"], kp["leftHip"]["y"])
        self.assertLess(kp["leftHip"]["y"], kp["leftAnkle"]["y"])
        self.assertLess(kp["leftAnkle"]["y"], kp["leftHeel"]["y"])

    def test_http_bridge_health_cors_and_unconfigured_analyze(self) -> None:
        server = ThreadingHTTPServer(("127.0.0.1", 0), create_handler(None, None))
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            # Allowed localhost Origin echoes back with Vary: Origin
            local_req = urllib.request.Request(
                f"http://127.0.0.1:{port}/health",
                headers={"Origin": "http://127.0.0.1:5173"},
            )
            with urllib.request.urlopen(local_req, timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                self.assertEqual(resp.headers.get("Access-Control-Allow-Origin"), "http://127.0.0.1:5173")
                self.assertEqual(resp.headers.get("Vary"), "Origin")
                data = json.loads(resp.read().decode("utf-8"))
                self.assertEqual(data["status"], "ok")
                self.assertEqual(data["schema"], "gvhmr-gaitlab-v1")
                self.assertFalse(data["gvhmrAvailable"])

            # Untrusted external Origin receives NO Access-Control-Allow-Origin header
            evil_req = urllib.request.Request(
                f"http://127.0.0.1:{port}/health",
                headers={"Origin": "https://evil.example"},
            )
            with urllib.request.urlopen(evil_req, timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                self.assertIsNone(resp.headers.get("Access-Control-Allow-Origin"))

            # Oversized Content-Length rejected cleanly with HTTP 413
            import socket
            with socket.create_connection(("127.0.0.1", port), timeout=5) as sock:
                sock.sendall(
                    b"POST /api/convert-pt HTTP/1.1\r\n"
                    b"Host: 127.0.0.1\r\n"
                    b"Content-Length: 999999999\r\n"
                    b"Connection: close\r\n\r\n"
                )
                raw_resp = sock.recv(4096).decode("latin1")
                self.assertIn("413", raw_resp.splitlines()[0])

            # Malformed Content-Length rejected cleanly with HTTP 400
            with socket.create_connection(("127.0.0.1", port), timeout=5) as sock:
                sock.sendall(
                    b"POST /api/convert-pt HTTP/1.1\r\n"
                    b"Host: 127.0.0.1\r\n"
                    b"Content-Length: notanumber\r\n"
                    b"Connection: close\r\n\r\n"
                )
                raw_resp = sock.recv(4096).decode("latin1")
                self.assertIn("400", raw_resp.splitlines()[0])

            req = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/analyze",
                data=b"fake-video-bytes",
                method="POST",
                headers={"Content-Type": "application/octet-stream"},
            )
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(req, timeout=5)
            self.assertEqual(ctx.exception.code, 503)
            err_body = json.loads(ctx.exception.read().decode("utf-8"))
            ctx.exception.close()
            self.assertFalse(err_body["gvhmrAvailable"])
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
