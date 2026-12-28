"""Convert GVHMR / SMPL 24-joint gravity-aligned 3D output into GaitLab JSON.

Schema: gvhmr-gaitlab-v1
Coordinate conventions:
  - Input GVHMR world joints (smpl_params_global): gravity Y-up meters (default y_up=True)
  - Output GaitLab worldKeypoints: pelvis-centered meters (+X right, +Y down, +Z away)
  - Output GaitLab worldProgressPctH: cumulative horizontal pelvis progression (% height)
  - Output GaitLab terrainClearancePctH: gravity-aligned foot clearance above global floor (% height)
"""

from __future__ import annotations

import math
import os
from pathlib import Path
from typing import Any, Sequence

# Standard SMPL 24-joint topology indices
SMPL_IDX = {
    "pelvis": 0,
    "leftHip": 1,
    "rightHip": 2,
    "leftKnee": 4,
    "rightKnee": 5,
    "leftAnkle": 7,
    "rightAnkle": 8,
    "leftToe": 10,
    "rightToe": 11,
    "nose": 15,  # Head proxy
    "leftShoulder": 16,
    "rightShoulder": 17,
    "leftElbow": 18,
    "rightElbow": 19,
    "leftWrist": 20,
    "rightWrist": 21,
}

# Standard SMPL 6890-vertex heel contact indices
SMPL_HEEL_VERT_L = 3387
SMPL_HEEL_VERT_R = 6787


def _vec(p: Sequence[float]) -> tuple[float, float, float]:
    return (float(p[0]), float(p[1]), float(p[2]))


def _percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    idx = min(len(s) - 1, max(0, int(round((pct / 100.0) * (len(s) - 1)))))
    return s[idx]


def derive_heel(
    knee: Sequence[float],
    ankle: Sequence[float],
    toe: Sequence[float],
    y_up: bool = True,
) -> tuple[float, float, float]:
    """Estimate anatomical heel behind the ankle along the horizontal foot direction."""
    ax, ay, az = _vec(ankle)
    tx, ty, tz = _vec(toe)
    dx = tx - ax
    dz = tz - az
    horiz_len = math.hypot(dx, dz)
    if horiz_len > 1e-4:
        ux, uz = dx / horiz_len, dz / horiz_len
    else:
        kx, _, kz = _vec(knee)
        ux, uz = ax - kx, az - kz
        kl = math.hypot(ux, uz) or 1.0
        ux, uz = ux / kl, uz / kl

    heel_offset = 0.065 if horiz_len < 0.05 else min(0.085, max(0.045, horiz_len * 0.35))
    hx = ax - ux * heel_offset
    hz = az - uz * heel_offset
    hy = min(ay - 0.05, ty) if y_up else max(ay + 0.05, ty)
    return (hx, hy, hz)


def _to_gaitlab_vec(
    p: tuple[float, float, float],
    pelvis: tuple[float, float, float],
    y_up: bool,
) -> dict[str, float]:
    """Convert a world joint to pelvis-centered GaitLab coordinates (+X right, +Y down, +Z away).

    When y_up=True (right-handed SMPL/GVHMR Y-up world), apply a proper right-handed
    180-degree rotation around the X axis (Rx(180), det=+1): (dx, -dy, -dz) so chirality
    is preserved instead of mirroring the skeleton.
    """
    dx = p[0] - pelvis[0]
    dy = -(p[1] - pelvis[1]) if y_up else (p[1] - pelvis[1])
    dz = -(p[2] - pelvis[2]) if y_up else (p[2] - pelvis[2])
    return {"x": round(dx, 5), "y": round(dy, 5), "z": round(dz, 5), "visibility": 0.99}


def _project_pinhole(
    p: tuple[float, float, float],
    fx: float,
    fy: float,
    cx: float,
    cy: float,
    width: int,
    height: int,
    y_up: bool,
) -> dict[str, float]:
    x, y, z = p
    # Camera looks along +Z in camera space; flip Y if input is Y-up
    py_cam = -y if y_up else y
    pz = max(0.4, z)
    u = (fx * (x / pz) + cx) / max(1, width)
    v = (fy * (py_cam / pz) + cy) / max(1, height)
    # Clamp slightly outside frame for graceful edge tracking without NaN
    u = max(-0.25, min(1.25, u))
    v = max(-0.25, min(1.25, v))
    return {"x": round(u, 5), "y": round(v, 5), "visibility": 0.99}


def convert_smpl_joints_to_gaitlab(
    joints_global: Sequence[Sequence[Sequence[float]]],
    joints_incam: Sequence[Sequence[Sequence[float]]] | None = None,
    k_fullimg: Sequence[Sequence[float]] | None = None,
    verts_global: Sequence[Sequence[Sequence[float]]] | None = None,
    fps: float = 30.0,
    width: int = 640,
    height: int = 480,
    height_cm: float = 170.0,
    y_up: bool = True,
    incam_y_up: bool = False,
    device: str = "cuda",
) -> dict[str, Any]:
    """Convert (L, 24, 3) GVHMR gravity-aligned SMPL joints into GaitLab JSON payload."""
    num_frames = len(joints_global)
    if num_frames == 0:
        raise ValueError("joints_global contains zero frames")

    safe_fps = float(fps) if fps > 0 else 30.0
    height_m = max(0.9, float(height_cm) / 100.0)

    # Resolve camera intrinsics
    if k_fullimg is not None and len(k_fullimg) >= 3:
        fx = float(k_fullimg[0][0])
        fy = float(k_fullimg[1][1])
        cx = float(k_fullimg[0][2])
        cy = float(k_fullimg[1][2])
    else:
        fx = fy = float(max(width, height)) * 1.1
        cx = float(width) * 0.5
        cy = float(height) * 0.5

    # Extract per-frame world joints + heel positions
    heels_l: list[tuple[float, float, float]] = []
    heels_r: list[tuple[float, float, float]] = []
    foot_elev_samples: list[float] = []

    for i in range(num_frames):
        jg = joints_global[i]
        if verts_global is not None and i < len(verts_global) and len(verts_global[i]) > SMPL_HEEL_VERT_R:
            hl = _vec(verts_global[i][SMPL_HEEL_VERT_L])
            hr = _vec(verts_global[i][SMPL_HEEL_VERT_R])
        else:
            hl = derive_heel(jg[SMPL_IDX["leftKnee"]], jg[SMPL_IDX["leftAnkle"]], jg[SMPL_IDX["leftToe"]], y_up=y_up)
            hr = derive_heel(jg[SMPL_IDX["rightKnee"]], jg[SMPL_IDX["rightAnkle"]], jg[SMPL_IDX["rightToe"]], y_up=y_up)
        heels_l.append(hl)
        heels_r.append(hr)

        lt_y = float(jg[SMPL_IDX["leftToe"]][1])
        rt_y = float(jg[SMPL_IDX["rightToe"]][1])
        # Convert to gravity-up coordinate for consistent floor percentile
        for fy_raw in (lt_y, rt_y, hl[1], hr[1]):
            foot_elev_samples.append(fy_raw if y_up else -fy_raw)

    # Global floor plane (5th percentile of lowest foot point in gravity-up meters)
    floor_y_up = _percentile(foot_elev_samples, 5.0)
    ground_plane_y = floor_y_up if y_up else -floor_y_up

    # Accumulate horizontal pelvis progression along the gravity-perpendicular XZ ground plane
    cum_progress_m = 0.0
    prev_px: float | None = None
    prev_pz: float | None = None

    # Compute mean pelvis XYZ & depth span for camera-relative fallback projection
    mean_px = sum(float(joints_global[i][SMPL_IDX["pelvis"]][0]) for i in range(num_frames)) / num_frames
    mean_py = sum(float(joints_global[i][SMPL_IDX["pelvis"]][1]) for i in range(num_frames)) / num_frames
    pzs = [float(joints_global[i][SMPL_IDX["pelvis"]][2]) for i in range(num_frames)]
    mean_pz = sum(pzs) / num_frames
    fallback_z = max(6.0, (max(pzs) - min(pzs)) * 1.2 + 3.0)

    frames_out: list[dict[str, Any]] = []
    for i in range(num_frames):
        jg = joints_global[i]
        pelvis = _vec(jg[SMPL_IDX["pelvis"]])
        px, _, pz = pelvis

        if prev_px is not None and prev_pz is not None:
            step_xz = math.hypot(px - prev_px, pz - prev_pz)
            cum_progress_m += step_xz
        prev_px, prev_pz = px, pz

        hl_world = heels_l[i]
        hr_world = heels_r[i]

        # Build named 3D world joint map
        named_world: dict[str, tuple[float, float, float]] = {
            name: _vec(jg[idx]) for name, idx in SMPL_IDX.items() if name not in ("pelvis", "leftToe", "rightToe")
        }
        named_world["leftFootIndex"] = _vec(jg[SMPL_IDX["leftToe"]])
        named_world["rightFootIndex"] = _vec(jg[SMPL_IDX["rightToe"]])
        named_world["leftHeel"] = hl_world
        named_world["rightHeel"] = hr_world

        # Build 2D projection from joints_incam (OpenCV Y-down by default) or centered fallback
        if joints_incam is not None and i < len(joints_incam):
            ji = joints_incam[i]
            ji_hl = derive_heel(ji[SMPL_IDX["leftKnee"]], ji[SMPL_IDX["leftAnkle"]], ji[SMPL_IDX["leftToe"]], y_up=incam_y_up)
            ji_hr = derive_heel(ji[SMPL_IDX["rightKnee"]], ji[SMPL_IDX["rightAnkle"]], ji[SMPL_IDX["rightToe"]], y_up=incam_y_up)
            named_cam: dict[str, tuple[float, float, float]] = {
                name: _vec(ji[idx]) for name, idx in SMPL_IDX.items() if name not in ("pelvis", "leftToe", "rightToe")
            }
            named_cam["leftFootIndex"] = _vec(ji[SMPL_IDX["leftToe"]])
            named_cam["rightFootIndex"] = _vec(ji[SMPL_IDX["rightToe"]])
            named_cam["leftHeel"] = ji_hl
            named_cam["rightHeel"] = ji_hr
            use_cam_y_up = incam_y_up
        else:
            named_cam = {
                name: (
                    pt[0] - mean_px,
                    pt[1] - mean_py,
                    (-(pt[2] - mean_pz) if y_up else (pt[2] - mean_pz)) + fallback_z,
                )
                for name, pt in named_world.items()
            }
            use_cam_y_up = y_up

        keypoints_2d = {
            name: _project_pinhole(pt, fx, fy, cx, cy, width, height, use_cam_y_up)
            for name, pt in named_cam.items()
        }
        world_keypoints = {
            name: _to_gaitlab_vec(pt, pelvis, y_up)
            for name, pt in named_world.items()
        }

        def _clearance_pct_h(pt: tuple[float, float, float]) -> float:
            elev_m = (pt[1] - floor_y_up) if y_up else (-pt[1] - floor_y_up)
            return round(max(0.0, (elev_m / height_m) * 100.0), 4)

        left_toe_clr = _clearance_pct_h(named_world["leftFootIndex"])
        right_toe_clr = _clearance_pct_h(named_world["rightFootIndex"])
        left_heel_clr = _clearance_pct_h(hl_world)
        right_heel_clr = _clearance_pct_h(hr_world)
        left_ankle_clr = _clearance_pct_h(named_world["leftAnkle"])
        right_ankle_clr = _clearance_pct_h(named_world["rightAnkle"])
        pelvis_elev_m = (pelvis[1] - floor_y_up) if y_up else (-pelvis[1] - floor_y_up)

        frames_out.append(
            {
                "frameIndex": i,
                "timeSec": round(i / safe_fps, 5),
                "keypoints": keypoints_2d,
                "worldKeypoints": world_keypoints,
                "worldProgressPctH": round((cum_progress_m / height_m) * 100.0, 4),
                "worldElevationPctH": round((pelvis_elev_m / height_m) * 100.0, 4),
                "terrainClearancePctH": {
                    "leftToe": left_toe_clr,
                    "rightToe": right_toe_clr,
                    "leftHeel": left_heel_clr,
                    "rightHeel": right_heel_clr,
                    "leftAnkle": left_ankle_clr,
                    "rightAnkle": right_ankle_clr,
                },
                "worldFootElevPctH": {
                    "leftToe": left_toe_clr,
                    "rightToe": right_toe_clr,
                },
            }
        )

    return {
        "schema": "gvhmr-gaitlab-v1",
        "engine": "gvhmr",
        "device": device,
        "fps": safe_fps,
        "durationSec": round((num_frames - 1) / safe_fps, 4) if num_frames > 1 else 0.0,
        "width": int(width),
        "height": int(height),
        "gravityAxis": "y-up" if y_up else "y-down",
        "groundPlaneY": round(ground_plane_y, 5),
        "frames": frames_out,
    }


def _run_smpl_fk(smpl_params: dict[str, Any], smpl_model_dir: str | None) -> tuple[Any, Any]:
    """Compute (L, 24, 3) joints and (L, 6890, 3) vertices via smplx forward kinematics."""
    import torch  # type: ignore

    try:
        import smplx  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "smplx is required to run forward kinematics on raw smpl_params_global. "
            "Install it with: pip install smplx"
        ) from exc

    model_dir = smpl_model_dir or os.environ.get("SMPL_MODEL_DIR")
    if not model_dir or not Path(model_dir).exists():
        raise RuntimeError(
            "SMPL model files not found. Set SMPL_MODEL_DIR or pass --smpl-model-dir "
            "pointing to your licensed SMPL_NEUTRAL.pkl directory."
        )

    body_model = smplx.create(model_dir, model_type="smpl", gender="neutral")
    global_orient = smpl_params["global_orient"].float()
    body_pose = smpl_params["body_pose"].float()
    transl = smpl_params["transl"].float()
    betas = smpl_params["betas"].float()
    if betas.ndim == 1:
        betas = betas.unsqueeze(0).expand(body_pose.shape[0], -1)
    if betas.shape[-1] > 10:
        betas = betas[..., :10]

    with torch.no_grad():
        out = body_model(
            global_orient=global_orient,
            body_pose=body_pose,
            betas=betas,
            transl=transl,
        )
    return out.joints[:, :24, :].cpu().numpy(), out.vertices.cpu().numpy()


def convert_hmr4d_pt(
    pt_path: str | Path,
    fps: float = 30.0,
    width: int = 640,
    height: int = 480,
    height_cm: float = 170.0,
    smpl_model_dir: str | None = None,
    allow_unsafe_pickle: bool = True,
) -> dict[str, Any]:
    """Load a GVHMR hmr4d_results.pt checkpoint and convert it to gvhmr-gaitlab-v1 JSON."""
    try:
        import torch  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "PyTorch is required to load .pt files. Install requirements or export JSON on your GPU host."
        ) from exc

    try:
        data = torch.load(str(pt_path), map_location="cpu", weights_only=True)
    except Exception as load_exc:
        if not allow_unsafe_pickle:
            raise PermissionError(
                "Refusing unsafe pickle deserialization via HTTP. "
                "Pass --allow-unsafe-pt for trusted local files or use export_gvhmr_json.py CLI."
            ) from load_exc
        data = torch.load(str(pt_path), map_location="cpu", weights_only=False)
    device = "cuda" if torch.cuda.is_available() else "mps" if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available() else "cpu"

    joints_global = data.get("joints_global")
    verts_global = data.get("verts_global")
    joints_incam = data.get("joints_incam")
    k_fullimg = data.get("K_fullimg")

    if joints_global is None:
        if "smpl_params_global" not in data:
            raise ValueError("hmr4d_results.pt does not contain joints_global or smpl_params_global")
        joints_global, verts_global = _run_smpl_fk(data["smpl_params_global"], smpl_model_dir)
    else:
        joints_global = joints_global.cpu().numpy() if hasattr(joints_global, "cpu") else joints_global
        if verts_global is not None and hasattr(verts_global, "cpu"):
            verts_global = verts_global.cpu().numpy()

    if joints_incam is None and "smpl_params_incam" in data:
        try:
            joints_incam, _ = _run_smpl_fk(data["smpl_params_incam"], smpl_model_dir)
        except Exception:
            joints_incam = None
    elif joints_incam is not None and hasattr(joints_incam, "cpu"):
        joints_incam = joints_incam.cpu().numpy()

    k_mat = None
    if k_fullimg is not None:
        arr = k_fullimg.cpu().numpy() if hasattr(k_fullimg, "cpu") else k_fullimg
        k_mat = arr[0] if getattr(arr, "ndim", 0) == 3 else arr

    return convert_smpl_joints_to_gaitlab(
        joints_global=joints_global,
        joints_incam=joints_incam,
        k_fullimg=k_mat,
        verts_global=verts_global,
        fps=fps,
        width=width,
        height=height,
        height_cm=height_cm,
        y_up=True,
        device=device,
    )
