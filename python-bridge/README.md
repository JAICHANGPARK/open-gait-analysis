# GaitLab Phase 2: Local Python GVHMR 3D Bridge

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/JAICHANGPARK/open-gait-analysis/blob/main/python-bridge/GaitLab_GVHMR_Colab.ipynb)

Connect **GaitLab** to **GVHMR** (Gravity-View Human Motion Recovery, `zju3dv/GVHMR`) for world-grounded, gravity-aligned 3D gait reconstruction without monocular foot-sliding or rear/turn depth spikes.

## Architecture

- **`server.py`**: Zero-dependency local HTTP bridge (`http://127.0.0.1:8765`) with CORS enabled.
  - `GET /health`: Reports `device` (`cuda`/`mps`/`cpu`) and whether `GVHMR_REPO_DIR` is configured.
  - `POST /api/analyze`: Runs `tools/demo/demo.py` on an uploaded clip and returns `gvhmr-gaitlab-v1` JSON.
  - `POST /api/convert-pt`: Converts an uploaded `hmr4d_results.pt` directly to `gvhmr-gaitlab-v1` JSON.
- **`smpl_to_gaitlab.py`**: Maps SMPL 24-joint `(L, 24, 3)` gravity Y-up world coordinates to GaitLab's pelvis-centered 3D frame, global horizontal `worldProgressPctH`, and exact gravity-aligned floor clearance `terrainClearancePctH`.
- **`export_gvhmr_json.py`**: Offline CLI exporter for Google Colab T4 or remote GPU servers.
- **`GaitLab_GVHMR_Colab.ipynb`**: Ready-to-run Google Colab T4 GPU notebook with automated setup, checkpoint verification, `hmr4d_results.pt` conversion, and a zero-GPU smoke test.

## 1. Quick Start (Bridge Health & JSON Conversion)

```bash
python3 python-bridge/server.py --port 8765
```

Open GaitLab -> **Video Upload** -> select **GVHMR 3D** -> click **Check**.

## 2. Full Local GPU Setup (NVIDIA CUDA)

```bash
git clone https://github.com/zju3dv/GVHMR.git
pip install -r python-bridge/requirements.txt
export GVHMR_REPO_DIR=/path/to/GVHMR
export SMPL_MODEL_DIR=/path/to/smpl_models
python3 python-bridge/server.py --port 8765
```

> Note: SMPL body model weights require a free academic/research license from https://smpl.is.tue.mpg.de/.

## 3. Google Colab / Remote GPU Workflow (No Local GPU Needed)

Click the **Open In Colab** badge above (or open `python-bridge/GaitLab_GVHMR_Colab.ipynb`), run GVHMR on a free T4 GPU to generate `hmr4d_results.pt`, and download the converted `gvhmr-gaitlab-v1` JSON.

For manual CLI conversion on any remote GPU host:

```bash
python3 python-bridge/export_gvhmr_json.py \
  --input outputs/demo/my_walk/hmr4d_results.pt \
  --output my_walk_gvhmr.json \
  --fps 30 --width 720 --height 404 --height-cm 170
```

Then in GaitLab -> **Video Upload** -> **GVHMR 3D** -> **Import GVHMR JSON**.

## Tests

```bash
python3 -m unittest python-bridge/test_bridge.py
```
