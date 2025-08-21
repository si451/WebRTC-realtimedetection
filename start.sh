#!/usr/bin/env bash
set -euo pipefail

# Build and start the stack
DOCKER_BUILDKIT=1 docker compose up -d --build

# Show status
docker compose ps

echo "\nApp is available at: http://localhost:3000"
echo "Python server at: http://localhost:8001"
