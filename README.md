# WebRTC-realtimedetection

> Stream from a mobile camera to your desktop via WebRTC and run YOLO detections (WASM or Python server). Includes real-time metrics, benchmarks, and optional public access via ngrok.

## Tech stack
- Next.js 15, React 19, TypeScript, Tailwind CSS 4
- WebRTC (peer connection, stats), Recharts (metrics graphs)
- YOLO in two modes: onnxruntime-web (WASM) and FastAPI + onnxruntime (Python)
- Custom Node server (`server.js`) for Next.js, ngrok, and `/pyapi` proxy
- Docker single-container dev image (Node + Python)

## Folder structure
```
assigment/
├─ src/                       # App code (Next.js App Router)
│  ├─ app/
│  │  ├─ mobile/             # Mobile capture page
│  │  ├─ components/         # Client UI components
│  │  └─ api/                # Route handlers (signaling etc.)
│  ├─ components/ui/         # UI & WebRTC widgets, metrics dashboard
│  ├─ hooks/                 # Custom hooks
│  └─ lib/                   # webrtc context/logic, utils, types
├─ public/models/            # ONNX models (e.g., yolo11n.onnx)
├─ pyserver/                 # FastAPI inference server
│  ├─ server.py
│  └─ requirements.txt
├─ server.js                 # Next custom server + ngrok + /pyapi proxy
├─ Dockerfile                # Single container (Node + Python)
├─ docker-compose.yml        # One service: web (exposes 3000, 8001)
├─ start.ps1 / start.sh      # Build and run with one command
├─ tsconfig.json             # Path aliases, TS config
└─ package.json              # Scripts and deps
```

## Prerequisites
- Node.js 20+
- Python 3.11+ (for local FastAPI)
- Docker Desktop (optional, if using Docker)
- ngrok account/token (optional, for public URL)
- A modern browser with WebRTC

## Local development (no Docker)
1) Install Node deps
```powershell
npm install
```
2) Install Python deps (one-time)
```powershell
npm run dev:py:install
```
3) Start both servers (Node + FastAPI)
```powershell
npm run dev:all
```
4) Open http://localhost:3000
- Desktop dashboard at /
- Mobile capture at /mobile

Optional: start with ngrok (prints a public URL in logs)
```powershell
$env:ENABLE_NGROK='true'; $env:NGROK_AUTHTOKEN='<your-token>'
npm run dev:all
```

## Docker (one command)
1) Ensure Docker Desktop is running
2) In PowerShell (Windows):
```powershell
$env:NGROK_AUTHTOKEN='<your-token>'
./start.ps1
```
     On macOS/Linux:
```bash
NGROK_AUTHTOKEN="<your-token>" ./start.sh
```
What happens:
- Builds the image, starts a single container (Next.js + FastAPI)
- Exposes http://localhost:3000 (web) and http://localhost:8001 (Python)
- If token provided, start.ps1/start.sh polls /api/ngrok-url and prints:
    - Ngrok tunnel: https://<random>.ngrok-free.app
    - Mobile URL: https://<random>.ngrok-free.app/mobile

Stop:
```powershell
docker compose down
```

## Environment variables
- ENABLE_NGROK=true to enable tunnel (server reads NGROK_AUTHTOKEN)
- NGROK_AUTHTOKEN=... your token
- PORT=3000 (Node server port)
- PY_BASE_URL=http://127.0.0.1:8001 (Node→Python proxy target)
- NEXT_PUBLIC_PY_SERVER_URL=http://127.0.0.1:8001 (client fetches)
- YOLO_* (Python server): YOLO_MODEL_PATH, YOLO_INPUT, YOLO_CONF, YOLO_NMS, YOLO_TOPK

## How it works (quick tour)
- Global WebRTC provider keeps the connection alive across routes.
- Metrics dashboard pulls RTCPeerConnection stats; charts persist to localStorage per session.
- Benchmark runner samples stats over time and computes averages/p95.
- YOLO detections are limited to top-5 both in WASM and server mode.
- Node server proxies /pyapi/* → FastAPI and exposes /api/ngrok-url with the active tunnel.

## Troubleshooting
- Docker engine not running: start Docker Desktop, then re-run start script.
- Ngrok link not printed: ensure ENABLE_NGROK=true (local) or NGROK_AUTHTOKEN is set before start; check `docker compose logs -f web`.
- Port already in use: stop other apps on 3000/8001 or edit docker-compose.yml ports.
- Python deps locally: run `npm run dev:py:install` once.

## License
[Your License Here]

## Contributing
- PRs welcome. Please include a short description and test steps.
