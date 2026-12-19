import { BEAT_SEC, PROMO_DURATION } from './timeline';

/** 生成干净柔和的小厅混响脉冲（带平滑淡入淡出与低通感，彻底消除白噪滋啦怪声） */
function createCleanRoomImpulse(ctx: BaseAudioContext, seconds = 1.15, decay = 3.2): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const attack = Math.min(1, i / (rate * 0.012));
      const env = attack * Math.pow(1 - t, decay);
      // 一阶低通平滑随机噪声，消除刺耳金属砂纸高频
      const white = Math.random() * 2 - 1;
      lp += 0.16 * (white - lp);
      data[i] = lp * env;
    }
  }
  return buffer;
}

/**
 * 开放排列高级三/七和弦进行（Am7 -> Fmaj7 -> Cmaj7 -> G6）
 * 严格拉开低中高频音程间距，避免密集音符打架发闷
 */
const CHORDS: Array<{ bass: number; keys: number[]; arp: number[] }> = [
  { bass: 110.0, keys: [220.0, 261.63, 329.63, 392.0], arp: [440, 523.25, 659.25, 783.99] }, // Am7
  { bass: 87.31, keys: [174.61, 261.63, 329.63, 440.0], arp: [349.23, 440, 523.25, 659.25] }, // Fmaj7
  { bass: 130.81, keys: [261.63, 329.63, 392.0, 493.88], arp: [523.25, 659.25, 783.99, 987.77] }, // Cmaj7
  { bass: 98.0, keys: [196.0, 293.66, 329.63, 392.0], arp: [392, 493.88, 587.33, 783.99] }, // G6
];

/**
 * KK Phone 140 BPM 极简纯净 Apple Keynote 配乐引擎
 * - 零脏锯齿、零金属底噪：使用纯净 Sine/Triangle 电钢琴 + 木质感短拨弦 Pluck + 紧实 Kick/Rim
 * - 前期 (0–16 拍) 每一拍严格卡点：脉冲 Kick + 清脆木琴拨弦 + 精准切镜重音，彻底解决“前期没卡上点”
 * - 后期 (40–64 拍) 延续畅快节奏：干净扫频 Riser + Snare Roll + 爆闪律动 + 温暖 Finale 和弦淡出
 */
export class KeynoteAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private lastBeat = -1;
  private lastEighth = -1;
  private lastSixteenth = -1;
  private riserStarted = false;

  public start(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 16;
      comp.ratio.value = 3.0;
      comp.attack.value = 0.006;
      comp.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;

      const reverb = this.ctx.createConvolver();
      reverb.buffer = createCleanRoomImpulse(this.ctx, 1.15, 3.2);
      const revFilter = this.ctx.createBiquadFilter();
      revFilter.type = 'lowpass';
      revFilter.frequency.value = 2600;
      const revGain = this.ctx.createGain();
      revGain.gain.value = 0.18;

      this.masterGain.connect(comp);
      this.masterGain.connect(reverb);
      reverb.connect(revFilter);
      revFilter.connect(revGain);
      revGain.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.stop();
  }

  public stop(): void {
    this.lastBeat = -1;
    this.lastEighth = -1;
    this.lastSixteenth = -1;
    this.riserStarted = false;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public tick(t: number): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const beatIdx = Math.floor(t / BEAT_SEC);
    const eighthIdx = Math.floor(t / (BEAT_SEC / 2));
    const sixteenthIdx = Math.floor(t / (BEAT_SEC / 4));

    if (beatIdx >= 40 && beatIdx < 48 && !this.riserStarted) {
      this.riserStarted = true;
      this.playRiser(this.ctx, this.masterGain, now, BEAT_SEC * 8);
    }

    if (beatIdx !== this.lastBeat && beatIdx < 56) {
      this.lastBeat = beatIdx;
      this.scheduleBeat(this.ctx, this.masterGain, now, beatIdx);
    }

    if (eighthIdx !== this.lastEighth && beatIdx < 56) {
      this.lastEighth = eighthIdx;
      this.scheduleEighth(this.ctx, this.masterGain, now, eighthIdx);
    }

    if (sixteenthIdx !== this.lastSixteenth && beatIdx < 56) {
      this.lastSixteenth = sixteenthIdx;
      this.scheduleSixteenth(this.ctx, this.masterGain, now, sixteenthIdx);
    }
  }

  public triggerImpact(intensity = 0.72): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    this.playSubDrop(this.ctx, this.masterGain, this.ctx.currentTime, intensity);
  }

  public triggerTick(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    this.playRim(this.ctx, this.masterGain, this.ctx.currentTime, 0.14);
  }

  public triggerFinaleChord(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    this.playFinale(this.ctx, this.masterGain, this.ctx.currentTime, Math.max(1.2, PROMO_DURATION - 56 * BEAT_SEC));
  }

  /** 离线确定性渲染 48kHz 16-bit 立体声 WAV（供 MP4 导出，比特级零漂移） */
  public async renderOfflineWav(
    durationSec: number,
    shots: Array<{ start: number; impact?: boolean; tick?: boolean }>,
  ): Promise<ArrayBuffer> {
    const sampleRate = 48000;
    const totalSamples = Math.ceil(durationSec * sampleRate);
    const offCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

    const comp = offCtx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 16;
    comp.ratio.value = 3.0;
    comp.attack.value = 0.006;
    comp.release.value = 0.14;

    const master = offCtx.createGain();
    master.gain.value = 0.85;

    const reverb = offCtx.createConvolver();
    reverb.buffer = createCleanRoomImpulse(offCtx, 1.15, 3.2);
    const revFilter = offCtx.createBiquadFilter();
    revFilter.type = 'lowpass';
    revFilter.frequency.value = 2600;
    const revGain = offCtx.createGain();
    revGain.gain.value = 0.18;

    master.connect(comp);
    master.connect(reverb);
    reverb.connect(revFilter);
    revFilter.connect(revGain);
    revGain.connect(comp);
    comp.connect(offCtx.destination);

    for (let b = 0; b < 56; b++) this.scheduleBeat(offCtx, master, b * BEAT_SEC, b);
    for (let e = 0; e < 112; e++) this.scheduleEighth(offCtx, master, e * (BEAT_SEC / 2), e);
    for (let s = 0; s < 224; s++) this.scheduleSixteenth(offCtx, master, s * (BEAT_SEC / 4), s);

    this.playRiser(offCtx, master, 40 * BEAT_SEC, 8 * BEAT_SEC);

    for (const s of shots) {
      if (s.impact) this.playSubDrop(offCtx, master, s.start, 0.72);
      if (s.tick) this.playRim(offCtx, master, s.start, 0.13);
    }

    const finaleAt = 56 * BEAT_SEC;
    this.playFinale(offCtx, master, finaleAt, Math.max(1.2, durationSec - finaleAt));

    master.gain.setValueAtTime(0.85, Math.max(0, durationSec - 0.5));
    master.gain.linearRampToValueAtTime(0.001, durationSec);

    const rendered = await offCtx.startRendering();
    return encodeWav16(rendered);
  }

  private scheduleBeat(ctx: BaseAudioContext, dest: AudioNode, at: number, b: number): void {
    const chord = CHORDS[(b >> 2) % CHORDS.length];

    // 0–8 拍（前期开场）：每一拍干净利落 Soft Kick + 温润木质短拨弦精准卡点！
    if (b < 8) {
      this.playKick(ctx, dest, at, b < 4 ? 0.52 : 0.68);
      if (b === 0 || b === 4) {
        this.playSoftChord(ctx, dest, at, chord.keys, BEAT_SEC * 3.6, 0.11);
      }
      // 每一拍敲响清脆极简木琴拨弦，和画面旋转节拍 100% 锁死
      this.playPluck(ctx, dest, at, chord.arp[b % 4], b < 4 ? 0.12 : 0.16, 0.18);
      if (b % 2 === 1 && b >= 4) {
        this.playRim(ctx, dest, at, 0.16);
      }
      return;
    }

    // 8–32 拍（Hero Drop & 工业材质）：紧实 Kick + Rim/Clap + 通透电钢琴和弦
    if (b >= 8 && b < 32) {
      this.playKick(ctx, dest, at, b >= 16 ? 0.88 : 0.78);
      if (b % 2 === 1) {
        if (b >= 16) this.playClap(ctx, dest, at, 0.18);
        else this.playRim(ctx, dest, at, 0.18);
      }
      if (b % 4 === 0) {
        this.playSoftChord(ctx, dest, at, chord.keys, BEAT_SEC * 3.7, 0.13);
      }
      return;
    }

    // 32–40 拍（优雅呼吸留白）：轻盈干净电钢琴分解和弦
    if (b >= 32 && b < 40) {
      if (b % 4 === 0) {
        this.playSoftChord(ctx, dest, at, chord.keys, BEAT_SEC * 3.8, 0.12);
      }
      this.playPluck(ctx, dest, at, chord.arp[b % 4], 0.15, 0.24);
      if (b % 2 === 0) this.playKick(ctx, dest, at, 0.45);
      return;
    }

    // 48–56 拍（高潮爆闪）：紧实饱满四四拍 Kick + 脆 Clap + 每 2 拍切变温暖和弦
    if (b >= 48 && b < 56) {
      this.playKick(ctx, dest, at, 0.98);
      if (b % 2 === 1) this.playClap(ctx, dest, at, 0.26);
      if (b % 2 === 0) {
        const hiChord = CHORDS[((b - 48) >> 1) % CHORDS.length];
        this.playSoftChord(ctx, dest, at, hiChord.keys, BEAT_SEC * 1.85, 0.16);
      }
    }
  }

  private scheduleEighth(ctx: BaseAudioContext, dest: AudioNode, at: number, e: number): void {
    const b = Math.floor(e / 2);
    const chord = CHORDS[(b >> 2) % CHORDS.length];

    // 反拍弹性低音贝斯（纯净正弦+柔和三角，紧扣 Kick 空隙）
    if ((b >= 8 && b < 32) || (b >= 48 && b < 56)) {
      if (e % 2 === 1) {
        this.playBass(ctx, dest, at, chord.bass, b >= 48 ? 0.34 : 0.26);
      }
    }

    // 反拍极细闭镲
    if (b >= 8 && b < 32 && e % 2 === 1) {
      this.playHat(ctx, dest, at, 0.065);
    }

    // 40–44 拍 8 分滚奏蓄力
    if (b >= 40 && b < 44) {
      const p = (b - 40) / 8;
      this.playSnare(ctx, dest, at, 0.07 + p * 0.18);
    }

    if (b >= 48 && b < 56) {
      this.playHat(ctx, dest, at, 0.095);
    }
  }

  private scheduleSixteenth(ctx: BaseAudioContext, dest: AudioNode, at: number, s: number): void {
    const b = Math.floor(s / 4);
    const chord = CHORDS[(b >> 2) % CHORDS.length];

    // 44–48 拍 16 分 Snare Roll 冲刺
    if (b >= 44 && b < 48) {
      const p = (b - 40) / 8;
      this.playSnare(ctx, dest, at, 0.1 + p * 0.2);
    }

    // 清脆颗颗分明的短拨弦琶音（零哨音、极有现代科技感）
    if (((b >= 16 && b < 32) || (b >= 48 && b < 56)) && s % 2 === 0) {
      const note = chord.arp[(s >> 1) % 4];
      this.playPluck(ctx, dest, at, note, b >= 48 ? 0.13 : 0.095, 0.14);
    }
  }

  private playFinale(ctx: BaseAudioContext, dest: AudioNode, at: number, dur: number): void {
    this.playSubDrop(ctx, dest, at, 0.92);
    this.playSoftChord(ctx, dest, at, [110, 220, 261.63, 329.63, 493.88], dur * 0.95, 0.18);
    [440, 523.25, 659.25, 987.77].forEach((freq, i) => {
      this.playPluck(ctx, dest, at + i * 0.06, freq, 0.12, Math.min(dur, 1.8));
    });
  }

  /** 纯净温暖电钢琴和弦（Sine 基频 + 极柔 Triangle，绝无发闷锯齿打架！） */
  private playSoftChord(
    ctx: BaseAudioContext,
    dest: AudioNode,
    at: number,
    freqs: number[],
    dur: number,
    vol: number,
  ): void {
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(1600, at);
    flt.frequency.exponentialRampToValueAtTime(620, at + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);

    flt.connect(g);
    g.connect(dest);

    const perNote = 1 / Math.max(1, freqs.length);
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const ng = ctx.createGain();
      ng.gain.value = perNote * 0.65;
      osc.connect(ng);
      ng.connect(flt);
      osc.start(at);
      osc.stop(at + dur + 0.04);

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.value = f;
      const sg = ctx.createGain();
      sg.gain.value = perNote * 0.5;
      sub.connect(sg);
      sg.connect(flt);
      sub.start(at);
      sub.stop(at + dur + 0.04);
    }
  }

  /** Apple Keynote 标志性极简短拨弦 Pluck（清晰、灵动、颗颗分明） */
  private playPluck(
    ctx: BaseAudioContext,
    dest: AudioNode,
    at: number,
    freq: number,
    vol: number,
    dur: number,
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;

    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(freq * 4.2, at);
    flt.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.1), at + dur);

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

  /** 紧实干净的反拍低音贝斯 */
  private playBass(ctx: BaseAudioContext, dest: AudioNode, at: number, freq: number, vol: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.16);

    osc.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + 0.18);
  }

  /** 干脆紧实的 Kick */
  private playKick(ctx: BaseAudioContext, dest: AudioNode, at: number, vol: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, at);
    osc.frequency.exponentialRampToValueAtTime(46, at + 0.07);
    g.gain.setValueAtTime(vol * 0.72, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + 0.18);
  }

  /** 清脆温润的木质 Rim 敲击（取代刺耳三角波 Click） */
  private playRim(ctx: BaseAudioContext, dest: AudioNode, at: number, vol: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, at);
    osc.frequency.exponentialRampToValueAtTime(420, at + 0.025);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.032);
    osc.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + 0.04);
  }

  /** 干爽不拖尾的 Clap */
  private playClap(ctx: BaseAudioContext, dest: AudioNode, at: number, vol: number): void {
    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1450;
    flt.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(at);
  }

  private playSnare(ctx: BaseAudioContext, dest: AudioNode, at: number, vol: number): void {
    const len = Math.floor(ctx.sampleRate * 0.045);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 2100;
    flt.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.045);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(at);
  }

  private playHat(ctx: BaseAudioContext, dest: AudioNode, at: number, vol: number): void {
    const len = Math.floor(ctx.sampleRate * 0.022);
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
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.022);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(at);
  }

  private playRiser(ctx: BaseAudioContext, dest: AudioNode, at: number, dur: number): void {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(320, at);
    flt.frequency.exponentialRampToValueAtTime(3400, at + dur);
    flt.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.004, at);
    g.gain.exponentialRampToValueAtTime(0.16, at + dur * 0.96);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(at);
  }

  private playSubDrop(ctx: BaseAudioContext, dest: AudioNode, at: number, intensity: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, at);
    osc.frequency.exponentialRampToValueAtTime(36, at + 0.3);
    g.gain.setValueAtTime(intensity * 0.65, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.34);
    osc.connect(g);
    g.connect(dest);
    osc.start(at);
    osc.stop(at + 0.36);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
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
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return out;
}
