/**
 * 高优先级音频线程录音采集 AudioWorklet（替代已废弃的 ScriptProcessorNode）
 * - 内部按 2048 采样点聚合分块，通过 Transferable 零拷贝发送主线程，显著降低 GC 与 postMessage 频率
 * - 支持多通道声卡输入选择（Ch1 / Ch2 / Mix）与停止前 flush 尾帧
 */

export type InputChannelMode = 'ch1' | 'ch2' | 'mix';

const RECORDER_WORKLET_CODE = `
class DryRecorderProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.channelMode = (options && options.processorOptions && options.processorOptions.channelMode) || 'ch1';
    this.chunkSize = 2048;
    this.buffer = new Float32Array(this.chunkSize);
    this.writePos = 0;

    this.port.onmessage = (e) => {
      const msg = e.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'setChannelMode' && (msg.mode === 'ch1' || msg.mode === 'ch2' || msg.mode === 'mix')) {
        this.channelMode = msg.mode;
      } else if (msg.type === 'flush') {
        this.flushBuffer();
      }
    };
  }

  flushBuffer() {
    if (this.writePos > 0) {
      const out = this.buffer.slice(0, this.writePos);
      this.writePos = 0;
      this.port.postMessage(out, [out.buffer]);
    }
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0 || !input[0] || input[0].length === 0) {
      return true;
    }

    const ch0 = input[0];
    const ch1 = input.length > 1 ? input[1] : null;
    const frames = ch0.length;

    for (let i = 0; i < frames; i++) {
      let sample = ch0[i];
      if (this.channelMode === 'ch2') {
        sample = ch1 ? ch1[i] : ch0[i];
      } else if (this.channelMode === 'mix' && input.length > 1) {
        let sum = 0;
        for (let c = 0; c < input.length; c++) {
          sum += input[c][i] || 0;
        }
        sample = sum / input.length;
      }

      this.buffer[this.writePos++] = sample;
      if (this.writePos >= this.chunkSize) {
        const out = this.buffer;
        this.buffer = new Float32Array(this.chunkSize);
        this.writePos = 0;
        this.port.postMessage(out, [out.buffer]);
      }
    }
    return true;
  }
}
registerProcessor('dry-recorder-processor', DryRecorderProcessor);
`;

let cachedRecorderUrl: string | null = null;
const registeredRecorderContexts = new WeakSet<BaseAudioContext>();

function getRecorderBlobUrl(): string {
  if (!cachedRecorderUrl) {
    const blob = new Blob([RECORDER_WORKLET_CODE], { type: 'application/javascript' });
    cachedRecorderUrl = URL.createObjectURL(blob);
  }
  return cachedRecorderUrl;
}

export async function ensureRecorderWorklet(ctx: AudioContext): Promise<boolean> {
  if (registeredRecorderContexts.has(ctx)) return true;
  if (!ctx.audioWorklet) return false;
  try {
    await ctx.audioWorklet.addModule(getRecorderBlobUrl());
    registeredRecorderContexts.add(ctx);
    return true;
  } catch {
    return false;
  }
}

export function createRecorderWorkletNode(
  ctx: AudioContext,
  onChunk: (samples: Float32Array) => void,
  channelMode: InputChannelMode = 'ch1'
): AudioWorkletNode | null {
  if (!registeredRecorderContexts.has(ctx)) return null;
  const node = new AudioWorkletNode(ctx, 'dry-recorder-processor', {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    channelCountMode: 'max',
    processorOptions: { channelMode },
  });
  node.port.onmessage = (e: MessageEvent<Float32Array>) => {
    if (e.data && e.data.length > 0) {
      onChunk(e.data);
    }
  };
  return node;
}

export function setRecorderChannelMode(node: AudioWorkletNode, mode: InputChannelMode): void {
  node.port.postMessage({ type: 'setChannelMode', mode });
}

export function flushRecorderWorklet(node: AudioWorkletNode): void {
  node.port.postMessage({ type: 'flush' });
}
