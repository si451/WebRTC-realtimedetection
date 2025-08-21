FROM python:3.11-slim

WORKDIR /app

# Install system deps for onnxruntime and Pillow
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libjpeg-dev zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

COPY pyserver/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY pyserver /app

ENV YOLO_MODEL_PATH=/app/../public/models/yolo11n.onnx \
    YOLO_INPUT=640 YOLO_CONF=0.5 YOLO_NMS=0.45 YOLO_TOPK=300

EXPOSE 8001

CMD ["python", "server.py"]
