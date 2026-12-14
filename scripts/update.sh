#!/usr/bin/env bash
# Update an installed Teligram Suite from the GitHub repository.
set -euo pipefail
APP_DIR="${APP_DIR:-/opt/teligram-suite}"
SERVICE_NAME="${SERVICE_NAME:-teligram-suite}"
REPO_BRANCH="${REPO_BRANCH:-main}"

[ "$(id -u)" -eq 0 ] || { echo "Please run as root (sudo)."; exit 1; }
cd "$APP_DIR"
echo "▸ Pulling latest code..."
git fetch --depth 1 origin "$REPO_BRANCH"
git checkout -B "$REPO_BRANCH" "origin/$REPO_BRANCH"
echo "▸ Installing dependencies..."
npm install --omit=dev --no-audit --no-fund >/dev/null 2>&1 || npm install --no-audit --no-fund
echo "▸ Restarting service..."
systemctl restart "$SERVICE_NAME"
systemctl --no-pager --lines=5 status "$SERVICE_NAME" || true
echo "✔ Updated."
