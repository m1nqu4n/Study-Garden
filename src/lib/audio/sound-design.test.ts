import assert from "node:assert/strict";
import { test } from "node:test";
import type { AudioSettings } from "../../types/index.ts";
import { AMBIENT_LAYERS, SFX_TONES } from "./sound-design.ts";

test("every sound effect has layered tones", () => {
  for (const kind of ["click", "plant", "done", "qualityUp", "qualityDown"] as const) {
    assert.ok(SFX_TONES[kind].length >= 3, `${kind} should layer at least 3 tones`);
  }
});

test("quality toggles use opposite pitch direction", () => {
  const up = SFX_TONES.qualityUp;
  const down = SFX_TONES.qualityDown;
  assert.ok(up.at(-1)!.freq > up[0].freq);
  assert.ok(down.at(-1)!.freq < down[0].freq);
});

test("every ambient type has layered atmospheric beds", () => {
  const types: AudioSettings["ambientType"][] = ["birds", "wind", "water", "leaves"];
  for (const type of types) {
    assert.ok(AMBIENT_LAYERS[type].length >= 2, `${type} should layer at least 2 beds`);
    for (const layer of AMBIENT_LAYERS[type]) {
      assert.ok(layer.gain > 0 && layer.frequency > 0);
    }
  }
  assert.ok(
    AMBIENT_LAYERS.water[0].frequency > AMBIENT_LAYERS.wind[0].frequency,
    "water should sound brighter than wind",
  );
});
