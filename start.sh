#!/usr/bin/env bash
set -e

GREEN='\033[0;32m'
RED='\033[0;31m'
CYAN='\033[0;36m'
YELLOW='\033[0;33m'
NC='\033[0m'

echo ""
echo -e "${CYAN}  ============================================"
echo "     Quant Fund Tracker - One Click Start"
echo -e "  ============================================${NC}"
echo ""

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

# -- check deps --
if ! command -v python3 &>/dev/null && ! command -v python &>/dev/null; then
    echo -e "${RED}[ERROR] Python not found. Install Python 3.10+${NC}"
    exit 1
fi
PYTHON=$(command -v python3 || command -v python)

if ! command -v node &>/dev/null; then
    echo -e "${RED}[ERROR] Node.js not found. Install Node.js 16+${NC}"
    exit 1
fi

# -- venv + backend deps --
if [ ! -f "$ROOT_DIR/backend/venv/bin/python" ] && [ ! -f "$ROOT_DIR/backend/venv/Scripts/python.exe" ]; then
    echo "[1/3] Creating Python virtual environment..."
    $PYTHON -m venv "$ROOT_DIR/backend/venv"
fi
echo "[1/3] Installing backend dependencies..."
VENV_PYTHON="$ROOT_DIR/backend/venv/bin/python"
[ -f "$ROOT_DIR/backend/venv/Scripts/python.exe" ] && VENV_PYTHON="$ROOT_DIR/backend/venv/Scripts/python.exe"
$VENV_PYTHON -m pip install -q -r "$ROOT_DIR/backend/requirements.txt"

# -- frontend deps --
if [ ! -d "$ROOT_DIR/frontend/node_modules" ]; then
    echo "[2/3] Installing frontend dependencies..."
    cd "$ROOT_DIR/frontend" && npm install
fi

# -- clear stale vite cache --
rm -rf "$ROOT_DIR/frontend/node_modules/.vite" 2>/dev/null || true

echo ""
echo "[3/3] Starting services..."
echo ""

cd "$ROOT_DIR"
node dev.js
