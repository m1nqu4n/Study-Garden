import type { AudioSettings } from "../../types";

export type SfxKind = "click" | "plant" | "done" | "qualityUp" | "qualityDown";
export type NoiseColor = "brown" | "pink" | "white";

export interface Tone {
  freq: number;
  delay: number;
  duration: number;
  level: number;
  type?: OscillatorType;
}

export interface AmbientLayer {
  color: NoiseColor;
  filter: BiquadFilterType;
  frequency: number;
  gain: number;
  modulationHz: number;
  modulationDepth: number;
}

export const SFX_TONES: Record<SfxKind, Tone[]> = {
  click: [
    { freq: 523.25, delay: 0, duration: 0.26, level: 0.09, type: "triangle" },
    { freq: 783.99, delay: 0.03, duration: 0.22, level: 0.045 },
    { freq: 1046.5, delay: 0.06, duration: 0.2, level: 0.025 },
  ],
  plant: [
    { freq: 392, delay: 0, duration: 0.34, level: 0.085, type: "triangle" },
    { freq: 523.25, delay: 0.08, duration: 0.34, level: 0.085, type: "triangle" },
    { freq: 659.25, delay: 0.16, duration: 0.36, level: 0.07 },
    { freq: 783.99, delay: 0.24, duration: 0.44, level: 0.055 },
    { freq: 1046.5, delay: 0.24, duration: 0.44, level: 0.02 },
  ],
  done: [
    { freq: 261.63, delay: 0, duration: 0.7, level: 0.07, type: "triangle" },
    { freq: 440, delay: 0, duration: 0.65, level: 0.07, type: "triangle" },
    { freq: 554.37, delay: 0.07, duration: 0.62, level: 0.075 },
    { freq: 659.25, delay: 0.14, duration: 0.65, level: 0.075 },
    { freq: 880, delay: 0.21, duration: 0.7, level: 0.04 },
    { freq: 1108.73, delay: 0.21, duration: 0.7, level: 0.02 },
  ],
  qualityUp: [
    { freq: 440, delay: 0, duration: 0.32, level: 0.075, type: "triangle" },
    { freq: 554.37, delay: 0.07, duration: 0.34, level: 0.075 },
    { freq: 659.25, delay: 0.14, duration: 0.38, level: 0.07 },
    { freq: 880, delay: 0.21, duration: 0.52, level: 0.05 },
  ],
  qualityDown: [
    { freq: 659.25, delay: 0, duration: 0.3, level: 0.07, type: "triangle" },
    { freq: 523.25, delay: 0.08, duration: 0.34, level: 0.065 },
    { freq: 392, delay: 0.16, duration: 0.46, level: 0.06 },
  ],
};

export const AMBIENT_LAYERS: Record<AudioSettings["ambientType"], AmbientLayer[]> = {
  birds: [
    { color: "brown", filter: "lowpass", frequency: 320, gain: 0.18, modulationHz: 0.09, modulationDepth: 0.35 },
    { color: "pink", filter: "lowpass", frequency: 900, gain: 0.08, modulationHz: 0.14, modulationDepth: 0.4 },
  ],
  wind: [
    { color: "brown", filter: "lowpass", frequency: 380, gain: 0.24, modulationHz: 0.07, modulationDepth: 0.5 },
    { color: "pink", filter: "bandpass", frequency: 700, gain: 0.09, modulationHz: 0.11, modulationDepth: 0.45 },
    { color: "white", filter: "bandpass", frequency: 1400, gain: 0.025, modulationHz: 0.16, modulationDepth: 0.4 },
  ],
  water: [
    { color: "brown", filter: "lowpass", frequency: 900, gain: 0.16, modulationHz: 0.13, modulationDepth: 0.4 },
    { color: "pink", filter: "bandpass", frequency: 1800, gain: 0.1, modulationHz: 0.2, modulationDepth: 0.45 },
    { color: "white", filter: "bandpass", frequency: 3200, gain: 0.035, modulationHz: 0.23, modulationDepth: 0.5 },
  ],
  leaves: [
    { color: "brown", filter: "lowpass", frequency: 320, gain: 0.06, modulationHz: 0.08, modulationDepth: 0.3 },
    { color: "pink", filter: "bandpass", frequency: 1400, gain: 0.14, modulationHz: 0.15, modulationDepth: 0.45 },
    { color: "white", filter: "highpass", frequency: 2600, gain: 0.035, modulationHz: 0.19, modulationDepth: 0.4 },
  ],
};
