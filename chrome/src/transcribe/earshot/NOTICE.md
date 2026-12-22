# Earshot (partial copy)

These files come from [Earshot](https://github.com/rjwittams/earshot) by rjwittams, commit
`1bbe47eaa50618d6bcc0599a164a4c35a00ba17f` (14 December 2026), under the Apache License 2.0 (see `LICENSE`).

Unchanged: `features.ts`, `tokenizer.ts`, `align.ts`, `guard.ts`, `gpu_decoder.ts`, `pass_merge.ts`, `ortlock.ts`,
`types.ts` and everything in `assets/`.

Changed:
- `asr.ts`: only the part that turns one piece of sound into words. Loading the model, storing it and cutting up long
  recordings happens in `../model.js`, `../sound.js` and `../work.js`.
- `ort.ts`: takes ONNX Runtime Web from the extension instead of from a CDN.

The speech model is [Cohere Transcribe 2.0 Nano](https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano) by Cohere
Labs (Apache License 2.0), in the 4-bit form made for Earshot. It is not part of this repository; the extension fetches
it once (`../files.js`).
