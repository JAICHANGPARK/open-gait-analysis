<div align="center">

# GaitLab

**臨床・生体力学文献に基づく歩行障害軌跡解析 & リアルタイム動画追跡シミュレーター**

[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev/)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-3-FF3E00?logo=svelte&logoColor=white)](https://kit.svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Bun](https://img.shields.io/badge/Bun-1.5-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Pose_WASM-0097A7?logo=google&logoColor=white)](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)
[![ONNX Runtime Web](https://img.shields.io/badge/ONNX_Runtime_Web-RTMW3D--L_WebGPU-005CED?logo=onnx&logoColor=white)](https://onnxruntime.ai/)
[![GVHMR 3D](https://img.shields.io/badge/GVHMR-World_3D_Bridge-1E293B)](./python-bridge/README.md)
[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/JAICHANGPARK/open-gait-analysis/blob/main/python-bridge/GaitLab_GVHMR_Colab.ipynb)
[![License: MIT](https://img.shields.io/badge/License-MIT-0F766E.svg)](./LICENSE)

<p>
  <a href="./README.md">English</a> · <a href="./README.ko.md">한국어</a> · <strong>日本語</strong> · <a href="./README.zh.md">简体中文</a>
</p>

<p>
  <strong>平地・坂道昇り・階段昇り</strong>の順運動学シミュレーションと、<br/>
  <strong>5エンジン対応 2D/3D 歩行動画解析</strong>（MediaPipe Lite/Full/Heavy・RTMW3D-L 133点 WebGPU/WASM・GVHMR World-Grounded 3D）、<br/>
  <strong>インタラクティブ 3D モーションステージ</strong>、<strong>臨床パイロット校正・レポートスイート</strong>を単一ワークベンチで提供します。
</p>

</div>

---

## Live Demo

### プロモーション動画（1080p・37秒）
> パラメトリックシミュレーター、インタラクティブ 3D 階段ステージ、ゼロアップロード実臨床動画の左右分割ビュー（`動画 | 3D ステージ`）、リアルタイム軌跡ループ・Rancho 3関節運動学、ブラインド8パターン鑑別スクリーニング、病院パイロット臨床スイート全体を紹介します。

**[プロモーション動画を視聴 / ダウンロード — `promo-gaitlab.mp4` (1920×1080・30 fps・3.9 MB)](./docs/assets/promo-gaitlab.mp4)**

### 1. リアルタイム解剖学シミュレーター（平地・坂道昇り・階段昇り）
> Winter (2009)・Perry & Burnfield (2010)・Lay (2006)・McIntosh (2006)・McFadyen & Winter (1988)・Riener (2002) に基づく順運動学モデル。**骨盤・腰部・大腿・股関節・膝・足関節**のリアルタイム角度、床反力（GRF）ベクトル、軌跡残像、Rancho 8相／McFadyen & Winter 5相を可視化します。

![GaitLab シミュレーターデモ — 平地・坂道・階段](./docs/assets/ja/demo-simulator.gif)

### 2. 実臨床動画 2D/3D 関節・軌跡リアルタイム追跡（Zero-Upload）
> すべての動画解析はブラウザ内 **MediaPipe Pose WASM** でローカル実行され、外部サーバーへ送信されません。下図は **NIH Clinical Center (FAB Lab)** パブリックドメインのクラウチ歩行（Crouch Gait）実動画の追跡結果です。

![GaitLab 実臨床動画トラッキングデモ](./docs/assets/ja/demo-video-tracking.gif)

### 3. リアルタイム歩行軌跡ループ・時系列波形（`cm` / `°`）
> 骨盤基準の **つま先／足首 2D 軌跡ループ**上に **緑点線の正常目標軌跡と矯正ベクトル（`+cm`, `▲+cm`）**、階段昇りの **ワールド空間高度プロファイル**、**MTC 正常帯（`1.2–2.0 cm`）付き時系列波形**をフレーム同期で描画します。

![GaitLab リアルタイム軌跡ループ・波形デモ](./docs/assets/ja/demo-charts-live.gif)

### 4. 臨床 3関節運動学・つま先クリアランス (MTC)・サイクログラム（`0–100% GC`）
> **Rancho Los Amigos 8相**に同期した **股関節・膝・足関節曲線**、`±1SD` 逸脱シェーディングとピーク矯正矢印（`▲+°` / `▼−°`）、**実測 L/R-TO 縦線**、**遊脚中期 MTC 周期**、**Hip–Knee 協調ループ（Cyclogram）**で歩行パターンを比較できます。

![GaitLab 3関節運動学・MTC・サイクログラムデモ](./docs/assets/ja/demo-kinematics-stack.gif)

### 5. ブラインド逆推論鑑別スクリーニング・正常目標矯正ガイド
> `presetId` を参照せず実測時空間・運動学指標のみから **8パターン**（正常・パーキンソン・片麻痺・クラウチ・鶏歩・疼痛性・失調性・サルコペニア性徐行）を逆推論し、**Baker (2009) GPS**、**根拠チェックリスト**、**定量的変化量（Δ）矯正表・リハビリ指針**を提示します。

![GaitLab 逆推論鑑別・矯正ガイドデモ](./docs/assets/ja/demo-inference-guide.gif)

### 6. インタラクティブ 3D モーションステージ（`2D ↔ 3D`・5種カメラプリセット・階段地形）
> 依存ゼロの Canvas 3D レンダラー（`stage3d.ts`）で 360° ドラッグ回転・ホイールズーム・5種プリセット（**`3/4`, `Side 90°`, `Front`, `Rear`, `Top`**）に対応。移動型 3D 床面／階段グリッド、接地影、垂直 MTC ドロップ線、3D 緑点線正常目標ループを描画します。

![GaitLab インタラクティブ 3D モーションステージデモ](./docs/assets/ja/demo-3d-stage.gif)

### 7. 左右分割ビュー（`動画解析 | 3D モーションステージ`）・RTMW3D-L & 床面校正
> **左ペイン（動画解析）** に `parkinson-outdoor-rear.mp4`（**RTMW3D-L・WebGPU/WASM**）追跡と **2点床面実寸法校正・水平補正**（`3.00 m · -1.7°`）、**右ペイン（3D モーションステージ）** に同期した **`3/4`, `Side 90°`, `Rear`** 3D ワールド姿勢回転を並列表示して直感的に比較できます。

![GaitLab 左右分割ビュー RTMW3D-L 床面校正・3D 回転デモ](./docs/assets/ja/demo-rtmw3d-calibration.gif)

### 8. 病院パイロット臨床スイート（Perry・Baker MAP・MCID・スパークライン・A4 PDF）
> **Perry (1995) 機能的歩行レベル**、**Baker (2009) 6関節 MAP（GVS）**、**6行 PT 歩行相別関節マイルストーン**と **前後 MCID 比較**、**匿名ローカル縦断 SVG トレンドスパークライン**、**オフライン 1ページ A4 印刷用臨床 PDF レポート**までの一連のワークフローです。

![GaitLab 病院パイロット臨床スイートデモ](./docs/assets/ja/demo-clinical-suite.gif)

---

## 主な機能

- **6種の歩行障害パターン + 重症度調整（`25%–100%`）**
  - 正常 (`normal`)・パーキンソン (`parkinson`)・片麻痺 (`hemiplegic`)・鶏歩 (`steppage`)・疼痛性 (`antalgic`)・失調性 (`ataxic`)
- **3種の地形環境シミュレーション**
  - **平地 (`level`)**: Rancho Los Amigos 8相、Winter 正常 `±1SD` 帯、MTC `1.2–2.0 cm` 基準帯
  - **坂道 (`incline`)**: `2°–20°`（`% grade`）リアルタイム調整、傾斜整合接地・垂直上昇速度
  - **階段 (`stairs`)**: `蹴上げ 14–22 cm`・`踏面 25–34 cm` 調整、踏面アンカリング、ノージング強調、McFadyen & Winter 5相（`WA/PU/FCn/FCl/FP`）
- **リアルタイム 5関節角度・身体セグメント長カスタム**
  - `身長 (cm)`・`大腿 (cm)`・`下腿 (cm)`・`足長 (mm)` の調整で倒立振子スケーリングが歩幅・ケイデンス・軌跡に物理連動
  - 干渉回避アルゴリズム付き **骨盤傾斜・腰部／体幹・大腿・股・膝・足関節** 角度アーク＆テレメトリ HUD
- **5エンジン多角度実動画姿勢パイプライン（Zero-Upload + 任意 GVHMR 3D）**
  - ブラウザローカルエンジン（サーバー送信なし、Cache API 永続キャッシュ・ストリーミング進捗対応）: **MediaPipe Pose**（`Lite` / `Full` / `Heavy`、33点、全フレーム `IMAGE` モード + `numPoses: 3` 追跡）および **RTMW3D-L**（133点 WholeBody 3D・足部 6 ランドマーク、ONNX Runtime Web WebGPU/WASM、WebGPU セーフクロップ、階層的解剖学 Z 深度制約）
  - 任意の **GVHMR 3D** ワールド基準 SMPL（24関節、右手系 `Rx(180°)` 変換）: ローカル FastAPI ブリッジ（`python-bridge/server.py`）、無料 **Google Colab T4 GPU ノートブック**（`python-bridge/GaitLab_GVHMR_Colab.ipynb`）、またはオフライン `gvhmr-gaitlab-v1` JSON 読込
  - `自動` / `側面` / `正面` / `後面` / `斜め` 視点判定、3D 解剖学的座標回転、フレーム別ローカル接地・スケール補正、2次ゼロ位相 Butterworth ローパスフィルタ（`filtfilt`）
- **インタラクティブ 2D / 3D モーションステージ**
  - `2D` と `3D` を即座に切替（`stage3d.ts` 依存ゼロの Canvas 3D レンダラー）。360° ドラッグ回転・ホイールズーム・ダブルクリック初期化・5種カメラプリセット（`3/4`, `Side 90°`, `Front`, `Rear`, `Top`）
  - 深度ソート済み 3D 骨格、移動型 3D 平地／坂道／階段グリッド、接地影・垂直 MTC ドロップ線、3D 軌跡残像、3D 緑点線正常目標ループを描画
- **2点床面実寸法キャリブレーション & 水平傾き補正**
  - 動画フレーム上の既知距離の床マーカー 2点（A/B）をクリックし（`calibration.ts`）、16:9 ピクセルアスペクト補正込みの `meters/px` スケールと手持ち撮影ロール角の水平補正を実行。1行の臨床撮影ガイドバーを併設
- **病院パイロット MD / PT 臨床スイート & 安定化チャート**
  - **Perry (1995) 機能的歩行レベル**（`Household` / `Limited Community` / `Community` / `Full Community`）および全体 GPS と並列の **Baker (2009) 6関節 MAP（GVS）** バー表示
  - **6行 PT 歩行相別関節マイルストーン表**（IC 膝、立脚最小膝、遊脚最大膝、TSt 股伸展、遊脚足背屈、PSw 蹴り出し）と正常範囲
  - **非矢状面信頼度ガード & 安全マスキング**（`evaluateMetricReliability`）: 正面・後面・斜め動画での警告表示と低信頼矢状面指標の初期マスク（研究者用解除トグル付き）
  - **1クリック EMR / SOAP コピー** + **オフライン 1ページ A4 印刷用臨床 PDF レポート**（`printReport.ts`、3関節曲線・Hip–Knee サイクログラム・Baker MAP インラインベクター SVG、CDN 不使用、署名欄）+ **CSV 出力**
  - **匿名ローカル縦断セッション履歴**（`localStorage`、速度・GPS の SVG スパークライン、前後 **MCID** 差分比較、`gaitlab-research-sessions-v1` 研究用 JSON 出力）
  - **安定化臨床チャート**（`chartBounds.ts`）: 平均ループ基準のライブ位相マーカーと分位境界動的軸でサイクログラム・ループ／ワールド／CoM・3関節スタック・MTC・時系列波形の範囲外ジッタを解消
- **ブラインド逆推論鑑別・Baker (2009) `sGPS (6-GVS)`・年齢×性別×BMI 正規化**
  - **Winter (2009) Table 4.1 14分節全身 CoM** と **ニュートン第2法則 GRF 推定ベクトル（`com_newton_proxy`、フォースプレート非計測の推定値）** を描画し、`sGPS (6-GVS)` と股関節基準軸の出典を明示（`kinetics.ts`）
  - **Bohannon (2011)** 年代×性別速度基準、**Hof (1996)** 無次元正規化（$Fr, \hat{v}, \hat{s}, \hat{f}$）、**DeVita (2000)** 加齢による推進力低下、**Öberg/Cho/Kerrigan** 性差、**Browning/Messier** 高 BMI 歩隔・推定膝関節負荷係数
  - **50歳以上の AWGS 2019 (`< 1.0 m/s`) / EWGSOP2 (`≤ 0.8 m/s`)** 速度アラートと転倒リスク階層化
- **正常目標軌跡オーバーレイ・定量的矯正ガイド**
  - モーションステージ（シミュレーション・実動画双方対応）上の **緑点線正常目標ループ** と理想位置ガイド
  - 軌跡ループ上の到達・挙上矯正矢印（`+cm`, `▲/▼ cm`）および 3関節グラフの `±1SD` 逸脱シェーディング
- **30言語遅延ロード UI & RTL 対応**
  - `ko · en · ja · zh · zh-TW · es · fr · de · it · pt · ru · ar(RTL) · hi · id · vi · th · tr · pl · nl · sv · uk · cs · ro · hu · el · he(RTL) · da · fi · no · ms`
  - ヘッダーの言語切替で UI・キャンバス軸・関節ラベル・逆推論レポート・矯正ガイドを即時切替（`localStorage`・`?lang=` 対応）
- **アダプティブ／レスポンシブ UI & WCAG 2.1 AA アクセシビリティ**
  - `viewport-fit=cover`、セーフエリア対応、`100dvh`、タッチ端末 `44px` タップターゲット、`prefers-contrast: more` / `forced-colors: active` / `prefers-reduced-motion` 対応
  - `h1 → h2 → h3` 見出し階層、スキップリンク、`:focus-visible` フォーカスリング、モーダルフォーカストラップと `Escape` 復帰、LTR/RTL ロービング tabindex キーボード操作、`aria-live` 通知

---

## 臨床・生体力学文献根拠

すべての基準値・歩行相・参照曲線は査読付き論文および標準臨床教科書に基づいています。詳細は [`docs/README.md`](./docs/README.md) をご参照ください。

| ドキュメント | 内容 | 主な文献 |
| :--- | :--- | :--- |
| [01. 正常歩行生体力学](./docs/01-normal-gait-biomechanics.md) | Rancho 8相、Winter 基準角度、MTC、Robinson SI、Zeni HS/TO | Perry & Burnfield (2010), Winter (2009), Zeni (2008), Begg (2007) |
| [02. 歩行障害病態生理](./docs/02-pathological-gait-disorders.md) | 6種の病的歩行定量指標・鑑別マトリクス | Pirker (2017), Mirelman (2019), Balaban (2014), Ilg (2020, 2024) |
| [03. 動画姿勢検証・データセット](./docs/03-video-pose-validation-and-datasets.md) | 2D/3D マーカーレス誤差基準・公開データセット（GAVD, GAIT-IT） | Kidziński (2020), Stenum (2021), Washabaugh (2022), Uhlrich (2023) |
| [04. 参考文献・v2 ロードマップ](./docs/04-references-and-clinical-roadmap.md) | 検証済み 27 編書誌一覧・ロードマップ | 統合 |
| [05. 坂道・階段昇り生体力学](./docs/05-incline-and-stair-biomechanics.md) | 上り傾斜適応、階段 5相（`WA/PU/FCn/FCl/FP`）、ノージング通過 | Lay (2006), McIntosh (2006), McFadyen & Winter (1988), Riener (2002) |
| [06. 年齢・性別・体格・逆推論モデル](./docs/06-age-sex-body-gait-variations.md) | 年代×性別速度、BMI・Hof 無次元正規化、8パターン逆推論・GPS | Bohannon (2011), DeVita (2000), Cho (2004), Hof (1996), Browning (2007), Baker (2009) |

---

## クイックスタート

[Bun](https://bun.sh/) 1.2 以上が必要です。`bun install` 実行時に `postinstall` が MediaPipe WASM（`static/wasm/`）および ONNX Runtime Web WASM/WebGPU（`static/ort/`）を自動コピーします。

```bash
git clone https://github.com/JAICHANGPARK/open-gait-analysis.git
cd open-gait-analysis

bun install          # 依存インストール + MediaPipe & ONNX Runtime Web 自動コピー
bun run dev          # 開発サーバー起動 (http://localhost:5173)
```

### Docker クイックスタート

```bash
docker compose up --build                    # GaitLab 本番コンテナ起動 (http://localhost:3000)
docker compose --profile gvhmr up --build    # 任意のローカル GVHMR 3D ブリッジ付き (127.0.0.1:8765)
```

> `GAITLAB_PORT` / `GVHMR_PORT` でポートを変更でき、`INSTALL_TORCH=true` で GVHMR ブリッジイメージへ任意の PyTorch 依存関係を導入できます。

### テスト・静的解析・ビルド

```bash
bun test             # 76件単体テスト（生体力学・動力学推定・3D多視点・RTMW3D-L・校正・臨床スイート・チャート・30言語・a11y）
bun run check        # svelte-kit sync && svelte-check (0 errors, 0 warnings)
bun run build        # 本番ビルド（@sveltejs/adapter-node、言語別チャンク分割）
bun run preview      # ビルド結果のローカル確認
```

### オプション: GVHMR 3D（Colab T4 GPU / ローカルブリッジ）

- **GPU 不要（推奨）:** Google Colab（T4 GPU）で [`python-bridge/GaitLab_GVHMR_Colab.ipynb`](./python-bridge/GaitLab_GVHMR_Colab.ipynb) を開き、`gvhmr-gaitlab-v1` JSON を出力して GaitLab の `GVHMR 3D` タブへ読み込みます。
- **ローカル FastAPI ブリッジ:** セットアップは [`python-bridge/README.md`](./python-bridge/README.md) を参照してください。

```bash
python3 -m unittest python-bridge/test_bridge.py   # Python SMPL ブリッジ単体テスト（3件）
python3 python-bridge/server.py                    # ローカル GVHMR 3D ブリッジ起動
```

### GAVD 公開データセット検索 CLI

```bash
bun run scripts/fetch_gavd_index.ts --pattern parkinsons --limit 10
```

---

## プロジェクト構成

```text
open-gait-analysis/
├── Dockerfile                     # マルチステージ Bun + adapter-node 本番イメージ
├── docker-compose.yml             # ワンコマンド GaitLab + 任意 GVHMR ブリッジ構成
├── .dockerignore
├── README.md                      # English (デフォルト)
├── README.ko.md                   # 한국어
├── README.ja.md                   # 日本語
├── README.zh.md                   # 简体中文
├── docs/                          # 臨床・生体力学文献ベース & 言語別デモ GIF
│   ├── assets/
│   │   ├── promo-gaitlab.mp4      # 1080p プロモーション動画（37秒・3.9 MB）
│   │   ├── en/                    # 英語デモ GIF（8本）
│   │   ├── ko/                    # 韓国語デモ GIF（8本）
│   │   ├── ja/                    # 日本語デモ GIF（8本）
│   │   └── zh/                    # 中国語デモ GIF（8本）
│   └── 01..06-*.md                # 査読付き文献ドキュメント
├── python-bridge/                 # 任意 GVHMR 3D ブリッジ & Colab T4 GPU パイプライン
│   ├── Dockerfile                 # 任意 GVHMR ブリッジコンテナ（既定 INSTALL_TORCH=false）
│   ├── GaitLab_GVHMR_Colab.ipynb  # Google Colab T4 GPU 出力ノートブック (gvhmr-gaitlab-v1)
│   ├── server.py                  # ローカル FastAPI GVHMR ブリッジサーバー
│   ├── smpl_to_gaitlab.py         # 右手系 Rx(180°) SMPL → GaitLab 変換器
│   ├── export_gvhmr_json.py       # オフライン CLI JSON エクスポーター
│   ├── test_bridge.py             # Python ブリッジ単体テスト（3件）
│   └── README.md                  # ブリッジ・Colab セットアップガイド
├── scripts/
│   └── fetch_gavd_index.ts        # GAVD URL フィルタ CLI
├── src/
│   ├── lib/
│   │   ├── components/            # ステージ、逆推論パネル、矯正ガイド、指標表、履歴 & チャート
│   │   │   └── ClinicalSessionHistory.svelte # 縦断履歴・スパークライン・MCID・JSON 出力
│   │   ├── gait/                  # 純粋 TS 生体力学エンジン（calibration / chartBounds / clinicalReport / kinetics / rtmw3d / stage3d / printReport / sessionStore / gvhmrBridge 等）+ 76件テスト
│   │   ├── i18n/                  # 30言語遅延ロード JSON パック & RTL 対応
│   │   └── ui/a11y.ts             # フォーカストラップ & LTR/RTL ロービング tabindex
│   └── routes/                    # +page.svelte / layout.css
└── static/samples/                # オープンライセンス実歩行サンプル動画 7種（SAR 1:1）
```

---

## 同梱サンプル動画ライセンス

`static/samples/` の実動画はオープンアクセス／パブリックドメイン素材を正方形ピクセル（`SAR 1:1`）H.264 MP4 へ変換したものです。詳細は [`static/samples/ATTRIBUTION.md`](./static/samples/ATTRIBUTION.md) をご覧ください。

- **`outdoor-multiangle.mp4`** — Wikimedia Commons (*Walking in the sands*, **CC BY 3.0**)
- **`nih-crouch-gait-lr.mp4`**, **`nih-crouch-gait-rl.mp4`** — NIH Clinical Center, Functional & Applied Biomechanics Section (**Public Domain**)
- **`parkinson-outdoor-rear.mp4`**, **`parkinson-acoustic-cue.mp4`** — Wikimedia Commons (*Cueing for Levodopa-Induced Dyskinesias in Parkinson's Disease*, **CC BY 4.0**)
- **`parkinsonism-walker-hallway.mp4`** — *BMC Neurology* (2013, POLG1 パーキンソニズム歩行器歩行, **CC BY 2.0**)
- **`exoskeleton-rehab-gait.mp4`** — Wikimedia Commons (*Exoskeleton testing*, **CC BY 2.0**)

---

## 医療・規制上の注意

> **注意**: 本ソフトウェアおよび解析結果は **教育・研究・臨床補助参考用シミュレーター** であり、PMDA / MFDS / FDA 承認医療機器や確定的な医学診断を代替するものではありません。単眼カメラ動画からの姿勢推定には遠近誤差・遮蔽・回旋推定の限界があるため、実際の診断・治療判断の前にマーカー式 3D 光学モーションキャプチャおよび床反力計データとの交差検証を行ってください。

## License

本ソフトウェアは [MIT License](./LICENSE) の下で公開されています。
