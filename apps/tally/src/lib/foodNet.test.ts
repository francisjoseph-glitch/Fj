/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildNet, topLabels, type ModelSpec } from './foodNet';

const dir = join(__dirname, '../../public/models/food');
const spec = JSON.parse(readFileSync(join(dir, 'model.json'), 'utf8')) as ModelSpec;
const bin = readFileSync(join(dir, 'weights.bin'));
const net = buildNet(spec, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));

function pattern(kind: 'stripes' | 'gradient'): Uint8Array {
  const px = new Uint8Array(192 * 192 * 3);
  for (let y = 0; y < 192; y++) {
    for (let x = 0; x < 192; x++) {
      const p = (y * 192 + x) * 3;
      if (kind === 'stripes') {
        px[p] = (x * 7 + y * 13) % 256;
        px[p + 1] = (x * 3 + 50) % 256;
        px[p + 2] = (y * 5 + 100) % 256;
      } else {
        px[p] = 200 - Math.floor(y / 2);
        px[p + 1] = 120 + Math.floor(x / 3);
        px[p + 2] = Math.floor((x + y) / 3);
      }
    }
  }
  return px;
}

/** Top five from Google's own TFLite interpreter on the original model (scripts/build_food_model.py, fixture.py). */
const REFERENCE = {
  stripes: [[246, 0.1562], [941, 0.1133], [776, 0.1055], [1573, 0.0508], [299, 0.0508]],
  gradient: [[209, 0.0625], [213, 0.0586], [1660, 0.0273], [164, 0.0195], [478, 0.0156]],
} as const;

describe('foodNet', () => {
  it('has 2,024 labels and a 192 px input', () => {
    expect(net.labels).toHaveLength(2024);
    expect(net.size).toBe(192);
  });

  for (const kind of ['stripes', 'gradient'] as const) {
    it(`matches the reference interpreter on ${kind}`, () => {
      const probs = net.run(pattern(kind), 3);
      expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4);
      // The reference output is 8-bit, so it's only accurate to about 1/256.
      for (const [i, p] of REFERENCE[kind]) expect(Math.abs(probs[i] - p)).toBeLessThan(0.006);
      const top1 = probs.indexOf(Math.max(...probs));
      expect(top1).toBe(REFERENCE[kind][0][0]);
    });
  }

  it('accepts RGBA pixels and gives the same answer', () => {
    const rgb = pattern('stripes');
    const rgba = new Uint8ClampedArray(192 * 192 * 4);
    for (let p = 0; p < 192 * 192; p++) {
      rgba.set(rgb.subarray(p * 3, p * 3 + 3), p * 4);
      rgba[p * 4 + 3] = 255;
    }
    expect(net.run(rgba, 4)[246]).toBeCloseTo(net.run(rgb, 3)[246], 6);
  });

  it('rejects the wrong image size', () => {
    expect(() => net.run(new Uint8Array(10), 3)).toThrow();
  });

  it('leaves the background class out of the top guesses', () => {
    const probs = new Float32Array(2024);
    probs[0] = 0.9;
    probs[5] = 0.05;
    const top = topLabels(net, probs, 3);
    expect(top[0].label).toBe(net.labels[5]);
    expect(top.some((t) => t.label === '__background__')).toBe(false);
  });
});
