import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { resolveChromePath, resolveFfmpegPath } from './resolve-bins.mjs';

const URL = process.env.PROMO_URL || 'http://localhost:5173/';
// 真 2K QHD 分辨率 (2560 × 1440) + 无损 PNG 逐帧管道直通高码率 H.264 编码！
const WIDTH = 2560;
const HEIGHT = 1440;
const FPS = 30;
const FINAL_MP4 = path.resolve('KK_Phone_Keynote_2K_27s.mp4');

const CHROME_PATH = resolveChromePath();
const FFMPEG_PATH = resolveFfmpegPath();
const OUT_DIR = path.resolve('output');
const RAW_VIDEO = path.join(OUT_DIR, 'video_raw.mp4');
const AUDIO_WAV = path.join(OUT_DIR, 'keynote_audio.wav');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  console.log(`[1/4] 启动无头 Chrome (WebGL ${WIDTH}x${HEIGHT} @ ${FPS}fps)...`);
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

    console.log('[2/4] 等待 4K 全景与相册真实摄影图全部加载完成...');
    const durationSec = await page.evaluate(async () => {
      await window.__PROMO_EXPORT__.prepare();
      window.__PROMO_EXPORT__.seek(0);
      return window.__PROMO_EXPORT__.duration;
    });
    const TOTAL_FRAMES = Math.round(durationSec * FPS);

    console.log(`[3/4] 离线合成 ${durationSec.toFixed(2)}s 48kHz 立体声电影配乐 WAV...`);
    const wavBase64 = await page.evaluate(async () => {
      return await window.__PROMO_EXPORT__.renderAudioWavBase64();
    });
    fs.writeFileSync(AUDIO_WAV, Buffer.from(wavBase64, 'base64'));
    console.log(`      音轨已保存: ${AUDIO_WAV} (${(fs.statSync(AUDIO_WAV).size / 1024 / 1024).toFixed(2)} MB)`);

    console.log(`[4/4] 逐帧无损 PNG 渲染 ${TOTAL_FRAMES} 帧 (${WIDTH}x${HEIGHT}) 并通过 FFmpeg 实时编码 H.264 (CRF 12)...`);
    const ff = spawn(FFMPEG_PATH, [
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
    ], { stdio: ['pipe', 'ignore', 'pipe'] });

    let ffErr = '';
    ff.stderr.on('data', (chunk) => {
      ffErr += chunk.toString();
    });

    const t0 = Date.now();
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const t = i / FPS;
      await page.evaluate((timeSec) => {
        window.__PROMO_EXPORT__.seek(timeSec);
      }, t);

      const frameBuf = await page.screenshot({
        type: 'png',
        optimizeForSpeed: true,
      });

      const ok = ff.stdin.write(frameBuf);
      if (!ok) {
        await new Promise((resolve) => ff.stdin.once('drain', resolve));
      }

      if (i % 60 === 0 || i === TOTAL_FRAMES - 1) {
        const pct = (((i + 1) / TOTAL_FRAMES) * 100).toFixed(1);
        const sec = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`      进度: ${i + 1}/${TOTAL_FRAMES} (${pct}%) - 已耗时 ${sec}s`);
      }
    }

    ff.stdin.end();
    const exitCode = await new Promise((resolve) => ff.on('close', resolve));
    if (exitCode !== 0) {
      throw new Error(`FFmpeg 视频编码失败 (code ${exitCode}): ${ffErr.slice(-500)}`);
    }

    console.log('正在封装音视频为最终 MP4...');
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
      ], { stdio: ['ignore', 'ignore', 'pipe'] });
      let muxErr = '';
      mux.stderr.on('data', (c) => { muxErr += c.toString(); });
      mux.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg 音画封装失败: ${muxErr.slice(-500)}`));
      });
    });

    // 清理临时中间文件
    fs.rmSync(OUT_DIR, { recursive: true, force: true });
    const mb = (fs.statSync(FINAL_MP4).size / 1024 / 1024).toFixed(2);
    console.log(`完成! 成片已输出至: ${FINAL_MP4} (${mb} MB)`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
