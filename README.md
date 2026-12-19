# KK Phone — Transparent Glass Concept Phone (Three.js)

[![Three.js](https://img.shields.io/badge/Three.js-0.175-000000?logo=three.js)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![License: Unlicense](https://img.shields.io/badge/license-Unlicense-blue.svg)](./LICENSE)

**English** | [简体中文](#简体中文)

An interactive **transparent crystal glass concept phone (KK Phone)** built with **Three.js, TypeScript, and Vite**, complete with an interactive 3D glass OS and a **2K 60fps** lossless offline video rendering pipeline.

- **Showcase Video**: [`KK_Phone_Showcase_2K_60fps.mp4`](./KK_Phone_Showcase_2K_60fps.mp4) (`2560×1440`, `60 fps`, `18s`, H.264 + AAC 48kHz)
- **Repository**: [github.com/halaziliuyidi/kk-phone-glass-3d](https://github.com/halaziliuyidi/kk-phone-glass-3d)

---

## Features

- **Physically-Based Crystal Glass Body**
  - `MeshPhysicalMaterial` with full transmission (`transmission: 1.0`, `ior: 1.52`) and native dispersion (`dispersion: 0.85`).
  - Subtle emerald edge absorption, dual CNC diamond-cut chamfers, sculpted side buttons, milled USB-C port, and symmetric acoustic micro-holes.
  - Dual sapphire front camera cutouts and `2048×2048` laser-etched **`KK`** marks on both faces.
  - Anti-reflective coating tuning (`clearcoat: 0.72`, `envMapIntensity: 1.05`, `toneMapped: true`) for smooth light sweeps with zero harsh glare.
- **Interactive 3D Transparent OS (`KK Glass OS`)**
  - `2×` supersampled canvas texture (`2160×4584`) with `16×` anisotropic filtering for razor-sharp text and icons at oblique angles.
  - Direct Raycast interaction on the 3D glass display: **Gallery** (24-tile real photography grid + full-resolution preview), **Messages** (iOS 18-style conversation list with unread badges), **Phone** (live incoming call banner from the status bar + active call screen with waveform animation), **Camera**, **Maps**, and **Apps** (10 fictional concept apps).
  - `THREE.FrontSide` rendering on the UI plane prevents mirrored bleed-through when viewing from the back.
- **3 Crisp 360° Real-World Backdrops & 5 Solid Art Studios**
  - Interactive mode ships with unblurred 360° panoramas (meadow, retail shop, city night) for realistic real-time refraction.
  - Promo film mode uses native `2560×1440` studio backdrops (`obsidian`, `cobalt`, `crimson`, `alabaster`, `emerald`) with sharp diagonal light blades as refraction anchors.
- **2K 60fps Offline Rendering Pipeline**
  - Headless Puppeteer frame-by-frame lossless PNG capture piped directly into FFmpeg `libx264` (`CRF 12`).
  - Built-in Web Audio API offline `48kHz` stereo soundtrack generator, or seamless external audio muxing.

---

## Project Structure

```text
.
├── KK_Phone_Showcase_2K_60fps.mp4   # Final 18s 2K 60fps showcase video
├── LICENSE                          # The Unlicense (Public Domain)
├── README.md
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   ├── backdrops/                   # 3 × 360° equirectangular real-world panoramas
│   └── gallery/                     # 10 × real photography images for the Gallery app
├── scripts/
│   ├── resolve-bins.mjs             # Cross-platform Chrome / FFmpeg path resolver
│   ├── render-reel.mjs              # 18s 2K 60fps two-act showcase renderer
│   └── render-video.mjs             # 27s 2K 30fps industrial design keynote renderer
└── src/
    ├── main.ts                      # App bootstrap & export hooks
    ├── style.css                    # Interactive HUD styles
    ├── types/
    │   └── config.ts                # Physical dimensions & config types
    ├── ui/
    │   └── controls.ts              # Frosted glass control panel & camera dock
    ├── scene/
    │   ├── geometryUtils.ts         # Squircle & centered beveled extrusion helpers
    │   ├── buildGlassPhone.ts       # Crystal glass slab, optics & material assembly
    │   ├── backdrop.ts              # 360° panorama loader & PMREM cache
    │   ├── phoneOSIcons.ts          # Desktop & fictional concept app icons
    │   ├── phoneOS.ts               # 2× supersampled OS UI, incoming banner & call screen
    │   └── createScene.ts           # Three.js scene, OrbitControls & director API
    └── promo/
        ├── artStudio.ts             # 5 × native 2K solid art studio environments
        ├── capyTimeline.ts          # 18s 140 BPM beat-synced timeline
        ├── capyDirector.ts          # 18s two-act choreography & direct app cuts
        ├── capyAudio.ts             # 18s offline Web Audio soundtrack engine
        ├── capyStyle.css            # Marquee & typography overlay styles
        ├── timeline.ts              # 27s keynote shot timeline (shared BEAT_SEC)
        ├── keynoteDirector.ts       # 27s keynote film director
        ├── audioEngine.ts           # 27s offline soundtrack engine
        ├── promoOverlay.ts          # 27s typography overlay
        └── promo.css                # 27s overlay styles
```

---

## Quick Start

### Prerequisites

- Node.js `>= 18`
- pnpm `>= 9`

### Install & Run

```bash
pnpm install
pnpm dev
```

Open `http://localhost:5173/`:
- Drag to orbit 360° and scroll to zoom for edge refraction details.
- Click icons directly on the 3D glass screen to launch Gallery, Messages, Phone, Camera, Maps, or Apps.
- Use the left panel to switch real-world backdrops, tune glass thickness / roughness / iridescence, or play either promo sequence:
  - `⚡ Showcase · Design & 3 Apps (18s)` — Industrial design act + direct cuts through Gallery, Messages, and live incoming call banner
  - `▶ Watch KK Phone Film (27s)` — Pure industrial design studio showcase

### Typecheck & Build

```bash
pnpm typecheck
pnpm build
pnpm preview
```

---

## Offline 2K Video Rendering

Rendering requires local **Chrome / Chromium** and **FFmpeg**. Keep `pnpm dev` running on `http://localhost:5173/`, then run:

```bash
# Render 18s 2K 60fps two-act showcase -> KK_Phone_Showcase_2K_60fps.mp4
pnpm render:showcase

# Render 27s 2K 30fps industrial design keynote -> KK_Phone_Keynote_2K_27s.mp4
pnpm render:keynote
```

If automatic detection cannot locate the binaries, pass them via environment variables:

```bash
# Windows (PowerShell)
$env:CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"
$env:FFMPEG_PATH="ffmpeg"
pnpm render:showcase

# macOS / Linux
CHROME_PATH="/usr/bin/google-chrome" FFMPEG_PATH="ffmpeg" pnpm render:showcase
```

---

## Credits & License

- Equirectangular real-world panoramas from [Poly Haven](https://polyhaven.com/) (CC0).
- If you plan to store additional high-resolution renders, consider using **Git LFS** or **GitHub Releases**.
- Licensed under [The Unlicense](./LICENSE) — dedicated to the public domain with no restrictions.

---

## 简体中文

[返回顶部 / Back to English](#kk-phone--transparent-glass-concept-phone-threejs)

一款基于 **Three.js + TypeScript + Vite** 构建的全透明水晶玻璃质感概念机（**KK Phone**）3D 交互展示与 **2K 60fps** 离线宣传片渲染项目。

- **成片预览**：[`KK_Phone_Showcase_2K_60fps.mp4`](./KK_Phone_Showcase_2K_60fps.mp4)（`2560×1440`、`60 fps`、`18s`、H.264 + AAC 48kHz）
- **仓库地址**：[github.com/halaziliuyidi/kk-phone-glass-3d](https://github.com/halaziliuyidi/kk-phone-glass-3d)

### 核心特性

- **物理级透明水晶玻璃机身**：`MeshPhysicalMaterial` 真实透射（`transmission: 1.0`、`ior: 1.52`）与原生色散（`dispersion: 0.85`），配合淡翡翠吸收切面、双层 CNC 钻石抛光棱边、侧边微棱按钮、底部 USB-C 与对称声学微孔、双面蓝宝石前摄以及 `2048×2048` 双面激光内雕 **`KK`** 徽标；抗反射镀膜调校杜绝刺眼炫光。
- **实时可交互 3D 透明系统（KK Glass OS）**：`2×` 物理超采样画布（`2160×4584`）+ `16×` 各向异性过滤，支持直接点击 3D 屏幕图标体验 **相册**（24 格照片墙 + 大图预览）、**短信**（iOS 18 质感会话列表与未读蓝点）、**通话**（状态栏顶部来电通知横幅 + 动态声波通话界面）、**相机**、**导航** 及 **10 款原创概念应用**；正面 UI 采用 `THREE.FrontSide`，翻转背面零镜像穿帮。
- **3 套无虚化 360° 实景背景 + 5 套纯色艺术光影影棚**：交互模式支持户外草地、室内店铺、城市夜景实时折射；宣传片模式使用原生 `2560×1440` 纯色影棚与锐利斜射光刃增强折射层次。
- **2K 60fps 离线渲染管线**：Puppeteer 逐帧输出无损 PNG 直通 FFmpeg `libx264`（`CRF 12`）封装，支持 Web Audio 离线合成 `48kHz` 立体声配乐。

### 快速启动

```bash
pnpm install
pnpm dev
```

访问 `http://localhost:5173/` 即可 360° 拖拽缩放、点击屏幕图标交互，或点击左侧面板预览两套宣传片：
- `⚡ Showcase · Design & 3 Apps (18s)`（两幕式：工业设计 → 直开相册 / 短信 / 顶部来电通知接听通话）
- `▶ Watch KK Phone Film (27s)`（纯净工业设计影棚大片）

### 构建与离线渲染

```bash
# 类型检查与生产构建
pnpm typecheck
pnpm build

# 保持 pnpm dev 运行后渲染 2K 成片（需本地安装 Chrome / Chromium 与 FFmpeg）
pnpm render:showcase   # 输出 18s 2K 60fps 成片
pnpm render:keynote    # 输出 27s 2K 30fps 成片
```

如需手动指定浏览器或 FFmpeg 路径，可设置 `CHROME_PATH` 与 `FFMPEG_PATH` 环境变量。

### 致谢与协议

- 实景全景贴图来源：[Poly Haven](https://polyhaven.com/)（CC0）。
- 开源协议：[The Unlicense](./LICENSE)（公有领域，无任何使用限制）。
