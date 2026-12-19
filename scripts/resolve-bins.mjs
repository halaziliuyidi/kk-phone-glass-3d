import fs from 'node:fs';

/**
 * 跨平台解析 Chrome / Chromium 可执行文件路径
 * 优先读取环境变量 CHROME_PATH，其次按系统常见安装位置自动探测
 */
export function resolveChromePath() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        ]
      : process.platform === 'darwin'
        ? [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
          ]
        : [
            '/usr/bin/google-chrome',
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
          ];

  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error(
      '未找到 Chrome / Chromium。请安装浏览器或通过环境变量 CHROME_PATH 指定可执行文件路径。',
    );
  }
  return found;
}

/**
 * 跨平台解析 FFmpeg 可执行文件路径
 * 优先读取环境变量 FFMPEG_PATH，其次检测常见路径，最后回退到系统 PATH 中的 ffmpeg
 */
export function resolveFfmpegPath() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  return 'ffmpeg';
}
