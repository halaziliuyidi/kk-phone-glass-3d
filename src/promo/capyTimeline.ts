import { BEAT_SEC } from './timeline';

/** 精悍 18s 两幕式旗舰宣传片（前 12s 工业设计 · 12–16.29s 三大 App 直切 + 顶部来电横幅接听 · 16.29–18s 黑底打字机收尾）：42 拍 @ 140 BPM = 18.000s */
export const REEL_DURATION = 42 * BEAT_SEC; // 18.000s

const B = (n: number): number => n * BEAT_SEC;

/** 各段落精确拍点边界（严格对齐 140 BPM） */
export const REEL_MARKS = {
  // === ACT I · 工业设计（0.00s – 12.00s）===
  idOpenEnd: B(4), // 1.71s   纯黑倾斜破晓开场（纯玻璃 + KK 内雕）
  idEdgeEnd: B(8), // 3.43s   瓷白影棚正侧边超薄刃边 & CNC 钻石棱
  idPortEnd: B(12), // 5.14s  深蓝影棚底部 USB-C & 声学微孔微距
  idOpticsEnd: B(16), // 6.86s 绯红影棚顶部蓝宝石镜孔 & KK 激光内雕
  idBackEnd: B(20), // 8.57s  翡翠影棚 180° 翻转背面零穿帮赏析
  idSpinEnd: B(24), // 10.29s 纯黑影棚 360° 全貌雕塑旋舞
  marqueeEnd: B(28), // 12.00s 纯白滚屏 KK PHONE + 巨大 NEXT-GEN | PHONE（第 26 拍点亮透明主界面！）

  // === ACT II · 三大 App 直切 + 顶部来电横幅接听通话 + 干净收尾（12.00s – 18.00s）===
  galleryEnd: B(31), // 13.29s   相册直开（仅 24 格照片墙，不点开大图）
  messagesEnd: B(33.5), // 14.36s 短信直开（仅会话列表）
  bannerEnd: B(35.2), // 15.09s  短信列表顶部滑下来电横幅 → 点击绿色接听按钮
  bannerTapAt: B(34.55), // 14.81s 触控接听波纹起拍
  phoneEnd: B(38), // 16.29s    全屏通话中界面（00:00→00:01 + 跃动声波 + Speaker 高亮）
  end: REEL_DURATION, // 18.00s  纯炭黑打字机收尾 "Meet KK Phone."
} as const;

export const REEL_TYPEWRITER_TEXT = 'Meet KK Phone.';
