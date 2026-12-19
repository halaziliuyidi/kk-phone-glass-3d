# KK Phone — Transparent Glass Concept Phone (Three.js)

[![Three.js](https://img.shields.io/badge/Three.js-0.175-000000?logo=three.js)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)

一款基于 **Three.js + TypeScript + Vite** 构建的全透明水晶玻璃质感概念机（**KK Phone**）3D 交互展示与 **2K 60fps** 离线宣传片渲染项目。

- **成片预览**：[`KK_Phone_Showcase_2K_60fps.mp4`](./KK_Phone_Showcase_2K_60fps.mp4)（`2560×1440`、`60 fps`、`18s`、H.264 + AAC 48kHz）

---

## 核心特性

- **物理级透明水晶玻璃机身**
  - `MeshPhysicalMaterial` 真实透射（`transmission: 1.0`、`ior: 1.52`）与原生色散（`dispersion: 0.85`）。
  - 淡翡翠光学吸收切面、双层 CNC 钻石抛光棱边、一体化侧边微棱按钮、底部 USB-C 与对称声学微孔。
  - 双面蓝宝石微孔前置镜头与 `2048×2048` 双面激光内雕 **`KK`** 徽标。
  - 抗反射镀膜调校（`clearcoat: 0.72` / `envMapIntensity: 1.05` / `toneMapped: true`），保留丝滑扫光并杜绝刺眼炫光。
- **实时可交互 3D 透明系统（KK Glass OS）**
  - `2×` 物理超采样画布（`2160×4584`）+ `16×` 各向异性过滤，斜视透视下文字与图标依旧清晰锐利。
  - 支持直接通过 Raycast 点击 3D 屏幕图标体验：**Gallery**（24 格真实照片墙 + 大图预览）、**Messages**（iOS 18 质感会话列表与未读蓝点）、**Phone**（顶部来电通知横幅 + 动态通话中声波界面）、**Camera**、**Maps**、**Apps**（10 款原创概念应用）等。
  - 正面 UI 使用 `THREE.FrontSide`，翻转背面时零镜像穿帮。
- **3 套 360° 清晰实景背景 + 5 套纯色艺术光影影棚**
  - 交互模式内置无虚化实景全景（户外草地 / 室内店铺 / 城市夜景），实时折射与环境反射随视角自然变化。
  - 宣传片模式内置原生 `2560×1440` 纯色艺术光影影棚（`obsidian` / `cobalt` / `crimson` / `alabaster` / `emerald`），配备锐利斜射光刃与光学标尺锚点。
- **2K 60fps 离线渲染管线**
  - 基于 Puppeteer 无头浏览器逐帧导出无损 PNG，直通 FFmpeg `libx264`（`CRF 12`）实时封装高码率 MP4。
  - 支持 Web Audio API 离线合成 `48kHz` 立体声配乐，或使用外部音轨无缝混流。

---

## 目录结构

```text
.
├── KK_Phone_Showcase_2K_60fps.mp4   # 最终版 18s 2K 60fps 宣传成片
├── index.html                       # 应用入口
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   ├── backdrops/                   # 3 套 360° 实景全景图
│   └── gallery/                     # 相册内置 10 张真实摄影图
├── scripts/
│   ├── resolve-bins.mjs             # 跨平台 Chrome / FFmpeg 路径解析
│   ├── render-reel.mjs              # 18s 2K 60fps 两幕式旗舰宣传片渲染脚本
│   └── render-video.mjs             # 27s 2K 30fps 工业设计主宣传片渲染脚本
└── src/
    ├── main.ts                      # 应用启动与导出钩子挂载
    ├── style.css                    # 交互界面样式
    ├── types/
    │   └── config.ts                # 机型尺寸与配置类型定义
    ├── ui/
    │   └── controls.ts              # 极简毛玻璃控制面板与快捷视角栏
    ├── scene/
    │   ├── geometryUtils.ts         # 超椭圆 Squircle 与居中倒角拉伸工具
    │   ├── buildGlassPhone.ts       # 透明水晶玻璃机身与材质装配
    │   ├── backdrop.ts              # 360° 全景环境加载与缓存
    │   ├── phoneOSIcons.ts          # 桌面图标与原创虚构应用图标绘制
    │   ├── phoneOS.ts               # 2× 超采样 OS UI、来电横幅与通话状态引擎
    │   └── createScene.ts           # Three.js 场景、灯光、OrbitControls 与导演接口
    └── promo/
        ├── artStudio.ts             # 5 套原生 2K 纯色艺术光影影棚与 PMREM 灯光
        ├── capyTimeline.ts          # 18s 宣传片 140 BPM 拍点时间轴
        ├── capyDirector.ts          # 18s 两幕式运镜、直切 App 与来电横幅导演
        ├── capyAudio.ts             # 18s 离线 Web Audio 配乐引擎
        ├── capyStyle.css            # 纯白滚屏跑马灯与排版覆盖层样式
        ├── timeline.ts              # 27s 主宣传片分镜时间轴（共享 BEAT_SEC）
        ├── keynoteDirector.ts       # 27s 主宣传片导演
        ├── audioEngine.ts           # 27s 离线配乐引擎
        ├── promoOverlay.ts          # 27s 排版叠加层
        └── promo.css                # 27s 覆盖层样式
```

---

## 快速开始

### 环境要求

- Node.js `>= 18`
- pnpm `>= 9`

### 安装与本地运行

```bash
pnpm install
pnpm dev
```

启动后访问 `http://localhost:5173/`：
- 拖拽 360° 自由旋转、滚轮缩放查看光学折射与边角细节。
- 直接点击 3D 屏幕上的图标打开相册、短信、通话、相机、导航等应用。
- 点击左侧面板按钮可切换实景背景、调节玻璃厚度/雾感/虹彩光泽，或一键预览两套宣传片：
  - `⚡ Showcase · Design & 3 Apps (18s)`（两幕式：工业设计 → 直开相册/短信/顶部来电通知接听通话）
  - `▶ Watch KK Phone Film (27s)`（纯净工业设计影棚大片）

### 构建与类型检查

```bash
pnpm typecheck
pnpm build
pnpm preview
```

---

## 离线渲染 2K 宣传片

渲染脚本依赖本地安装的 **Chrome / Chromium** 与 **FFmpeg**。请先保持 `pnpm dev` 运行在 `http://localhost:5173/`，然后执行：

```bash
# 渲染 18s 2K 60fps 两幕式旗舰短片 -> KK_Phone_Showcase_2K_60fps.mp4
pnpm render:showcase

# 渲染 27s 2K 30fps 工业设计大片 -> KK_Phone_Keynote_2K_27s.mp4
pnpm render:keynote
```

如自动探测未找到浏览器或 FFmpeg，可通过环境变量显式指定：

```bash
# Windows (PowerShell)
$env:CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"
$env:FFMPEG_PATH="ffmpeg"
pnpm render:showcase

# macOS / Linux
CHROME_PATH="/usr/bin/google-chrome" FFMPEG_PATH="ffmpeg" pnpm render:showcase
```

---

## 注意事项与致谢

- 实景全景贴图来自 [Poly Haven](https://polyhaven.com/)（CC0）。
- 若将仓库推送至 GitHub 且后续计划存放更多高清视频，建议通过 **Git LFS** 或 **GitHub Releases** 管理大体积 MP4 文件。
- 开源协议：本项目采用 [The Unlicense](./LICENSE)（公有领域，无任何使用限制）。
