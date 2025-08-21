FROM node:20-bookworm-slim AS base

WORKDIR /app

# Install system dependencies including Python for the FastAPI server
RUN apt-get update && apt-get install -y --no-install-recommends \
	python3 python3-pip python-is-python3 python3-venv \
	build-essential libjpeg-dev zlib1g-dev \
	&& rm -rf /var/lib/apt/lists/*

# Install deps first for better caching
COPY package*.json ./
# Use npm install instead of npm ci to tolerate minor lockfile drift in dev images
RUN npm install --no-audit --no-fund

# Prepare Python venv and install deps (avoid Debian PEP 668 restrictions)
COPY pyserver/requirements.txt pyserver/requirements.txt
RUN python -m venv /opt/pyenv \
	&& . /opt/pyenv/bin/activate \
	&& pip install --upgrade pip \
	&& pip install --no-cache-dir -r pyserver/requirements.txt
ENV VIRTUAL_ENV=/opt/pyenv
ENV PATH="/opt/pyenv/bin:${PATH}"

# Copy source
COPY . .

# Default to production image that has a build, but we will run dev:all in single-container
ENV NODE_ENV=production
RUN npm run build

EXPOSE 3000 8001

CMD ["npm", "run", "dev:all"]
