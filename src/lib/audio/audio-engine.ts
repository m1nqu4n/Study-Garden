"use client";

import type { AudioSettings } from "@/types";
import { AMBIENT_LAYERS, SFX_TONES, type NoiseColor, type SfxKind } from "./sound-design";

interface AmbientNodeGroup {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
}

function createNoiseBuffer(ctx: AudioContext, color: NoiseColor): AudioBuffer {
  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (color === "white") {
      data[i] = white * 0.35;
    } else if (color === "brown") {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
  }
  return buffer;
}

class GardenAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private buffers: Partial<Record<NoiseColor, AudioBuffer>> = {};
  private ambientNodes: AmbientNodeGroup[] = [];
  private ambientType: AudioSettings["ambientType"] | null = null;
  private timers: number[] = [];
  private settings: AudioSettings | null = null;
  private started = false;

  setSettings(settings: AudioSettings) {
    this.settings = settings;
    if (!settings.muted && !this.started) this.start();
    if (!this.ctx || !this.master || !this.musicGain || !this.ambientGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(settings.muted ? 0 : 0.55, now, 0.12);
    this.musicGain.gain.setTargetAtTime(settings.music, now, 0.12);
    this.ambientGain.gain.setTargetAtTime(settings.ambient, now, 0.12);
    this.sfxGain.gain.setTargetAtTime(settings.sfx, now, 0.05);
    if (this.ambientType !== settings.ambientType) this.buildAmbience(settings.ambientType);
    if (settings.muted && this.ctx.state === "running") void this.ctx.suspend();
    if (!settings.muted && this.ctx.state === "suspended") void this.ctx.resume();
  }

  private buildAmbience(type: AudioSettings["ambientType"]) {
    if (!this.ctx || !this.ambientGain) return;
    for (const node of this.ambientNodes) {
      node.source.stop();
      node.lfo.stop();
      node.source.disconnect();
      node.filter.disconnect();
      node.gain.disconnect();
      node.lfo.disconnect();
      node.lfoGain.disconnect();
    }
    this.ambientNodes = [];
    this.ambientType = type;
    const ctx = this.ctx;
    for (const layer of AMBIENT_LAYERS[type]) {
      if (!this.buffers[layer.color]) this.buffers[layer.color] = createNoiseBuffer(ctx, layer.color);
      const source = ctx.createBufferSource();
      source.buffer = this.buffers[layer.color]!;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = layer.filter;
      filter.frequency.value = layer.frequency;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.value = layer.gain;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = layer.modulationHz;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = layer.gain * layer.modulationDepth;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.ambientGain);
      source.start();
      lfo.start();
      this.ambientNodes.push({ source, filter, gain, lfo, lfoGain });
    }
  }

  private start() {
    if (typeof window === "undefined") return;
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    this.musicGain = ctx.createGain();
    this.musicGain.connect(this.master);
    this.ambientGain = ctx.createGain();
    this.ambientGain.connect(this.master);
    this.sfxGain = ctx.createGain();
    this.sfxGain.connect(this.master);
    this.buildAmbience(this.settings?.ambientType ?? "birds");

    const chords = [
      [261.63, 329.63, 392.0],
      [293.66, 349.23, 440.0],
      [220.0, 261.63, 329.63],
      [246.94, 293.66, 392.0],
    ];
    let chordIndex = 0;
    const playChord = () => {
      if (!this.ctx || !this.musicGain || this.settings?.muted) return;
      const notes = chords[chordIndex++ % chords.length];
      const now = this.ctx.currentTime;
      notes.forEach((freq, i) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = "sine";
        osc.frequency.value = freq / 2;
        gain.gain.setValueAtTime(0.0001, now + i * 0.25);
        gain.gain.linearRampToValueAtTime(0.055, now + i * 0.25 + 1.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);
        osc.connect(gain);
        gain.connect(this.musicGain!);
        osc.start(now + i * 0.25);
        osc.stop(now + 5.4);
      });
    };
    playChord();
    this.timers.push(window.setInterval(playChord, 6000));

    const chirp = () => {
      const settings = this.settings;
      if (!this.ctx || !this.ambientGain || !settings || settings.muted || settings.ambient <= 0) return;
      if (settings.ambientType !== "birds" && Math.random() > 0.25) return;
      const now = this.ctx.currentTime;
      const base = 1400 + Math.random() * 900;
      const notes = settings.ambientType === "birds" ? [0, 0.16] : [0];
      for (const delay of notes) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        const freq = base * (delay ? 1.12 : 1);
        osc.frequency.setValueAtTime(freq, now + delay);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + delay + 0.09);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + delay + 0.22);
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.linearRampToValueAtTime(0.035, now + delay + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.28);
        osc.connect(gain);
        gain.connect(this.ambientGain);
        osc.start(now + delay);
        osc.stop(now + delay + 0.3);
      }
    };
    this.timers.push(window.setInterval(chirp, 4200));
    this.started = true;
  }

  playSfx(kind: SfxKind = "click") {
    if (!this.ctx || !this.sfxGain || this.settings?.muted) return;
    const now = this.ctx.currentTime;
    for (const tone of SFX_TONES[kind]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const at = now + tone.delay;
      osc.type = tone.type ?? "sine";
      osc.frequency.value = tone.freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(tone.level, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + tone.duration);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(at);
      osc.stop(at + tone.duration + 0.05);
    }
  }

  dispose() {
    this.timers.forEach((t) => window.clearInterval(t));
    this.timers = [];
    for (const node of this.ambientNodes) {
      node.source.stop();
      node.lfo.stop();
    }
    this.ambientNodes = [];
    this.ambientType = null;
    void this.ctx?.close();
    this.ctx = null;
    this.started = false;
  }
}

export const audioEngine = new GardenAudioEngine();
