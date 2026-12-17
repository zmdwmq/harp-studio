/**
 * 即兴伴奏引擎（Jam Band）纯 Web Audio 合成器：鼓组 / 贝斯 / 和弦伴奏。
 * 所有函数均接收 BaseAudioContext + 目标节点，可同时用于实时播放与 OfflineAudioContext 离线渲染。
 */
import type { JamStyle } from '../core/jamStyles';

const midiToHz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function getNoise(ctx: BaseAudioContext): AudioBuffer {
  const cached = noiseCache.get(ctx);
  if (cached) return cached;
  const len = Math.floor(ctx.sampleRate * 1.0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseCache.set(ctx, buf);
  return buf;
}

export function synthKick(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(130, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.9 * vel, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + 0.34);
}

export function synthSnare(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1800, t);
  bp.Q.setValueAtTime(0.8, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.5 * vel, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + 0.2);

  const body = ctx.createOscillator();
  const bg = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(190, t);
  bg.gain.setValueAtTime(0.0001, t);
  bg.gain.linearRampToValueAtTime(0.28 * vel, t + 0.003);
  bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  body.connect(bg);
  bg.connect(dest);
  body.start(t);
  body.stop(t + 0.1);
}

export function synthHat(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  vel: number,
  decay = 0.05,
): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(7000, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.22 * vel, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(hp);
  hp.connect(g);
  g.connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + decay + 0.02);
}

export function synthRide(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  synthHat(ctx, dest, t, vel * 0.8, 0.32);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(3150, t);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(2500, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.025 * vel, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  osc.connect(hp);
  hp.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + 0.42);
}

export function synthRimshot(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(340, t + 0.025);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.32 * vel, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + 0.06);
}

export function synthWoodblock(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(920, t);
  osc.frequency.exponentialRampToValueAtTime(740, t + 0.03);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.24 * vel, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + 0.08);
}

export function synthShaker(ctx: BaseAudioContext, dest: AudioNode, t: number, vel: number): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(5400, t);
  bp.Q.setValueAtTime(1.8, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.14 * vel, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + 0.07);
}

export function synthBass(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  midi: number,
  dur: number,
  vel = 1,
  gmProgram = 33,
): void {
  const isPizz = gmProgram === 45;
  const isAcoustic = gmProgram === 32 || gmProgram === 42 || gmProgram === 43 || isPizz;
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = isAcoustic ? 'triangle' : 'sawtooth';
  sub.type = 'sine';
  const f = midiToHz(midi);
  osc.frequency.setValueAtTime(f, t);
  sub.frequency.setValueAtTime(f, t);
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(isAcoustic ? 560 : 920, t);
  lp.frequency.exponentialRampToValueAtTime(isAcoustic ? 180 : 260, t + Math.min(0.25, dur));
  lp.Q.setValueAtTime(isAcoustic ? 1.2 : 2, t);
  const effectiveDur = isPizz ? Math.min(dur, 0.28) : dur;
  const end = t + Math.max(0.08, effectiveDur * 0.92);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime((isAcoustic ? 0.44 : 0.4) * vel, t + (gmProgram === 42 ? 0.028 : 0.01));
  g.gain.setTargetAtTime(0.24 * vel, t + 0.03, isPizz ? 0.06 : 0.14);
  g.gain.setValueAtTime(0.24 * vel, Math.max(t + 0.04, end - 0.04));
  g.gain.linearRampToValueAtTime(0.0001, end);
  osc.connect(lp);
  sub.connect(lp);
  lp.connect(g);
  g.connect(dest);
  osc.start(t);
  sub.start(t);
  osc.stop(end + 0.02);
  sub.stop(end + 0.02);
}

export function synthComp(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  midis: number[],
  dur: number,
  tone: JamStyle['compTone'],
  vel = 1,
  gmProgram?: number,
): void {
  if (midis.length === 0) return;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  const g = ctx.createGain();
  const per = 1 / Math.max(2, midis.length);
  const end = t + Math.max(0.06, dur);
  const isHarpsichordOrGuzheng = gmProgram === 6 || gmProgram === 107;
  const isStrings = tone === 'strings' || gmProgram === 48 || gmProgram === 49;

  g.gain.setValueAtTime(0.0001, t);
  if (isStrings) {
    lp.frequency.setValueAtTime(1650, t);
    g.gain.linearRampToValueAtTime(0.24 * vel, t + 0.09);
    g.gain.setValueAtTime(0.24 * vel, Math.max(t + 0.11, end - 0.08));
    g.gain.linearRampToValueAtTime(0.0001, end + 0.08);
  } else if (tone === 'organ') {
    lp.frequency.setValueAtTime(1400, t);
    g.gain.linearRampToValueAtTime(0.32 * vel, t + 0.06);
    g.gain.setValueAtTime(0.32 * vel, Math.max(t + 0.07, end - 0.08));
    g.gain.linearRampToValueAtTime(0.0001, end);
  } else if (tone === 'piano' || tone === 'epiano') {
    const startCut = tone === 'piano' ? 3600 : 2200;
    const endCut = tone === 'piano' ? 950 : 750;
    lp.frequency.setValueAtTime(startCut, t);
    lp.frequency.exponentialRampToValueAtTime(endCut, t + Math.min(0.45, Math.max(0.16, dur)));
    g.gain.linearRampToValueAtTime(0.44 * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.14 * vel, t + Math.min(tone === 'piano' ? 0.55 : 0.4, dur));
    g.gain.linearRampToValueAtTime(0.0001, end + 0.08);
  } else if (tone === 'harp_pluck' || isHarpsichordOrGuzheng) {
    const startCut = isHarpsichordOrGuzheng ? 4400 : 2800;
    const endCut = isHarpsichordOrGuzheng ? 1100 : 620;
    const decaySec = gmProgram === 6 ? 0.3 : gmProgram === 107 ? 0.48 : 0.38;
    lp.frequency.setValueAtTime(startCut, t);
    lp.frequency.exponentialRampToValueAtTime(endCut, t + Math.min(0.28, decaySec));
    g.gain.linearRampToValueAtTime(0.45 * vel, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(decaySec + 0.14, Math.max(0.22, dur + 0.1)));
  } else {
    lp.frequency.setValueAtTime(2600, t);
    g.gain.linearRampToValueAtTime(0.42 * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.22, dur + 0.05));
  }
  lp.connect(g);
  g.connect(dest);
  const stopAt = end + 0.12;
  for (const m of midis) {
    const f = midiToHz(m);
    const layers: Array<{ type: OscillatorType; ratio: number; detune: number; gain: number }> =
      isStrings
        ? [
            { type: 'sawtooth', ratio: 1, detune: -7, gain: per * 0.45 },
            { type: 'sawtooth', ratio: 1, detune: 7, gain: per * 0.45 },
            { type: 'triangle', ratio: 1, detune: 0, gain: per * 0.55 },
          ]
        : isHarpsichordOrGuzheng
          ? [
              { type: 'sawtooth', ratio: 1, detune: 0, gain: per * 0.72 },
              { type: 'triangle', ratio: 2, detune: 2, gain: per * 0.36 },
            ]
          : tone === 'piano'
            ? [
                { type: 'triangle', ratio: 1, detune: 0, gain: per * 0.85 },
                { type: 'sawtooth', ratio: 1, detune: 1.5, gain: per * 0.22 },
                { type: 'sine', ratio: 2, detune: 0, gain: per * 0.28 },
              ]
            : tone === 'harp_pluck'
              ? [
                  { type: 'triangle', ratio: 1, detune: 0, gain: per * 0.82 },
                  { type: 'sawtooth', ratio: 1, detune: -2, gain: per * 0.28 },
                ]
              : tone === 'organ'
                ? [
                    { type: 'sine', ratio: 1, detune: 0, gain: per },
                    { type: 'triangle', ratio: 2, detune: 4, gain: per * 0.35 },
                  ]
                : [
                    { type: 'triangle', ratio: 1, detune: 0, gain: per },
                    { type: 'sine', ratio: 2, detune: 0, gain: per * 0.35 },
                  ];

    for (const layer of layers) {
      const osc = ctx.createOscillator();
      const vg = ctx.createGain();
      osc.type = layer.type;
      osc.frequency.setValueAtTime(f * layer.ratio, t);
      if (layer.detune !== 0) osc.detune.setValueAtTime(layer.detune, t);
      vg.gain.setValueAtTime(layer.gain, t);
      osc.connect(vg);
      vg.connect(lp);
      osc.start(t);
      osc.stop(stopAt);
    }
  }
}
