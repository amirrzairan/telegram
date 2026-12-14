#!/usr/bin/env bash
# ==============================================================================
#  Teligram Suite — Ubuntu/Debian one-line installer
#
#  Usage:
#    curl -fsSL https://raw.githubusercontent.com/amirrzairan/telegram/main/scripts/install.sh | sudo bash
#
#  Env overrides:
#    APP_DIR=/opt/teligram-suite   PORT=3000   SERVICE_USER=teligram
#    APP_ADMIN_USER=admin  APP_ADMIN_PASS=admin123   (change after install!)
#    --no-start   (install files only, don't start service)
#    --uninstall  (remove service; keeps data directory)
# ==============================================================================
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/amirrzairan/telegram.git}"
REPO_BRANCH="${REPO_BRANCH:-main}"
APP_NAME="teligram-suite"
APP_DIR="${APP_DIR:-/opt/teligram-suite}"
SERVICE_NAME="${SERVICE_NAME:-teligram-suite}"
SERVICE_USER="${SERVICE_USER:-teligram}"
PORT="${PORT:-3000}"
BASE_PATH="${BASE_PATH:-}"
ADMIN_USERNAME="${APP_ADMIN_USER:-admin}"
ADMIN_PASSWORD="${APP_ADMIN_PASS:-admin123}"
NO_START=0
UNINSTALL=0

for arg in "$@"; do
  case "$arg" in
    --no-start) NO_START=1 ;;
    --uninstall) UNINSTALL=1 ;;
    --port=*) PORT="${arg#*=}" ;;
    --base-path=*) BASE_PATH="${arg#*=}" ;;
    --dir=*) APP_DIR="${arg#*=}" ;;
    *) echo "Unknown argument: $arg"; exit 1 ;;
  esac
done

# ---------- helpers ----------
log()  { printf "\033[1;36m▸ %s\033[0m\n" "$*"; }
ok()   { printf "\033[1;32m✔ %s\033[0m\n" "$*"; }
warn() { printf "\033[1;33m⚠ %s\033[0m\n" "$*"; }
die()  { printf "\033[1;31m✖ %s\033[0m\n" "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "لطفاً اسکریپت را با sudo یا به‌عنوان root اجرا کنید."

# ---------- uninstall ----------
if [ "$UNINSTALL" -eq 1 ]; then
  log "حذف سرویس ${SERVICE_NAME}..."
  systemctl disable --now "$SERVICE_NAME" 2>/dev/null || true
  rm -f "/etc/systemd/system/${SERVICE_NAME}.service"
  systemctl daemon-reload 2>/dev/null || true
  warn "فایل‌ها در ${APP_DIR} و دیتابیس حفظ شدند. برای حذف کامل: rm -rf ${APP_DIR}"
  ok "حذف انجام شد."
  exit 0
fi

# ---------- 1. packages ----------
log "بررسی پیش‌نیازها..."
export DEBIAN_FRONTEND=noninteractive
if command -v apt-get >/dev/null 2>&1; then
  apt-get update -qq
  apt-get install -y -qq curl git ca-certificates >/dev/null
else
  die "این اسکریپت برای Ubuntu/Debian (apt) طراحی شده است."
fi

# ---------- 2. Node.js >= 22.5 ----------
need_node=0
if command -v node >/dev/null 2>&1; then
  node_major=$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)
  node_minor=$(node -p "process.versions.node.split('.')[1]" 2>/dev/null || echo 0)
  if [ "$node_major" -lt 22 ] || { [ "$node_major" -eq 22 ] && [ "$node_minor" -lt 5 ]; }; then need_node=1; fi
else
  need_node=1
fi
if [ "$need_node" -eq 1 ]; then
  log "نصب Node.js 22 (نسخه LTS)..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null 2>&1
  apt-get install -y -qq nodejs >/dev/null
fi
ok "Node.js $(node -v) آماده است."

# ---------- 3. user & directory ----------
if ! id -u "$SERVICE_USER" >/dev/null 2>&1; then
  log "ساخت کاربر سیستمی ${SERVICE_USER}..."
  useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin "$SERVICE_USER"
fi

mkdir -p "$APP_DIR"
if [ -d "$APP_DIR/.git" ]; then
  log "به‌روزرسانی کد از مخزن..."
  git -C "$APP_DIR" fetch --depth 1 origin "$REPO_BRANCH" >/dev/null 2>&1 || true
  git -C "$APP_DIR" checkout -B "$REPO_BRANCH" "origin/$REPO_BRANCH" 2>/dev/null || git -C "$APP_DIR" pull --ff-only 2>/dev/null || true
else
  log "دانلود کد از GitHub (${REPO_BRANCH})..."
  # Detect a local checkout (only when this script lives in a real repo's scripts/ dir)
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
  if [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/../package.json" ] && [ -d "$SCRIPT_DIR/../src" ] && [ "$(basename "$SCRIPT_DIR")" = "scripts" ]; then
    SRC_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
    log "نصب از نسخه محلی: ${SRC_DIR}"
    cp -a "$SRC_DIR/." "$APP_DIR/" 2>/dev/null || true
    rm -rf "$APP_DIR/.git" 2>/dev/null || true
  else
    git clone --depth 1 --branch "$REPO_BRANCH" "$REPO_URL" "$APP_DIR"
  fi
fi
[ -f "$APP_DIR/package.json" ] || die "دانلود کد ناموفق بود (package.json پیدا نشد)."
ok "کد در ${APP_DIR} قرار گرفت."

# ---------- 4. dependencies ----------
log "نصب وابستگی‌های Node..."
cd "$APP_DIR"
npm install --omit=dev --no-audit --no-fund >/dev/null 2>&1 || npm install --no-audit --no-fund >/dev/null
ok "وابستگی‌ها نصب شدند."

# ---------- 5. env & data ----------
mkdir -p "$APP_DIR/data"
if [ ! -f "$APP_DIR/.env" ]; then
  log "ساخت فایل .env..."
  cat > "$APP_DIR/.env" <<ENV
PORT=${PORT}
HOST=0.0.0.0
BASE_PATH=${BASE_PATH}
ADMIN_USERNAME=${ADMIN_USERNAME}
ADMIN_PASSWORD=${ADMIN_PASSWORD}
ENV
  chmod 600 "$APP_DIR/.env"
else
  ok "فایل .env موجود است (تغییری ندادیم)."
fi
chown -R "$SERVICE_USER":"$SERVICE_USER" "$APP_DIR"

# ---------- 6. systemd service ----------
log "ساخت سرویس systemd..."
NODE_BIN="$(command -v node)"
cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<UNIT
[Unit]
Description=Teligram Suite — Telegram/WhatsApp management panel
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${SERVICE_USER}
Group=${SERVICE_USER}
WorkingDirectory=${APP_DIR}
EnvironmentFile=-${APP_DIR}/.env
ExecStart=${NODE_BIN} ${APP_DIR}/src/server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
SyslogIdentifier=${SERVICE_NAME}
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
ReadWritePaths=${APP_DIR}

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
ok "سرویس ساخته شد."

# ---------- 7. start ----------
if [ "$NO_START" -eq 1 ]; then
  warn "با درخواست --no-start سرویس اجرا نشد."
else
  log "راه‌اندازی سرویس..."
  systemctl enable --now "$SERVICE_NAME" >/dev/null 2>&1 || systemctl restart "$SERVICE_NAME"
  sleep 2
  if systemctl is-active --quiet "$SERVICE_NAME"; then
    ok "سرویس در حال اجراست."
  else
    warn "سرویس اجرا نشد. لاگ‌ها را ببینید: journalctl -u ${SERVICE_NAME} -n 50 --no-pager"
  fi
fi

# ---------- 8. summary ----------
IP_ADDR="$(hostname -I 2>/dev/null | awk '{print $1}')"
IP_ADDR="${IP_ADDR:-SERVER_IP}"
cat <<SUMMARY

==================================================================
  ✅  نصب Teligram Suite کامل شد!
==================================================================
  🌐 آدرس پنل مدیریت:   http://${IP_ADDR}:${PORT}${BASE_PATH}
  👤 نام کاربری:        ${ADMIN_USERNAME}
  🔑 رمز عبور:          ${ADMIN_PASSWORD}   ← حتماً از بخش تنظیمات تغییر دهید!
  📁 مسیر نصب:          ${APP_DIR}
  🗄  دیتابیس:           ${APP_DIR}/data/app.db

  دستورات مدیریتی:
    systemctl status  ${SERVICE_NAME}
    systemctl restart ${SERVICE_NAME}
    journalctl -u ${SERVICE_NAME} -f

  🔒 برای وبهوک تلگرام یک دامنه HTTPS لازم است (Nginx + Certbot).
==================================================================
SUMMARY
