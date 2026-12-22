// Cohere Transcribe 2 Nano in the browser with onnxruntime-web.
// Changed from Earshot: the model files are handed in (model.js fetches and checks them), and long recordings are cut and
// queued by work.js, so loading, storage and the splitting of long audio are gone from this file.
import * as ort from "./ort.ts";
import { logMel } from "./features.ts";
import { Tokenizer } from "./tokenizer.ts";
import { CtcTokenizer, alignmentTargets, ctcFrames, timeWords } from "./align.ts";
import { GpuDecoder } from "./gpu_decoder.ts";
import { exclusive } from "./ortlock.ts";
import { skipClears } from "./pass_merge.ts";
import { trimTail, TRIM_BAR } from "./guard.ts";
import type { ChunkResult, ChunkTranscriber, TranscribeOptions } from "./types.ts";

export type Device = "webgpu" | "wasm";
/** Where the decoder runs: an ONNX Runtime session on a device, or the custom WebGPU decoder. */
export type DecoderDevice = Device | "custom";

const DECODER_START = 13764; // "▁"
const EOS = 3;
const MAX_LENGTH = 512;
const MAX_LAYERS = 32; // only for naming the cache outputs to keep on the GPU; real sizes come from cross_k

/** The model's files by name, and the small files that come with the program. */
export interface OpenOptions {
  device: Device;
  /** "encoder-fp16.onnx" or "encoder.onnx" */
  encoder: string;
  /** a model file's bytes; each is asked for once and not kept */
  file: (name: string) => Promise<Uint8Array<ArrayBuffer>>;
  mel: ArrayBuffer;
  tokenizer: ConstructorParameters<typeof Tokenizer>[0];
  ctcTokenizer: ConstructorParameters<typeof CtcTokenizer>[0];
}

/** Milliseconds per stage of one chunk (and its token count). */
export type ChunkTiming = { features: number; encoder: number; decoder: number; tokens: number; align?: number };

export interface ChunkOptions extends TranscribeOptions {
  /** called with the text so far as tokens arrive */
  onToken?: (text: string) => void;
}

export interface TranscriberResult extends ChunkResult {
  tokens: number[];
  timing: ChunkTiming;
  alignmentError?: string | null;
  /** the decoder ran to its length limit without ending the text */
  capped?: boolean;
  /** the decoder stopped early, stuck repeating itself (the repeats dropped) */
  looped?: boolean;
}

/** What transcribeChunkNow hands finish(). */
interface FinishInputs {
  frames: number;
  feats: ort.Tensor;
  enc: ort.InferenceSession.ReturnType;
  timestamps: boolean;
  language: string | null;
}

export class Transcriber implements ChunkTranscriber {
  /** whether the last decode ran to the length limit, or stopped on a loop */
  capped = false;
  looped = false;
  /** where the encoder (and alignment) run */
  device!: Device;
  decoderDevice!: DecoderDevice;
  mel!: Float32Array;
  tokenizer!: Tokenizer;
  ctcTokenizer!: CtcTokenizer;
  encoder!: ort.InferenceSession;
  decoder?: ort.InferenceSession;
  align!: ort.InferenceSession;
  gpuDecoder?: GpuDecoder;

  static async open({ device, encoder, file, mel, tokenizer, ctcTokenizer }: OpenOptions): Promise<Transcriber> {
    const t = new Transcriber();
    t.device = device;
    t.mel = new Float32Array(mel);
    t.tokenizer = new Tokenizer(tokenizer);
    t.ctcTokenizer = new CtcTokenizer(ctcTokenizer);
    // weights live next to each graph in "<name>.data": ONNX Runtime uploads them straight to the GPU instead of
    // copying them through its WebAssembly heap, which never shrinks
    const session = async (f: string, o: ort.InferenceSession.SessionOptions) => {
      const graph = await file(f), data = await file(`${f}.data`);
      return exclusive(() => ort.InferenceSession.create(graph, { ...o, externalData: [{ path: `${f}.data`, data }] }));
    };
    const opts = (dev: string, outs: string[]): ort.InferenceSession.SessionOptions => ({
      executionProviders: [dev],
      logSeverityLevel: 3, // errors only: the graphs carry harmless unused-initializer warnings
      graphOptimizationLevel: "all",
      ...(dev === "webgpu" && outs.length ? { preferredOutputLocation: Object.fromEntries(outs.map((o) => [o, "gpu-buffer" as const])) } : {}),
    });
    t.encoder = await session(encoder, opts(device, ["cross_k", "cross_v", "h_ts", "h_wb"]));
    if (device === "webgpu") {
      t.decoderDevice = "custom";
      const meta = JSON.parse(new TextDecoder().decode(await file("decoder.json")));
      t.gpuDecoder = await GpuDecoder.create(await ort.env.webgpu.device, meta, (await file("decoder.bin")).buffer, MAX_LENGTH);
    } else {
      t.decoderDevice = "wasm";
      const kvOuts = ["present_k", "present_v", ...[...Array(MAX_LAYERS).keys()].flatMap((i) => [`present_k_${i}`, `present_v_${i}`])];
      t.decoder = await session("decoder.onnx", opts("wasm", kvOuts));
    }
    t.align = await session("align.onnx", opts(device, []));
    return t;
  }

  /** Gives the memory back. */
  async close(): Promise<void> {
    for (const s of [this.encoder, this.decoder, this.align]) await s?.release().catch(() => {});
  }

  prompt(language: string | null | undefined, mode: string): number[] {
    const tk = this.tokenizer;
    return [
      DECODER_START,
      tk.id("<|startofcontext|>"),
      tk.id("<|startoftranscript|>"),
      tk.id("<|pnc|>"),
      tk.id(`<|${mode}|>`),
      // without a language the slot is left open: the model fills it in with the language it hears, then the words
      // (it names the language right on all 28 of its own FLEURS test clips; <|unklang|> gave the same words but no
      // language)
      ...(language ? [tk.id(`<|${language}|>`)] : []),
    ];
  }

  /** The language a decode starts with when the prompt left it open, and the tokens after it. */
  heard(out: number[]): [string | null, number[]] {
    const m = out.length ? /^<\|([a-z]{2,3})\|>$/.exec(this.tokenizer.vocab[out[0]] ?? "") : null;
    return m && this.tokenizer.special.has(out[0]) ? [m[1], out.slice(1)] : [null, out];
  }

  /**
   * Transcribe one ≤35 s chunk. onToken(textSoFar) is called as tokens arrive. With timestamps, the result
   * also has words: [{ text, start, end }] in seconds from the chunk's start.
   */
  transcribeChunk(audio: Float32Array, opts?: ChunkOptions): Promise<TranscriberResult> { return exclusive(() => this.transcribeChunkNow(audio, opts)); }
  async transcribeChunkNow(audio: Float32Array, { language = null, mode = "verbatim", onToken, timestamps = false }: ChunkOptions = {}): Promise<TranscriberResult> {
    const timing: ChunkTiming = { features: 0, encoder: 0, decoder: 0, tokens: 0 };
    let t0 = performance.now();
    const { data, frames } = logMel(audio, this.mel);
    timing.features = performance.now() - t0;

    t0 = performance.now();
    const feats = new ort.Tensor("float32", data, [1, frames, 128]);
    const names = ["cross_k", "cross_v", ...(timestamps ? ["h_ts", "h_wb"] : [])];
    const enc = await (this.device === "webgpu" ? skipClears(() => this.encoder.run({ features: feats }, names)) : this.encoder.run({ features: feats }, names));
    const crossK = enc.cross_k, crossV = enc.cross_v;
    // run() returns once the GPU work is queued; wait for it so the encoder's time isn't billed to the decoder
    if (this.device === "webgpu") await (await ort.env.webgpu.device).queue.onSubmittedWorkDone();
    timing.encoder = performance.now() - t0;

    t0 = performance.now();
    const prompt = this.prompt(language, mode);
    if (this.gpuDecoder) {
      let out: number[];
      try {
        this.gpuDecoder.setCross(crossK.gpuBuffer, crossV.gpuBuffer, crossK.dims[2]);
        out = await this.gpuDecoder.decode(prompt, { eos: EOS, maxLength: MAX_LENGTH, onToken: (o) => onToken?.(this.tokenizer.decode(o)) });
      } finally {
        crossK.dispose?.(); crossV.dispose?.();
      }
      this.looped = this.gpuDecoder.looped;
      this.capped = !this.looped && prompt.length + out.length >= Math.min(MAX_LENGTH, this.gpuDecoder.maxp) - 1;
      return this.finish(out, timing, t0, { frames, feats, enc, timestamps, language });
    }
    // fused decoder (build_decoder.py): per-layer caches, sequence lengths passed in
    const decoder = this.decoder!; // loaded whenever the custom decoder isn't used
    const fused = decoder.inputNames.includes("past_k_0");
    // cache sizes from the decoder's own input shapes: past_k_<i> [1, kv heads, past, head dim] (fused) or
    // past_k [layers, kv heads, past, head dim] (traced); cross_k gives the layer count
    const meta = (n: string) => {
      const m = decoder.inputMetadata?.find?.((m) => m.name === n);
      // the head counts and sizes are fixed numbers; only the sequence dims are symbolic
      return m?.isTensor ? (m.shape as readonly number[]) : undefined;
    };
    const LAYERS = crossK.dims[0];
    const [, KV_HEADS = 4, , HEAD_DIM = 128] = meta(fused ? "past_k_0" : "past_k") || [];
    const empty = (shape: number[]) => new ort.Tensor("float32", new Float32Array(0), shape);
    let cache: Record<string, ort.Tensor> = fused
      ? Object.fromEntries([...Array(LAYERS).keys()].flatMap((i) => [[`past_k_${i}`, empty([1, KV_HEADS, 0, HEAD_DIM])], [`past_v_${i}`, empty([1, KV_HEADS, 0, HEAD_DIM])]]))
      : { past_k: empty([LAYERS, KV_HEADS, 0, HEAD_DIM]), past_v: empty([LAYERS, KV_HEADS, 0, HEAD_DIM]) };
    let ids = prompt;
    let past = 0;
    this.looped = false;
    const out: number[] = [];
    try {
      while (prompt.length + out.length < MAX_LENGTH) {
        const feed: Record<string, ort.Tensor> = {
          input_ids: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]),
          cross_k: crossK, cross_v: crossV, ...cache,
        };
        if (fused) {
          feed.seqlens_k = new ort.Tensor("int32", Int32Array.of(past + ids.length - 1), [1]);
          feed.total_seq_len = new ort.Tensor("int32", Int32Array.of(past + ids.length), []);
        }
        const r = await decoder.run(feed);
        past += ids.length;
        for (const t of Object.values(cache)) t.dispose?.();
        cache = Object.fromEntries(Object.keys(cache).map((k) => [k, r[k.replace("past", "present")]]));
        const logits = r.logits.data as Float32Array; // float32 logits on the CPU
        let best = 0;
        for (let i = 1; i < logits.length; i++) if (logits[i] > logits[best]) best = i;
        r.logits.dispose?.();
        if (best === EOS) break;
        out.push(best);
        if (out.length % 8 === 0 && trimTail(out)) { this.looped = true; break; }
        ids = [best];
        onToken?.(this.tokenizer.decode(out));
      }
    } finally {
      for (const t of Object.values(cache)) t.dispose?.();
      crossK.dispose?.(); crossV.dispose?.();
    }
    this.capped = !this.looped && prompt.length + out.length >= MAX_LENGTH;
    return this.finish(out, timing, t0, { frames, feats, enc, timestamps, language });
  }

  /** Text, timings and (optionally) word timestamps for decoded tokens. */
  async finish(all: number[], timing: ChunkTiming, t0: number, { frames, feats, enc, timestamps, language }: FinishInputs): Promise<TranscriberResult> {
    timing.decoder = performance.now() - t0;
    timing.tokens = all.length;
    if (this.capped) trimTail(all, TRIM_BAR); // ran to the limit: a repeating tail is dropped
    const [heard, out] = language ? [null, all] : this.heard(all);
    language = language ?? heard;
    const text = this.tokenizer.decode(out).trim();
    const result: TranscriberResult = { text, tokens: out, timing, language: language ?? undefined, capped: this.capped, looped: this.looped };
    if (timestamps) {
      const ta = performance.now();
      try {
        const targets = alignmentTargets(text, out, language, this.tokenizer, this.ctcTokenizer);
        if (targets.labels.length) {
          const r = await this.align.run({
            h_ts: enc.h_ts, h_wb: enc.h_wb, features: feats,
            labels: new ort.Tensor("int64", BigInt64Array.from(targets.labels, BigInt), [targets.labels.length]),
          });
          const S = ctcFrames(frames);
          // both outputs are float32 (read back from the GPU when they live there)
          const ctc = r.ctc.data instanceof Float32Array ? r.ctc.data : (await r.ctc.getData()) as Float32Array;
          const boundary = r.boundary.data instanceof Float32Array ? r.boundary.data : (await r.boundary.getData()) as Float32Array;
          const timed = timeWords(targets, ctc, S, boundary, frames);
          result.words = timed.words;
          result.alignmentError = timed.error;
        } else result.words = [];
      } finally {
        enc.h_ts.dispose?.(); enc.h_wb.dispose?.();
      }
      timing.align = performance.now() - ta;
    }
    return result;
  }
}
