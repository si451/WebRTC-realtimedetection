// Lightweight YOLO (Ultralytics-style) inference with ONNX Runtime Web (WASM)
// Assumes a model like yolov8n.onnx placed under /public/models/yolov8n.onnx

import { InferenceSession, Tensor, env } from 'onnxruntime-web';

export type YoloWasmOptions = {
  modelUrl: string; // e.g. '/models/yolov8n.onnx'
  inputSize: { width: number; height: number }; // e.g. 640x640
  confidenceThreshold: number; // 0..1
  nmsThreshold: number; // 0..1
};

export type YoloDetection = {
  bbox: [number, number, number, number]; // [x,y,w,h] relative (0..1)
  classId: number;
  className: string;
  confidence: number;
};

// COCO80 class names
export const COCO_CLASSES = [
  'person','bicycle','car','motorcycle','airplane','bus','train','truck','boat','traffic light','fire hydrant','stop sign','parking meter','bench','bird','cat','dog','horse','sheep','cow','elephant','bear','zebra','giraffe','backpack','umbrella','handbag','tie','suitcase','frisbee','skis','snowboard','sports ball','kite','baseball bat','baseball glove','skateboard','surfboard','tennis racket','bottle','wine glass','cup','fork','knife','spoon','bowl','banana','apple','sandwich','orange','broccoli','carrot','hot dog','pizza','donut','cake','chair','couch','potted plant','bed','dining table','toilet','tv','laptop','mouse','remote','keyboard','cell phone','microwave','oven','toaster','sink','refrigerator','book','clock','vase','scissors','teddy bear','hair drier','toothbrush'
];

export class YoloWasm {
  private session: InferenceSession | null = null;
  private opts: YoloWasmOptions;

  constructor(opts: YoloWasmOptions) {
    this.opts = opts;
  }

  async load() {
    if (this.session) return;
  env.wasm.numThreads = Math.max(2, navigator.hardwareConcurrency || 2);
  env.wasm.simd = true;
  this.session = await InferenceSession.create(this.opts.modelUrl, {
      executionProviders: ['wasm']
    });
  }

  // Preprocess: draw video frame to canvas and normalize to float32 CHW
  preprocess(video: HTMLVideoElement): { tensor: Tensor, scale: {sx:number, sy:number} } {
    const { width: inW, height: inH } = this.opts.inputSize;
    const canvas = document.createElement('canvas');
    canvas.width = inW;
    canvas.height = inH;
    const ctx = canvas.getContext('2d')!;

    // Letterbox resize to preserve aspect ratio
    const vidW = video.videoWidth;
    const vidH = video.videoHeight;
    const r = Math.min(inW / vidW, inH / vidH);
    const newW = Math.round(vidW * r);
    const newH = Math.round(vidH * r);
    const dx = Math.floor((inW - newW) / 2);
    const dy = Math.floor((inH - newH) / 2);

    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, inW, inH);
    ctx.drawImage(video, 0, 0, vidW, vidH, dx, dy, newW, newH);

    const imgData = ctx.getImageData(0, 0, inW, inH);
    const { data } = imgData;
    // Convert to CHW float32 normalized 0..1
    const chw = new Float32Array(3 * inW * inH);
    let p = 0; let cR = 0; let cG = inW * inH; let cB = 2 * inW * inH;
    for (let i = 0; i < data.length; i += 4) {
      const r8 = data[i] / 255;
      const g8 = data[i + 1] / 255;
      const b8 = data[i + 2] / 255;
      chw[cR++] = r8;
      chw[cG++] = g8;
      chw[cB++] = b8;
      p++;
    }
  const tensor = new Tensor('float32', chw, [1, 3, inH, inW]);
    return { tensor, scale: { sx: r, sy: r } };
  }

  // Postprocess YOLO outputs -> detections
  postprocess(output: Tensor, scale: {sx:number, sy:number}, inputSize:{width:number,height:number}, origSize:{width:number,height:number}): YoloDetection[] {
    const arr = output.data as Float32Array;
    const shape = output.dims; // e.g., [1, 84, 8400] or [1, 8400, 85]

    const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

    const numClasses = COCO_CLASSES.length;
    const inW = this.opts.inputSize.width;
    const inH = this.opts.inputSize.height;
    const r = scale.sx; // letterbox scale (same for x/y)
    const newW = Math.round(origSize.width * r);
    const newH = Math.round(origSize.height * r);
    const dx = (inW - newW) / 2;
    const dy = (inH - newH) / 2;

    const preNms: YoloDetection[] = [];

    if (shape.length === 3 && shape[1] === 84) {
      // Layout: [1, 84, N] -> 4 box + 80 class logits
      const N = shape[2];
      for (let i = 0; i < N; i++) {
        const cx = arr[0 * N + i];
        const cy = arr[1 * N + i];
        const w  = arr[2 * N + i];
        const h  = arr[3 * N + i];

        // Best class via sigmoid
        let bestConf = 0;
        let bestCls = -1;
        for (let c = 0; c < numClasses; c++) {
          const logit = arr[(4 + c) * N + i];
          const clsProb = sigmoid(logit);
          if (clsProb > bestConf) { bestConf = clsProb; bestCls = c; }
        }
        if (bestConf < this.opts.confidenceThreshold || bestCls < 0) continue;

        // Convert to original image coords, undo letterbox
        const x = (cx - w / 2 - dx) / r;
        const y = (cy - h / 2 - dy) / r;
        const bw = w / r;
        const bh = h / r;

        const nx = Math.max(0, Math.min(1, x / origSize.width));
        const ny = Math.max(0, Math.min(1, y / origSize.height));
        const nw = Math.max(0, Math.min(1, bw / origSize.width));
        const nh = Math.max(0, Math.min(1, bh / origSize.height));

        preNms.push({
          bbox: [nx, ny, nw, nh],
          classId: bestCls,
          className: COCO_CLASSES[bestCls] || `cls${bestCls}`,
          confidence: bestConf,
        });
      }
    } else if (shape.length === 3 && shape[1] >= 1 && shape[2] >= 6) {
      // Layout: [1, N, C] with C>=6 (xywh + obj + classes)
      const N = shape[1];
      const C = shape[2];
      for (let i = 0; i < N; i++) {
        const base = i * C;
        const cx = arr[base + 0];
        const cy = arr[base + 1];
        const w  = arr[base + 2];
        const h  = arr[base + 3];
        const obj = sigmoid(arr[base + 4]);

        let bestConf = 0;
        let bestCls = -1;
        const maxClasses = Math.min(numClasses, Math.max(0, C - 5));
        for (let c = 0; c < maxClasses; c++) {
          const clsProb = sigmoid(arr[base + 5 + c]);
          const conf = obj * clsProb;
          if (conf > bestConf) { bestConf = conf; bestCls = c; }
        }
        if (bestConf < this.opts.confidenceThreshold || bestCls < 0) continue;

        const x = (cx - w / 2 - dx) / r;
        const y = (cy - h / 2 - dy) / r;
        const bw = w / r;
        const bh = h / r;

        const nx = Math.max(0, Math.min(1, x / origSize.width));
        const ny = Math.max(0, Math.min(1, y / origSize.height));
        const nw = Math.max(0, Math.min(1, bw / origSize.width));
        const nh = Math.max(0, Math.min(1, bh / origSize.height));

        preNms.push({
          bbox: [nx, ny, nw, nh],
          classId: bestCls,
          className: COCO_CLASSES[bestCls] || `cls${bestCls}`,
          confidence: bestConf,
        });
      }
    } else {
      console.warn('Unexpected YOLO output shape', shape);
      return [];
    }

    // Optional: keep only top-K before NMS for speed
    const topK = 300;
    preNms.sort((a,b)=> b.confidence - a.confidence);
    const trimmed = preNms.slice(0, topK);

  const out = this.nms(trimmed, this.opts.nmsThreshold);
  // Cap final detections to 5
  return out.slice(0, 5);
  }

  // Simple IoU-based NMS
  nms(dets: YoloDetection[], iouThresh: number): YoloDetection[] {
    dets.sort((a,b)=> b.confidence - a.confidence);
    const kept: YoloDetection[] = [];

    const iou = (a: YoloDetection, b: YoloDetection) => {
      const [ax, ay, aw, ah] = a.bbox;
      const [bx, by, bw, bh] = b.bbox;
      const x1 = Math.max(ax, bx);
      const y1 = Math.max(ay, by);
      const x2 = Math.min(ax + aw, bx + bw);
      const y2 = Math.min(ay + ah, by + bh);
      const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
      const ua = aw * ah + bw * bh - inter + 1e-9;
      return inter / ua;
    };

    for (const d of dets) {
      let keep = true;
      for (const k of kept) {
        if (iou(d,k) > iouThresh) { keep = false; break; }
      }
      if (keep) kept.push(d);
    }
    return kept;
  }

  async infer(video: HTMLVideoElement): Promise<YoloDetection[]> {
    if (!this.session) throw new Error('Model not loaded');
    const { tensor, scale } = this.preprocess(video);
  const inFeeds = {} as Record<string, Tensor>;
    const inputName = this.session.inputNames[0];
    inFeeds[inputName] = tensor;
    const out = await this.session.run(inFeeds);
    const outputName = this.session.outputNames[0];
    const output = out[outputName];
    const dets = this.postprocess(
      output,
      scale,
      this.opts.inputSize,
      { width: video.videoWidth, height: video.videoHeight }
    );
    return dets;
  }
}
