# Dockerized Setup

This repo contains a full-stack Next.js + FastAPI + onnxruntime setup. Use Docker to run both services with one command.

## Prerequisites
- Docker Desktop (Windows/Mac) or Docker Engine (Linux)

## Quick start

On Windows PowerShell:

```powershell
./start.ps1
```

On macOS/Linux:

```bash
chmod +x ./start.sh
./start.sh
```

It will:
- Build images for the web app and the Python inference server
- Start both containers
- Expose:
  - Web: http://localhost:3000
  - Python: http://localhost:8001

## Environment
- Web container uses `NEXT_PUBLIC_PY_SERVER_URL=http://pyserver:8001` for in-cluster calls.
- Host access is via `http://localhost:8001`.
- Ngrok is disabled in containers; for local dev, set `ENABLE_NGROK=true` and provide `NGROK_AUTHTOKEN` (outside Docker).

## Notes
- The Python container mounts `public/models` read-only to access the ONNX model.
- Adjust `YOLO_*` envs in `docker-compose.yml` as needed.

## Stop and cleanup

```powershell
docker compose down
```
