/**
 * Deterministic FakeAudioContext for unit/integration tests of Web Audio schedulers
 * (JamBandEngine, Metronome, etc.) paired with `vi.useFakeTimers()`.
 */

export interface ScheduledAudioEvent {
  kind: 'osc' | 'buffer';
  time: number;
  stopTime?: number;
  freq?: number;
  oscType?: OscillatorType;
}

class FakeAudioParam {
  value: number;
  readonly history: { method: string; value: number; time: number }[] = [];

  constructor(initial = 0) {
    this.value = initial;
  }

  setValueAtTime(value: number, time: number): this {
    this.value = value;
    this.history.push({ method: 'setValueAtTime', value, time });
    return this;
  }

  linearRampToValueAtTime(value: number, time: number): this {
    this.value = value;
    this.history.push({ method: 'linearRampToValueAtTime', value, time });
    return this;
  }

  exponentialRampToValueAtTime(value: number, time: number): this {
    this.value = value;
    this.history.push({ method: 'exponentialRampToValueAtTime', value, time });
    return this;
  }

  setTargetAtTime(value: number, time: number, _timeConstant: number): this {
    this.value = value;
    this.history.push({ method: 'setTargetAtTime', value, time });
    return this;
  }

  cancelScheduledValues(time: number): this {
    this.history.push({ method: 'cancelScheduledValues', value: this.value, time });
    return this;
  }
}

class FakeAudioNode {
  readonly connections: FakeAudioNode[] = [];
  disconnected = false;

  connect(dest: FakeAudioNode): FakeAudioNode {
    this.connections.push(dest);
    return dest;
  }

  disconnect(): void {
    this.disconnected = true;
    this.connections.length = 0;
  }
}

class FakeGainNode extends FakeAudioNode {
  readonly gain = new FakeAudioParam(1);
}

class FakeStereoPannerNode extends FakeAudioNode {
  readonly pan = new FakeAudioParam(0);
}

class FakeBiquadFilterNode extends FakeAudioNode {
  type: BiquadFilterType = 'lowpass';
  readonly frequency = new FakeAudioParam(350);
  readonly Q = new FakeAudioParam(1);
  readonly gain = new FakeAudioParam(0);
}

class FakeDynamicsCompressorNode extends FakeAudioNode {
  readonly threshold = new FakeAudioParam(-24);
  readonly knee = new FakeAudioParam(30);
  readonly ratio = new FakeAudioParam(12);
  readonly attack = new FakeAudioParam(0.003);
  readonly release = new FakeAudioParam(0.25);
}

class FakeConvolverNode extends FakeAudioNode {
  buffer: FakeAudioBuffer | null = null;
}

class FakeAudioBuffer {
  readonly numberOfChannels: number;
  readonly length: number;
  readonly sampleRate: number;
  private readonly channels: Float32Array[];

  constructor(numberOfChannels: number, length: number, sampleRate: number) {
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }

  getChannelData(channel: number): Float32Array {
    return this.channels[channel] ?? new Float32Array(this.length);
  }
}

class FakeOscillatorNode extends FakeAudioNode {
  type: OscillatorType = 'sine';
  readonly frequency = new FakeAudioParam(440);
  readonly detune = new FakeAudioParam(0);
  private event: ScheduledAudioEvent | null = null;

  constructor(private readonly onStart: (ev: ScheduledAudioEvent) => void) {
    super();
  }

  start(when = 0): void {
    this.event = {
      kind: 'osc',
      time: when,
      freq: this.frequency.value,
      oscType: this.type,
    };
    this.onStart(this.event);
  }

  stop(when = 0): void {
    if (this.event) {
      this.event.stopTime = when;
    }
  }
}

class FakeBufferSourceNode extends FakeAudioNode {
  buffer: FakeAudioBuffer | null = null;
  readonly playbackRate = new FakeAudioParam(1);
  private event: ScheduledAudioEvent | null = null;

  constructor(private readonly onStart: (ev: ScheduledAudioEvent) => void) {
    super();
  }

  start(when = 0): void {
    this.event = {
      kind: 'buffer',
      time: when,
    };
    this.onStart(this.event);
  }

  stop(when = 0): void {
    if (this.event) {
      this.event.stopTime = when;
    }
  }
}

export class FakeAudioContext {
  currentTime = 0;
  state: AudioContextState = 'running';
  sampleRate = 44100;
  readonly destination = new FakeAudioNode();
  readonly scheduled: ScheduledAudioEvent[] = [];

  createGain(): FakeGainNode {
    return new FakeGainNode();
  }

  createOscillator(): FakeOscillatorNode {
    return new FakeOscillatorNode((ev) => this.scheduled.push(ev));
  }

  createBiquadFilter(): FakeBiquadFilterNode {
    return new FakeBiquadFilterNode();
  }

  createBufferSource(): FakeBufferSourceNode {
    return new FakeBufferSourceNode((ev) => this.scheduled.push(ev));
  }

  createBuffer(numberOfChannels: number, length: number, sampleRate: number): FakeAudioBuffer {
    return new FakeAudioBuffer(numberOfChannels, length, sampleRate);
  }

  createDynamicsCompressor(): FakeDynamicsCompressorNode {
    return new FakeDynamicsCompressorNode();
  }

  createConvolver(): FakeConvolverNode {
    return new FakeConvolverNode();
  }

  createStereoPanner(): FakeStereoPannerNode {
    return new FakeStereoPannerNode();
  }

  /**
   * Advances `currentTime` in discrete steps and triggers Vitest fake timers
   * so lookahead `setInterval` / `setTimeout` schedulers fire deterministically.
   */
  advance(totalSec: number, stepMs = 20, advanceTimers?: (ms: number) => void): void {
    const totalMs = Math.round(totalSec * 1000);
    let elapsed = 0;
    while (elapsed < totalMs) {
      const chunkMs = Math.min(stepMs, totalMs - elapsed);
      elapsed += chunkMs;
      this.currentTime += chunkMs / 1000;
      advanceTimers?.(chunkMs);
    }
  }

  asAudioContext(): AudioContext {
    return this as unknown as AudioContext;
  }
}
