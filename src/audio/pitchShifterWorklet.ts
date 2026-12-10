/**
 * 立体声颗粒移调 AudioWorklet（支持实时 AudioContext 与离线 OfflineAudioContext）
 * 升级为 4-Grain Hann 窗重叠 + 4 点 Catmull-Rom 三次插值，降低实时试听颗粒感。
 * 将移调（pitchFactor）与变速（playbackRate）彻底解耦：
 * - playbackRate = tempoRate
 * - pitchFactor = 2^(semitones/12) / tempoRate
 * 当 pitchFactor ≈ 1.0 时自动直通（零音损）
 */

const WORKLET_CODE = `
class PitchShifterProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'pitchFactor', defaultValue: 1.0, minValue: 0.25, maxValue: 4.0, automationRate: 'k-rate' }
    ];
  }

  constructor() {
    super();
    this.bufSize = 8192;
    this.windowSize = 2048;
    this.buffers = [new Float32Array(this.bufSize), new Float32Array(this.bufSize)];
    this.writeIdx = 0;
    this.phase = 0;
  }

  readCatmullRom(buf, idx) {
    const size = this.bufSize;
    const i1Base = Math.floor(idx);
    const t = idx - i1Base;
    const i1 = ((i1Base % size) + size) % size;
    const i0 = (i1 - 1 + size) % size;
    const i2 = (i1 + 1) % size;
    const i3 = (i1 + 2) % size;

    const p0 = buf[i0];
    const p1 = buf[i1];
    const p2 = buf[i2];
    const p3 = buf[i3];

    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (
      (2 * p1) +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    );
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0 || !output || output.length === 0) {
      return true;
    }

    const factor = parameters.pitchFactor[0];
    const numChannels = Math.min(2, Math.max(input.length, output.length));
    const frameCount = output[0].length;

    // 接近 1.0 时直通，避免任何相位/颗粒染色
    if (Math.abs(factor - 1.0) < 0.002) {
      for (let ch = 0; ch < output.length; ch++) {
        const src = input[Math.min(ch, input.length - 1)];
        const dst = output[ch];
        for (let i = 0; i < frameCount; i++) {
          this.buffers[Math.min(ch, 1)][(this.writeIdx + i) % this.bufSize] = src[i];
          dst[i] = src[i];
        }
      }
      this.writeIdx = (this.writeIdx + frameCount) % this.bufSize;
      return true;
    }

    const win = this.windowSize;
    const phaseStep = (1 - factor) / win;
    const twoPi = 2 * Math.PI;

    for (let i = 0; i < frameCount; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const src = input[Math.min(ch, input.length - 1)];
        this.buffers[ch][this.writeIdx] = src[i];
      }

      const p0 = this.phase;
      const p1 = (p0 + 0.25) % 1.0;
      const p2 = (p0 + 0.5) % 1.0;
      const p3 = (p0 + 0.75) % 1.0;

      // 4-Grain Hann 窗：四路叠加总权重恒为 2.0，末尾乘 0.5 归一化
      const w0 = 0.5 * (1 - Math.cos(twoPi * p0));
      const w1 = 0.5 * (1 - Math.cos(twoPi * p1));
      const w2 = 0.5 * (1 - Math.cos(twoPi * p2));
      const w3 = 0.5 * (1 - Math.cos(twoPi * p3));

      const d0 = p0 * win + 32;
      const d1 = p1 * win + 32;
      const d2 = p2 * win + 32;
      const d3 = p3 * win + 32;

      for (let ch = 0; ch < output.length; ch++) {
        const buf = this.buffers[Math.min(ch, 1)];
        const s0 = this.readCatmullRom(buf, this.writeIdx - d0);
        const s1 = this.readCatmullRom(buf, this.writeIdx - d1);
        const s2 = this.readCatmullRom(buf, this.writeIdx - d2);
        const s3 = this.readCatmullRom(buf, this.writeIdx - d3);
        output[ch][i] = (s0 * w0 + s1 * w1 + s2 * w2 + s3 * w3) * 0.5;
      }

      this.writeIdx = (this.writeIdx + 1) % this.bufSize;
      this.phase = ((this.phase + phaseStep) % 1.0 + 1.0) % 1.0;
    }

    return true;
  }
}

registerProcessor('pitch-shifter-processor', PitchShifterProcessor);
`;

let cachedWorkletUrl: string | null = null;
const registeredContexts = new WeakSet<BaseAudioContext>();

function getWorkletBlobUrl(): string {
  if (!cachedWorkletUrl) {
    const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' });
    cachedWorkletUrl = URL.createObjectURL(blob);
  }
  return cachedWorkletUrl;
}

export async function ensurePitchShifterWorklet(ctx: BaseAudioContext): Promise<boolean> {
  if (registeredContexts.has(ctx)) return true;
  if (!('audioWorklet' in ctx) || !ctx.audioWorklet) return false;
  try {
    await ctx.audioWorklet.addModule(getWorkletBlobUrl());
    registeredContexts.add(ctx);
    return true;
  } catch {
    return false;
  }
}

export function createPitchShifterNode(
  ctx: BaseAudioContext,
  tempoRate: number,
  semitones: number
): AudioWorkletNode | null {
  if (!registeredContexts.has(ctx)) return null;
  const node = new AudioWorkletNode(ctx, 'pitch-shifter-processor', {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [2],
  });
  updatePitchShifterParams(node, tempoRate, semitones);
  return node;
}

export function updatePitchShifterParams(
  node: AudioWorkletNode,
  tempoRate: number,
  semitones: number
): void {
  const param = node.parameters.get('pitchFactor');
  if (!param) return;
  const targetPitchRatio = Math.pow(2, semitones / 12) / Math.max(0.25, tempoRate);
  param.value = Math.max(0.25, Math.min(4.0, targetPitchRatio));
}
