/**
 * 轻量级 Web Audio 示范旋律引导音合成器（用于动态简谱跟吹引导）
 */
export class GuideMelodySynth {
  private ctx: AudioContext | null = null;
  private activeNodes: Set<{ osc: OscillatorNode; gain: GainNode }> = new Set();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  playNote(midi: number, durationSec: number, volume = 0.14): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = Math.max(0.08, Math.min(8, durationSec));
    const freq = 440 * Math.pow(2, (midi - 69) / 12);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const gain = ctx.createGain();
    const attack = Math.min(0.018, dur * 0.2);
    const release = Math.min(0.045, dur * 0.3);
    const sustainEnd = Math.max(now + attack, now + dur - release);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.setValueAtTime(volume, sustainEnd);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);

    const handle = { osc, gain };
    this.activeNodes.add(handle);
    osc.onended = () => {
      this.activeNodes.delete(handle);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };

    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  /** 播放柔和电钢/和弦垫底伴奏（用于简谱和弦标记 [C] / [Am] / [G7]） */
  playChord(midiNotes: number[], durationSec: number, volume = 0.055): void {
    if (midiNotes.length === 0) return;
    const perNoteVol = Math.max(0.02, volume / Math.sqrt(midiNotes.length));
    for (const midi of midiNotes) {
      this.playNote(midi, durationSec, perNoteVol);
    }
  }

  /** 播放清脆柔和的节拍器脉冲（强拍更高音） */
  playMetronomeClick(isAccent: boolean, volume = 0.09): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isAccent ? 1320 : 880, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(isAccent ? volume * 1.25 : volume * 0.8, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    osc.stop(now + 0.036);
  }

  stopAll(): void {
    for (const handle of this.activeNodes) {
      try {
        handle.osc.stop();
        handle.osc.disconnect();
        handle.gain.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes.clear();
  }

  dispose(): void {
    this.stopAll();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
