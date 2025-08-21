import io
import os
import time
from typing import List, Optional

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image

MODEL_PATH = os.environ.get("YOLO_MODEL_PATH", os.path.join(os.path.dirname(__file__), "..", "public", "models", "yolo11n.onnx"))
INPUT_SIZE = int(os.environ.get("YOLO_INPUT", "640"))
CONF_TH = float(os.environ.get("YOLO_CONF", "0.5"))
NMS_TH = float(os.environ.get("YOLO_NMS", "0.45"))
TOPK = int(os.environ.get("YOLO_TOPK", "300"))

COCO_CLASSES = [
    'person','bicycle','car','motorcycle','airplane','bus','train','truck','boat','traffic light','fire hydrant','stop sign','parking meter','bench','bird','cat','dog','horse','sheep','cow','elephant','bear','zebra','giraffe','backpack','umbrella','handbag','tie','suitcase','frisbee','skis','snowboard','sports ball','kite','baseball bat','baseball glove','skateboard','surfboard','tennis racket','bottle','wine glass','cup','fork','knife','spoon','bowl','banana','apple','sandwich','orange','broccoli','carrot','hot dog','pizza','donut','cake','chair','couch','potted plant','bed','dining table','toilet','tv','laptop','mouse','remote','keyboard','cell phone','microwave','oven','toaster','sink','refrigerator','book','clock','vase','scissors','teddy bear','hair drier','toothbrush'
]

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

session: Optional[ort.InferenceSession] = None
input_name: Optional[str] = None
output_name: Optional[str] = None


def load_model():
    global session, input_name, output_name
    if session is not None:
        return
    providers = ["CPUExecutionProvider"]
    session = ort.InferenceSession(MODEL_PATH, providers=providers)
    input_name = session.get_inputs()[0].name
    output_name = session.get_outputs()[0].name


def letterbox(im: Image.Image, new_size=(INPUT_SIZE, INPUT_SIZE)):
    im = im.convert("RGB")
    w0, h0 = im.size
    r = min(new_size[0] / w0, new_size[1] / h0)
    nw, nh = int(w0 * r), int(h0 * r)
    pad = (new_size[0] - nw) // 2, (new_size[1] - nh) // 2
    bg = Image.new("RGB", new_size, (0, 0, 0))
    # Use modern Pillow enum for type-checkers
    im_resized = im.resize((nw, nh), Image.Resampling.BILINEAR)
    bg.paste(im_resized, pad)
    return bg, r, pad


def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))


def nms(boxes, scores, iou_th=0.45):
    if len(boxes) == 0:
        return []
    boxes = np.array(boxes)
    scores = np.array(scores)
    x1 = boxes[:, 0]
    y1 = boxes[:, 1]
    x2 = boxes[:, 2]
    y2 = boxes[:, 3]

    areas = (x2 - x1) * (y2 - y1)
    order = scores.argsort()[::-1]

    keep = []
    while order.size > 0:
        i = order[0]
        keep.append(i)
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])

        w = np.maximum(0.0, xx2 - xx1)
        h = np.maximum(0.0, yy2 - yy1)
        inter = w * h
        iou = inter / (areas[i] + areas[order[1:]] - inter + 1e-9)

        inds = np.where(iou <= iou_th)[0]
        order = order[inds + 1]
    return keep


class Detection(BaseModel):
    class_name: str
    confidence: float
    bbox: List[float]  # [x, y, w, h] in relative 0..1


class InferenceResponse(BaseModel):
    detections: List[Detection]
    processing_ms: float


@app.on_event("startup")
async def startup():
    load_model()


@app.get("/health")
async def health():
    load_model()
    return {"status": "ok", "model": os.path.basename(MODEL_PATH)}


@app.post("/infer", response_model=InferenceResponse)
async def infer(
    image: UploadFile = File(...),
    width: Optional[int] = Form(None),
    height: Optional[int] = Form(None),
    conf_th: float = Form(CONF_TH),
    nms_th: float = Form(NMS_TH),
):
    load_model()
    content = await image.read()
    im = Image.open(io.BytesIO(content))
    orig_w, orig_h = im.size

    # Letterbox
    lb, r, (dx, dy) = letterbox(im, (INPUT_SIZE, INPUT_SIZE))
    arr = np.asarray(lb).astype(np.float32) / 255.0
    chw = arr.transpose(2,0,1)
    inp = np.expand_dims(chw, 0)

    t0 = time.time()
    # Assure type-checker session and names are set
    assert session is not None and input_name is not None and output_name is not None
    out = session.run([output_name], {input_name: inp})[0]
    t1 = time.time()

    dets = []
    boxes = []
    scores = []
    classes = []

    if out.ndim == 3 and out.shape[1] == 84:
        # [1,84,N]
        N = out.shape[2]
        for i in range(N):
            cx, cy, w, h = out[0, 0:4, i]
            cls_logits = out[0, 4:, i]
            cls_probs = sigmoid(cls_logits)
            cls_id = int(np.argmax(cls_probs))
            conf = float(cls_probs[cls_id])
            if conf < conf_th:
                continue
            x = (cx - w/2 - dx) / r
            y = (cy - h/2 - dy) / r
            bw = w / r
            bh = h / r
            x1 = max(0.0, x)
            y1 = max(0.0, y)
            x2 = min(float(orig_w), x + bw)
            y2 = min(float(orig_h), y + bh)
            boxes.append([x1, y1, x2, y2])
            scores.append(conf)
            classes.append(cls_id)
    elif out.ndim == 3 and out.shape[1] >= 1 and out.shape[2] >= 6:
        # [1,N,C] -> xywh + obj + classes
        N, C = out.shape[1], out.shape[2]
        for i in range(N):
            row = out[0, i, :]
            cx, cy, w, h = row[0:4]
            obj = float(sigmoid(row[4]))
            cls_logits = row[5:]
            cls_probs = sigmoid(cls_logits)
            cls_id = int(np.argmax(cls_probs))
            conf = obj * float(cls_probs[cls_id])
            if conf < conf_th:
                continue
            x = (cx - w/2 - dx) / r
            y = (cy - h/2 - dy) / r
            bw = w / r
            bh = h / r
            x1 = max(0.0, x)
            y1 = max(0.0, y)
            x2 = min(float(orig_w), x + bw)
            y2 = min(float(orig_h), y + bh)
            boxes.append([x1, y1, x2, y2])
            scores.append(conf)
            classes.append(cls_id)
    else:
        return {"detections": [], "processing_ms": (t1 - t0) * 1000.0}

    # Pre-NMS topK
    if len(scores) > TOPK:
        idx = np.argsort(scores)[-TOPK:]
        boxes = [boxes[i] for i in idx]
        scores = [scores[i] for i in idx]
        classes = [classes[i] for i in idx]

    keep = nms(boxes, scores, nms_th)
    # Sort kept indices by score descending and take top 5
    keep_sorted = sorted(keep, key=lambda i: scores[i], reverse=True)[:5]
    for i in keep_sorted:
        x1, y1, x2, y2 = boxes[i]
        w = max(0.0, x2 - x1)
        h = max(0.0, y2 - y1)
        dets.append({
            "class_name": COCO_CLASSES[classes[i]] if 0 <= classes[i] < len(COCO_CLASSES) else f"cls{classes[i]}",
            "confidence": max(0.0, min(1.0, float(scores[i]))),
            "bbox": [x1 / orig_w, y1 / orig_h, w / orig_w, h / orig_h],
        })

    return {"detections": dets, "processing_ms": (t1 - t0) * 1000.0}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="0.0.0.0", port=8001, reload=True)
