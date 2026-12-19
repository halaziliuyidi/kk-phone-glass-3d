import { BEAT_SEC } from './timeline';
import { REEL_MARKS, REEL_TYPEWRITER_TEXT } from './capyTimeline';

/**
 * 18s 两幕式旗舰宣传片干净极简 140 BPM 配乐引擎
 * - ACT I (0–12s)：沉稳工业设计脉冲 + 柔和和弦
 * - ACT II (12–16.07s)：三大 App 极速快闪鼓点 + 3 声清脆主页点击音 + 短铃音 + 接听提示音
 * - 收尾 (16.07–18s)：机械打字机逐键声 + 温暖大九和弦干净淡出
 */
export class ReelAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private lastBeat = -1;
  private lastEighth = -1;
  private lastTyped = 0;
  private playedEvents = new Set<string>();

  public start(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.stop();
  }

  public stop(): void {
    this.lastBeat = -1;
    this.lastEighth = -1;
    this.lastTyped = 0;
    this.playedEvents.clear();
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public tick(t: number): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const b = Math.floor(t / BEAT_SEC);
    const e = Math.floor(t / (BEAT_SEC / 2));

    if (b !== this.lastBeat && t < REEL_MARKS.phoneEnd) {
      this.lastBeat = b;
      this.scheduleBeat(this.ctx, this.masterGain, now, b);
    }
    if (e !== this.lastEighth && t < REEL_MARKS.phoneEnd) {
      this.lastEighth = e;
      this.scheduleEighth(this.ctx, this.masterGain, now, e);
    }

    this.once(t, REEL_MARKS.marqueeEnd + 0.06, 'tap1', () => this.playUiTap(this.ctx!, this.masterGain!, now));
    this.once(t, REEL_MARKS.galleryEnd + 0.06, 'tap2', () => this.playUiTap(this.ctx!, this.masterGain!, now));
    this.once(t, REEL_MARKS.messagesEnd + 0.08, 'ring', () => this.playShortRing(this.ctx!, this.masterGain!, now));
    this.once(t, REEL_MARKS.bannerTapAt, 'accept', () => this.playAcceptChime(this.ctx!, this.masterGain!, now));

    // 黑底打字机逐键声
    const twStart = REEL_MARKS.phoneEnd + 0.14;
    if (t >= twStart && t < twStart + 1.0) {
      const p = (t - twStart) / 0.88;
      const count = Math.min(REEL_TYPEWRITER_TEXT.length, Math.floor(p * REEL_TYPEWRITER_TEXT.length));
      if (count > this.lastTyped) {
        this.lastTyped = count;
        this.playKeyClick(this.ctx, this.masterGain, now);
      }
    }
  }

  private once(t: number, at: number, key: string, fn: () => void): void {
    if (t >= at && !this.playedEvents.has(key)) {
      this.playedEvents.add(key);
      fn();
    }
  }

  /** 离线 48kHz 立体声无损 WAV 导出 */
  public async renderOfflineWav(durationSec: number): Promise<ArrayBuffer> {
    const sampleRate = 48000;
    const offCtx = new OfflineAudioContext(2, Math.ceil(durationSec * sampleRate), sampleRate);
    const master = offCtx.createGain();
    master.gain.value = 0.86;
    master.connect(offCtx.destination);

    const maxBeat = Math.floor((REEL_MARKS.phoneEnd - 0.05) / BEAT_SEC);
    for (let b = 0; b <= maxBeat; b++) this.scheduleBeat(offCtx, master, b * BEAT_SEC, b);
    for (let e = 0; e <= maxBeat * 2; e++) this.scheduleEighth(offCtx, master, e * (BEAT_SEC / 2), e);

    // 关键切镜 Sub Pop
    [
      REEL_MARKS.idEdgeEnd,
      REEL_MARKS.idPortEnd,
      REEL_MARKS.idOpticsEnd,
      REEL_MARKS.idBackEnd,
      REEL_MARKS.idSpinEnd,
      REEL_MARKS.marqueeEnd,
      REEL_MARKS.galleryEnd,
      REEL_MARKS.messagesEnd,
      REEL_MARKS.phoneEnd,
    ].forEach((at) => this.playSubPop(offCtx, master, at, 0.44));

    // 三大 App 主页点击反馈音
    [REEL_MARKS.marqueeEnd + 0.06, REEL_MARKS.galleryEnd + 0.06, REEL_MARKS.messagesEnd + 0.06].forEach((at) =>
      this.playUiTap(offCtx, master, at),
    );

    // 简短柔和来电铃音 + 接听提示音
    this.playShortRing(offCtx, master, REEL_MARKS.messagesEnd + 0.08);
    this.playAcceptChime(offCtx, master, REEL_MARKS.bannerTapAt);

    // 黑底打字机逐键声
    const twStart = REEL_MARKS.phoneEnd + 0.14;
    for (let i = 0; i < REEL_TYPEWRITER_TEXT.length; i++) {
      this.playKeyClick(offCtx, master, twStart + (i / REEL_TYPEWRITER_TEXT.length) * 0.88);
    }

    // 温暖清澈大九和弦收尾
    const chordAt = twStart + 0.96;
    [220, 329.63, 440, 493.88, 659.25].forEach((f, i) => {
      this.playPluck(offCtx, master, chordAt + i * 0.025, f, 0.11, 0.88);
    });

    master.gain.setValueAtTime(0.86, Math.max(0, durationSec - 0.34));
    master.gain.linearRampToValueAtTime(0.001, durationSec);

    const rendered = await offCtx.startRendering();
    return encodeWav16(rendered);
  }

  private scheduleBeat(ctx: BaseAudioContext, dest: AudioNode, at: number, b: number): void {
    const scaleID = [293.66, 329.63, 440, 523.25, 440, 392];
    const scaleOS = [440, 523.25, 659.25, 783.99, 659.25, 587.33];

    if (b < 28) {
      const kickVol = b >= 8 ? 0.78 : 0.56;
      this.playKick(ctx, dest, at, kickVol);
      if (b % 2 === 1 && b >= 4) this.playRim(ctx, dest, at, 0.16);
      this.playPluck(ctx, dest, at, scaleID[b % scaleID.length], 0.095, 0.19);
      if (b % 4 === 0) {
        this.playPadChord(ctx, dest, at, b < 16 ? 220 : 174.61, 1.45, 0.045);
      }
    } else {
      this.playKick(ctx, dest, at, 0.84);
      if (b % 2 === 1) this.playRim(ctx, dest, at, 0.2);
      this.playPluck(ctx, dest, at, scaleOS[b % scaleOS.length], 0.11, 0.14);
    }
  }

  private scheduleEighth(ctx: BaseAudioContext, dest: AudioNode, at: number, e: number): void {
    const b = Math.floor(e / 2);
    if (e % 2 === 1) {
      this.playHat(ctx, dest, at, b >= 4 ? 0.072 : 0.04);
      if (b >= 8) {
        const bass = [110, 87.31, 130.81, 98];
        this.playBass(ctx, dest, at, bass[Math.floor(e / 8) % bass.length], 0.24);
      }
    }
  }

  private playShortRing(ctx: BaseAudioContext, dest: AudioNode, at: number): void {
    const notes: Array<[number, number]> = [
      [880, 0.0],
      [1174.66, 0.09],
      [1318.51, 0.18],
    ];
    notes.forEach(([freq, offset]) => {
      this.playPluck(ctx, dest, at + offset, freq, 0.13, 0.18);
    });
  }

  private playAcceptChime(ctx: BaseAudioContext, dest: AudioNode, at: number): void {
    this.playPluck(ctx, dest, at, 587.33, 0.15, 0.14);
    this.playPluck(ctx, dest, at + 0.06, 880, 0.17, 0.19);
  }

  private playUiTap(ctx: BaseAudioContext, dest: AudioNode, at: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1260, at);
    osc.frequency.exponentialRampToValueAtTime(640, at + 0.03);
    g.gain.setValueAtTime(0.18, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.038);
    osc.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + 0.045);
  }

  private playPadChord(ctx: BaseAudioContext, dest: AudioNode, at: number, root: number, dur: number, vol: number): void {
    [1, 1.5].forEach((ratio) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = root * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, at);
      g.gain.linearRampToValueAtTime(vol, at + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, at + dur);
      osc.connect(g);
      g.connect(dest);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    });
  }

  private playKick(ctx: BaseAudioContext, dest: AudioNode, at: number, vol: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, at);
    osc.frequency.exponentialRampToValueAtTime(44, at + 0.075);
    g.gain.setValueAtTime(vol * 0.68, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + 0.17);
  }

  private playSubPop(ctx: BaseAudioContext, dest: AudioNode, at: number, vol: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(122, at);
    osc.frequency.exponentialRampToValueAtTime(38, at + 0.19);
    g.gain.setValueAtTime(vol * 0.5, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.21);
    osc.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + 0.22);
  }

  private playBass(ctx: BaseAudioContext, dest: AudioNode, at: number, freq: number, vol: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.14);
    osc.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + 0.16);
  }

  private playPluck(ctx: BaseAudioContext, dest: AudioNode, at: number, freq: number, vol: number, dur: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.min(6000, freq * 3.6), at);
    flt.frequency.exponentialRampToValueAtTime(420, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + dur + 0.03);
  }

  private playRim(ctx: BaseAudioContext, dest: AudioNode, at: number, vol: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, at);
    osc.frequency.exponentialRampToValueAtTime(460, at + 0.025);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.03);
    osc.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + 0.04);
  }

  private playKeyClick(ctx: BaseAudioContext, dest: AudioNode, at: number): void {
    const len = Math.floor(ctx.sampleRate * 0.018);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 3200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.018);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(at);
  }

  private playHat(ctx: BaseAudioContext, dest: AudioNode, at: number, vol: number): void {
    const len = Math.floor(ctx.sampleRate * 0.02);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 9200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.02);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(at);
  }

  public dispose(): void {
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.masterGain = null;
  }
}

function encodeWav16(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const blockAlign = numChannels * 2;
  const dataSize = numFrames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);
  const ws = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i));
  };
  ws(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  ws(8, 'WAVE');
  ws(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  ws(36, 'data');
  view.setUint32(40, dataSize, true);
  const chs = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let off = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, chs[c][i]));
      view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      off += 2;
    }
  }
  return out;
}
