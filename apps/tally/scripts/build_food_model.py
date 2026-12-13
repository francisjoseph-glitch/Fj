"""
Converts the Google AIY food classifier (food_V1, MobileNet V1, Apache-2.0) from TFLite into
a layer list (model.json) and int8 weights with one scale per output channel (weights.bin),
which src/lib/foodNet.ts runs in the browser without any machine learning library.

Usage: python build_food_model.py MODEL.tflite LABELS.txt OUT_DIR [int8|f16]
Needs: pip install tflite numpy
"""
import json
import sys

import numpy as np
import tflite
from tflite.ActivationFunctionType import ActivationFunctionType
from tflite.BuiltinOperator import BuiltinOperator
from tflite.Conv2DOptions import Conv2DOptions
from tflite.DepthwiseConv2DOptions import DepthwiseConv2DOptions
from tflite.Padding import Padding
from tflite.Pool2DOptions import Pool2DOptions

OPS = {v: k for k, v in BuiltinOperator.__dict__.items() if not k.startswith('_')}
PAD = {Padding.SAME: 'same', Padding.VALID: 'valid'}
ACT = {ActivationFunctionType.NONE: 'none', ActivationFunctionType.RELU6: 'relu6', ActivationFunctionType.RELU: 'relu'}


def tensor(model, graph, idx):
    t = graph.Tensors(idx)
    buf = model.Buffers(t.Buffer()).DataAsNumpy()
    shape = tuple(t.ShapeAsNumpy())
    return np.frombuffer(buf.tobytes(), dtype=np.float32).reshape(shape)


def options(op, cls):
    o = cls()
    t = op.BuiltinOptions()
    o.Init(t.Bytes, t.Pos)
    return o


def main(model_path, labels_path, out_dir):
    raw = open(model_path, 'rb').read()
    model = tflite.Model.GetRootAsModel(raw, 0)
    graph = model.Subgraphs(0)
    layers, chunks, offset = [], [], 0

    def add_weights(w, b):
        """
        Store a filter as int8 with a scale per output channel (axis 0), or as float16 when
        WEIGHTS=f16, and the bias as float32.
        """
        nonlocal offset
        flat = w.reshape(w.shape[0], -1)
        if DTYPE == 'f16':
            q = flat.astype(np.float16)
            scale = np.ones(flat.shape[0], np.float32)
        else:
            scale = np.abs(flat).max(axis=1) / 127.0
            scale[scale == 0] = 1.0
            q = np.clip(np.round(flat / scale[:, None]), -127, 127).astype(np.int8)
        parts = {'q': q.tobytes(), 'scale': scale.astype(np.float32).tobytes(), 'bias': b.astype(np.float32).tobytes()}
        refs = {}
        for name in ('scale', 'bias', 'q'):
            data = parts[name]
            pad = (-offset) % 4
            chunks.append(b'\0' * pad)
            offset += pad
            refs[name] = [offset, len(data)]
            chunks.append(data)
            offset += len(data)
        return refs

    for i in range(graph.OperatorsLength()):
        op = graph.Operators(i)
        code = model.OperatorCodes(op.OpcodeIndex())
        name = OPS.get(max(code.BuiltinCode(), code.DeprecatedBuiltinCode()))
        if name in ('DEQUANTIZE', 'QUANTIZE', 'RESHAPE', 'SOFTMAX'):
            continue
        if name == 'CONV_2D':
            o = options(op, Conv2DOptions)
            w = tensor(model, graph, op.Inputs(1))  # OHWI
            b = tensor(model, graph, op.Inputs(2))
            layers.append({'op': 'conv', 'shape': list(map(int, w.shape)), 'stride': o.StrideH(), 'pad': PAD[o.Padding()],
                           'act': ACT[o.FusedActivationFunction()], **add_weights(w, b)})
        elif name == 'DEPTHWISE_CONV_2D':
            o = options(op, DepthwiseConv2DOptions)
            assert o.DepthMultiplier() == 1
            w = tensor(model, graph, op.Inputs(1))  # 1HWC
            w = np.transpose(w[0], (2, 0, 1))  # C, H, W so the scale is per channel
            b = tensor(model, graph, op.Inputs(2))
            layers.append({'op': 'dw', 'shape': list(map(int, w.shape)), 'stride': o.StrideH(), 'pad': PAD[o.Padding()],
                           'act': ACT[o.FusedActivationFunction()], **add_weights(w, b)})
        elif name == 'AVERAGE_POOL_2D':
            o = options(op, Pool2DOptions)
            layers.append({'op': 'avgpool', 'size': o.FilterHeight(), 'stride': o.StrideH(), 'pad': PAD[o.Padding()]})
        else:
            raise SystemExit(f'Unsupported op {name}')

    labels = open(labels_path, encoding='utf-8').read().splitlines()
    out = {
        'name': 'AIY food classifier V1 (food_V1), converted for Tally',
        'licence': 'Apache-2.0, Google LLC',
        'input': {'size': 192, 'mean': 128, 'scale': 1 / 128},
        'weights': DTYPE,
        'labels': labels,
        'layers': layers,
    }
    assert len(labels) == layers[-1]['shape'][0], (len(labels), layers[-1]['shape'])
    with open(f'{out_dir}/model.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    with open(f'{out_dir}/weights.bin', 'wb') as f:
        f.write(b''.join(chunks))
    print(f'{len(layers)} layers, {len(labels)} labels, {offset / 1e6:.1f} MB of weights')


if __name__ == '__main__':
    DTYPE = sys.argv[4] if len(sys.argv) > 4 else 'int8'
    main(*sys.argv[1:4])
