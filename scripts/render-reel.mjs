import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { resolveChromePath, resolveFfmpegPath } from './resolve-bins.mjs';

const URL = process.env.PROMO_URL || 'http://localhost:5173/';
// 真 2K QHD @ 60fps 极度丝滑快闪 + 无损 PNG 管道 + CRF 12
const WIDTH = 2560;
const HEIGHT = 1440;
const FPS = 60;
const CHROME_PATH = resolveChromePath();
const FFMPEG_PATH = resolveFfmpegPath();
const OUT_DIR = path.resolve('output_reel');
const RAW_VIDEO = path.join(OUT_DIR, 'reel_raw.mp4');
const AUDIO_WAV = path.join(OUT_DIR, 'reel_audio.wav');
const FINAL_MP4 = path.resolve('KK_Phone_Showcase_2K_60fps.mp4');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log(`[1/4] 启动 Chrome (${WIDTH}x${HEIGHT} @ ${FPS}fps)...`);
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: [
      `--window-size=${WIDTH},${HEIGHT}`,
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
    await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 });

    const durationSec = await page.evaluate(async () => {
      await window.__REEL_EXPORT__.prepare();
      window.__REEL_EXPORT__.seek(0);
      return window.__REEL_EXPORT__.duration;
    });
    const TOTAL_FRAMES = Math.round(durationSec * FPS);

    console.log(`[2/4] 离线合成 ${durationSec.toFixed(2)}s 48kHz 立体声快闪音轨...`);
    const wavBase64 = await page.evaluate(async () => window.__REEL_EXPORT__.renderAudioWavBase64());
    fs.writeFileSync(AUDIO_WAV, Buffer.from(wavBase64, 'base64'));

    console.log(`[3/4] 逐帧无损 PNG 渲染 ${TOTAL_FRAMES} 帧 (${FPS}fps) 并实时编码 H.264...`);
    const ff = spawn(
      FFMPEG_PATH,
      [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-framerate', String(FPS),
        '-i', 'pipe:0',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '12',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        RAW_VIDEO,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] },
    );

    let ffErr = '';
    ff.stderr.on('data', (c) => { ffErr += c.toString(); });

    const t0 = Date.now();
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      await page.evaluate((sec) => window.__REEL_EXPORT__.seek(sec), i / FPS);
      const buf = await page.screenshot({ type: 'png', optimizeForSpeed: true });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (i % 60 === 0 || i === TOTAL_FRAMES - 1) {
        console.log(`      进度: ${i + 1}/${TOTAL_FRAMES} (${(((i + 1) / TOTAL_FRAMES) * 100).toFixed(1)}%) - ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      }
    }

    ff.stdin.end();
    const code = await new Promise((r) => ff.on('close', r));
    if (code !== 0) throw new Error(`FFmpeg 编码失败: ${ffErr.slice(-500)}`);

    console.log('[4/4] 封装音视频为最终 2K 60fps MP4...');
    await new Promise((resolve, reject) => {
      const mux = spawn(FFMPEG_PATH, [
        '-y',
        '-i', RAW_VIDEO,
        '-i', AUDIO_WAV,
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '256k',
        '-shortest',
        '-movflags', '+faststart',
        FINAL_MP4,
      ]);
      mux.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`封装失败 code ${c}`))));
    });

    fs.rmSync(OUT_DIR, { recursive: true, force: true });
    console.log(`完成! 输出至: ${FINAL_MP4} (${(fs.statSync(FINAL_MP4).size / 1024 / 1024).toFixed(2)} MB)`);
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
