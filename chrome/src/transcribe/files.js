/* The speech model: which files, where they are, and what they must look like when they arrive.
   Cohere Transcribe 2.0 Nano (Apache 2.0) in 4 bits, from huggingface.co. The address names one exact version of the
   files, and every file is checked against its hash before it is used. */
export const MODEL = {
  id: 'nano-9cc0018',
  base: 'https://huggingface.co/rjwittams/cohere-transcribe-2-nano-onnx-q4/resolve/9cc0018099d977756fb517f2f03c118a7661b661/',
  files: {
    'encoder-fp16.onnx': [728663, '6cedf12c12bf5105f14f8ce2c8147cb3b3ea50bd3279c280c15daea279fe8a70'],
    'encoder-fp16.onnx.data': [213176832, 'cf98a431871280f6ebd481d92f6f43577186950a5318e548567c0dea9f36152b'],
    'encoder.onnx': [863923, '54c4b2730e5ab9d4aa07fe8fe5f2c12d6119be672cfe2fab8a3dab5e4caff162'],
    'encoder.onnx.data': [237529088, 'e16816f27c11cfb0eb1f18ea5b74cf679a46cbea73710607368637e0b7ef63ff'],
    'decoder.bin': [57731072, '909d47e667bac64b44c83d1887e96268ba014047ecc380a61a2c54d7bfd9af8e'],
    'decoder.json': [10956, '623bc25cd666b8bd020b1b03bbbe975e0f33a4114e2949b163dbd31993d9bc1c'],
    'decoder.onnx': [36711, 'f08f34ae80458cd74e5a5eae16947b8eeb0f3a569c5df50ce80955e72d35748e'],
    'decoder.onnx.data': [54906880, '2de24f541f534126dbda64d8d4eb2aa6dac2bcd8f210143736a7383e36d5405e'],
    'align.onnx': [15483, '2be60a14bd99635ffe2747a1b422b4815611f1b9021bff1f1773c012c11456b6'],
    'align.onnx.data': [14466240, '72c6b215cb68da8d49a6c5446f37ce387f2da3aeb4f30f0546e72d14eba4407a'],
  },
};
const own = (f) => [f, f + '.data'];
/** the files one kind of computer needs: a graphics chip that can count in 16 bits, any other graphics chip, or none */
export const needs = (gpu, f16) => [...own(f16 ? 'encoder-fp16.onnx' : 'encoder.onnx'), ...(gpu ? ['decoder.json', 'decoder.bin'] : own('decoder.onnx')), ...own('align.onnx')];
export const bytes = (names) => names.reduce((n, f) => n + MODEL.files[f][0], 0);
