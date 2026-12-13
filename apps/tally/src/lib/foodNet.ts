/**
 * A small engine that runs the food photo classifier (MobileNet V1) with plain typed arrays,
 * so Meal Scan needs no machine learning library and the photo never leaves the phone.
 * Activations are height × width × channels; weights come from scripts/build_food_model.py.
 */

type Pad = 'same' | 'valid';
type Act = 'none' | 'relu' | 'relu6';
type Ref = [number, number];

interface ConvSpec { op: 'conv'; shape: [number, number, number, number]; stride: number; pad: Pad; act: Act; q: Ref; scale: Ref; bias: Ref }
interface DwSpec { op: 'dw'; shape: [number, number, number]; stride: number; pad: Pad; act: Act; q: Ref; scale: Ref; bias: Ref }
interface PoolSpec { op: 'avgpool'; size: number; stride: number; pad: Pad }
type LayerSpec = ConvSpec | DwSpec | PoolSpec;

export interface ModelSpec {
  input: { size: number; mean: number; scale: number };
  weights: 'f16' | 'int8';
  labels: string[];
  layers: LayerSpec[];
}

type Layer =
  | { op: 'conv'; o: number; kh: number; kw: number; i: number; stride: number; pad: Pad; act: Act; w: Float32Array; b: Float32Array }
  | { op: 'dw'; c: number; kh: number; kw: number; stride: number; pad: Pad; act: Act; w: Float32Array; b: Float32Array }
  | { op: 'avgpool'; size: number };

interface Tensor { h: number; w: number; c: number; d: Float32Array }

export interface FoodNet {
  labels: string[];
  size: number;
  /** RGB or RGBA pixels, size × size, row by row. Returns a probability for each label. */
  run(pixels: Uint8Array | Uint8ClampedArray, channels: 3 | 4): Float32Array;
}

let F16: Float32Array | null = null;
function f16Table(): Float32Array {
  if (F16) return F16;
  const t = new Float32Array(65536);
  for (let h = 0; h < 65536; h++) {
    const s = h & 0x8000 ? -1 : 1;
    const e = (h >> 10) & 0x1f;
    const m = h & 0x3ff;
    t[h] = e === 0 ? s * 2 ** -14 * (m / 1024) : e === 31 ? (m ? NaN : s * Infinity) : s * 2 ** (e - 15) * (1 + m / 1024);
  }
  return (F16 = t);
}

function decode(buf: ArrayBuffer, spec: { q: Ref; scale: Ref; bias: Ref }, perChannel: number, dtype: 'f16' | 'int8') {
  const [so, sn] = spec.scale;
  const [bo, bn] = spec.bias;
  const [qo, qn] = spec.q;
  const scale = new Float32Array(buf.slice(so, so + sn));
  const b = new Float32Array(buf.slice(bo, bo + bn));
  let w: Float32Array;
  if (dtype === 'f16') {
    const raw = new Uint16Array(buf.slice(qo, qo + qn));
    const t = f16Table();
    w = new Float32Array(raw.length);
    for (let k = 0; k < raw.length; k++) w[k] = t[raw[k]];
  } else {
    const raw = new Int8Array(buf, qo, qn);
    w = new Float32Array(raw.length);
    for (let k = 0; k < raw.length; k++) w[k] = raw[k] * scale[(k / perChannel) | 0];
  }
  return { w, b };
}

/** TensorFlow's SAME padding: output is ceil(in / stride), extra padding goes after. */
function geometry(inSize: number, k: number, stride: number, pad: Pad) {
  if (pad === 'valid') return { out: Math.floor((inSize - k) / stride) + 1, before: 0 };
  const out = Math.ceil(inSize / stride);
  const total = Math.max((out - 1) * stride + k - inSize, 0);
  return { out, before: Math.floor(total / 2) };
}

function activate(d: Float32Array, act: Act) {
  if (act === 'none') return;
  const hi = act === 'relu6' ? 6 : Infinity;
  for (let k = 0; k < d.length; k++) {
    const v = d[k];
    d[k] = v < 0 ? 0 : v > hi ? hi : v;
  }
}

function conv(x: Tensor, L: Extract<Layer, { op: 'conv' }>): Tensor {
  const { o: O, kh, kw, i: I, stride, w, b } = L;
  const gy = geometry(x.h, kh, stride, L.pad);
  const gx = geometry(x.w, kw, stride, L.pad);
  const H = gy.out, W = gx.out;
  const out = new Float32Array(H * W * O);
  const src = x.d;
  if (kh === 1 && kw === 1 && stride === 1) {
    // Pointwise: most of the work. Each output is a dot product of a pixel's channels and a filter row.
    const I4 = I - (I % 4);
    for (let p = 0; p < H * W; p++) {
      const ib = p * I;
      const ob = p * O;
      for (let oc = 0; oc < O; oc++) {
        const wb = oc * I;
        let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
        let k = 0;
        for (; k < I4; k += 4) {
          s0 += src[ib + k] * w[wb + k];
          s1 += src[ib + k + 1] * w[wb + k + 1];
          s2 += src[ib + k + 2] * w[wb + k + 2];
          s3 += src[ib + k + 3] * w[wb + k + 3];
        }
        for (; k < I; k++) s0 += src[ib + k] * w[wb + k];
        out[ob + oc] = s0 + s1 + s2 + s3 + b[oc];
      }
    }
  } else {
    for (let oy = 0; oy < H; oy++) {
      for (let ox = 0; ox < W; ox++) {
        const ob = (oy * W + ox) * O;
        for (let oc = 0; oc < O; oc++) {
          let s = b[oc];
          for (let ky = 0; ky < kh; ky++) {
            const iy = oy * stride + ky - gy.before;
            if (iy < 0 || iy >= x.h) continue;
            for (let kx = 0; kx < kw; kx++) {
              const ix = ox * stride + kx - gx.before;
              if (ix < 0 || ix >= x.w) continue;
              const ib = (iy * x.w + ix) * I;
              const wb = ((oc * kh + ky) * kw + kx) * I;
              for (let c = 0; c < I; c++) s += src[ib + c] * w[wb + c];
            }
          }
          out[ob + oc] = s;
        }
      }
    }
  }
  activate(out, L.act);
  return { h: H, w: W, c: O, d: out };
}

function depthwise(x: Tensor, L: Extract<Layer, { op: 'dw' }>): Tensor {
  const { c: C, kh, kw, stride, w, b } = L;
  const gy = geometry(x.h, kh, stride, L.pad);
  const gx = geometry(x.w, kw, stride, L.pad);
  const H = gy.out, W = gx.out;
  const out = new Float32Array(H * W * C);
  const src = x.d;
  for (let oy = 0; oy < H; oy++) {
    for (let ox = 0; ox < W; ox++) {
      const ob = (oy * W + ox) * C;
      for (let c = 0; c < C; c++) out[ob + c] = b[c];
      for (let ky = 0; ky < kh; ky++) {
        const iy = oy * stride + ky - gy.before;
        if (iy < 0 || iy >= x.h) continue;
        for (let kx = 0; kx < kw; kx++) {
          const ix = ox * stride + kx - gx.before;
          if (ix < 0 || ix >= x.w) continue;
          const ib = (iy * x.w + ix) * C;
          const tap = ky * kw + kx;
          const per = kh * kw;
          for (let c = 0; c < C; c++) out[ob + c] += src[ib + c] * w[c * per + tap];
        }
      }
    }
  }
  activate(out, L.act);
  return { h: H, w: W, c: C, d: out };
}

function globalPool(x: Tensor): Tensor {
  const out = new Float32Array(x.c);
  const n = x.h * x.w;
  for (let p = 0; p < n; p++) for (let c = 0; c < x.c; c++) out[c] += x.d[p * x.c + c];
  for (let c = 0; c < x.c; c++) out[c] /= n;
  return { h: 1, w: 1, c: x.c, d: out };
}

function softmax(v: Float32Array): Float32Array {
  let max = -Infinity;
  for (const x of v) if (x > max) max = x;
  const out = new Float32Array(v.length);
  let sum = 0;
  for (let k = 0; k < v.length; k++) sum += out[k] = Math.exp(v[k] - max);
  for (let k = 0; k < v.length; k++) out[k] /= sum;
  return out;
}

export function buildNet(spec: ModelSpec, weights: ArrayBuffer): FoodNet {
  const layers: Layer[] = spec.layers.map((L) => {
    if (L.op === 'conv') {
      const [o, kh, kw, i] = L.shape;
      const { w, b } = decode(weights, L, kh * kw * i, spec.weights);
      return { op: 'conv', o, kh, kw, i, stride: L.stride, pad: L.pad, act: L.act, w, b };
    }
    if (L.op === 'dw') {
      const [c, kh, kw] = L.shape;
      const { w, b } = decode(weights, L, kh * kw, spec.weights);
      return { op: 'dw', c, kh, kw, stride: L.stride, pad: L.pad, act: L.act, w, b };
    }
    if (L.pad !== 'valid') throw new Error('Unsupported pooling');
    return { op: 'avgpool', size: L.size };
  });
  const { size, mean, scale } = spec.input;

  return {
    labels: spec.labels,
    size,
    run(pixels, channels) {
      if (pixels.length !== size * size * channels) throw new Error('Wrong image size');
      const d = new Float32Array(size * size * 3);
      for (let p = 0; p < size * size; p++) {
        for (let c = 0; c < 3; c++) d[p * 3 + c] = (pixels[p * channels + c] - mean) * scale;
      }
      let x: Tensor = { h: size, w: size, c: 3, d };
      for (const L of layers) {
        if (L.op === 'conv') x = conv(x, L);
        else if (L.op === 'dw') x = depthwise(x, L);
        else {
          if (x.h !== L.size || x.w !== L.size) throw new Error('Unexpected pooling size');
          x = globalPool(x);
        }
      }
      return softmax(x.d);
    },
  };
}

/** The best guesses, most likely first, leaving out the background class and unnamed labels. */
export function topLabels(net: Pick<FoodNet, 'labels'>, probs: Float32Array, k = 5): { label: string; p: number }[] {
  const idx = Array.from(probs.keys())
    .filter((i) => !net.labels[i].startsWith('__') && !net.labels[i].startsWith('/'))
    .sort((a, b) => probs[b] - probs[a])
    .slice(0, k);
  return idx.map((i) => ({ label: net.labels[i], p: probs[i] }));
}
