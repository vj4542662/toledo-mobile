// Changed from Earshot: ONNX Runtime Web comes out of the extension itself (an extension may not load code from the web).
export * from "onnxruntime-web/webgpu";

// Keep ONNX Runtime's kernels in shared compute passes (see pass_merge.ts). Patches this realm's WebGPU prototypes.
import { installPassMerge } from "./pass_merge.ts";
installPassMerge();
