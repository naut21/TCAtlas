#!/data/data/com.termux/files/usr/bin/bash
set -e

REPO="https://github.com/naut21/TCAtlas.git"
DIR="${BOT_DIR:-$HOME/TCAtlas}"

for bin in git node ffmpeg; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    pkg update -y && pkg install -y git nodejs-lts ffmpeg
    break
  fi
done

if [ -f "package.json" ] && [ -d ".git" ]; then
  DIR="$PWD"
elif [ ! -d "$DIR/.git" ]; then
  git clone --depth 1 "$REPO" "$DIR"
fi

cd "$DIR"

trap 'exit 0' INT TERM

while true; do
  before=$(git rev-parse HEAD 2>/dev/null || echo "")
  git pull --ff-only origin main || true
  after=$(git rev-parse HEAD 2>/dev/null || echo "")

  if [ ! -d "node_modules" ] || { [ "$before" != "$after" ] && git diff --name-only "$before" "$after" | grep -q "^package\.json$"; }; then
    npm install --no-audit --no-fund
  fi

  node index.js || true
  sleep 2
done
