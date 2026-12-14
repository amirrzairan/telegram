#!/usr/bin/env bash
# ==============================================================================
#  Optional: Nginx reverse proxy + HTTPS (Let's Encrypt) for Teligram Suite
#
#  Usage (root domain):
#    sudo bash scripts/setup-nginx.sh panel.example.com you@example.com
#
#  Usage (sub-path, e.g. https://insta.example.com/telegram):
#    sudo bash scripts/setup-nginx.sh insta.example.com you@example.com /telegram
#
#  The third argument (or BASE_PATH env) puts the panel under a sub-path.
#  The script also sets BASE_PATH in the app's .env and restarts the service.
# ==============================================================================
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
BASE_PATH_ARG="${3:-${BASE_PATH:-}}"
APP_PORT="${APP_PORT:-3000}"
APP_DIR="${APP_DIR:-/opt/teligram-suite}"
SERVICE_NAME="${SERVICE_NAME:-teligram-suite}"

[ "$(id -u)" -eq 0 ] || { echo "Please run as root (sudo)."; exit 1; }
[ -n "$DOMAIN" ] || { echo "Usage: $0 <domain> [email] [base-path, e.g. /telegram]"; exit 1; }

# Normalise BASE_PATH: "", "/", "telegram", "/telegram/" -> "" or "/telegram"
BASE_PATH="${BASE_PATH_ARG%/}"
BASE_PATH="${BASE_PATH#/}"
[ -n "$BASE_PATH" ] && BASE_PATH="/$BASE_PATH"

log() { printf "\033[1;36m▸ %s\033[0m\n" "$*"; }
export DEBIAN_FRONTEND=noninteractive

log "Installing nginx & certbot..."
apt-get update -qq
apt-get install -y -qq nginx certbot python3-certbot-nginx >/dev/null

# ---------- Build nginx config ----------
if [ -n "$BASE_PATH" ]; then
  log "Writing nginx config for https://${DOMAIN}${BASE_PATH} (sub-path mode)..."
  cat > "/etc/nginx/sites-available/teligram-suite" <<CONF
server {
    listen 80;
    server_name ${DOMAIN};

    client_max_body_size 10m;

    # Also allow the root domain to reach the app (for health checks / redirects)
    location = /api/health {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    # Teligram Suite panel under ${BASE_PATH}
    location ${BASE_PATH} {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header X-Forwarded-Prefix ${BASE_PATH};
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 300s;
    }
}
CONF
else
  log "Writing nginx config for https://${DOMAIN} (root domain mode)..."
  cat > "/etc/nginx/sites-available/teligram-suite" <<CONF
server {
    listen 80;
    server_name ${DOMAIN};

    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 300s;
    }
}
CONF
fi

# Only replace default site if we're taking the root of this domain; if another
# site already uses this domain's root (e.g. insta.amirrezasalehi.ir), keep it.
if [ -z "$BASE_PATH" ]; then
  ln -sf /etc/nginx/sites-available/teligram-suite /etc/nginx/sites-enabled/teligram-suite
else
  ln -sf /etc/nginx/sites-available/teligram-suite /etc/nginx/sites-enabled/teligram-suite-telegram
fi
nginx -t
systemctl reload nginx

if [ -n "$EMAIL" ]; then
  log "Requesting Let's Encrypt certificate..."
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect || {
    echo "⚠ certbot failed — DNS may not be propagated yet. Run manually later:"
    echo "  certbot --nginx -d ${DOMAIN} -m ${EMAIL} --agree-tos --redirect"
  }
fi

# ---------- Tell the app about its public URL + base path ----------
PUBLIC_URL="https://${DOMAIN}${BASE_PATH}"
if [ -f "${APP_DIR}/.env" ]; then
  log "Updating ${APP_DIR}/.env → BASE_PATH=${BASE_PATH:-/} ..."
  if grep -q '^BASE_PATH=' "${APP_DIR}/.env"; then
    sed -i "s|^BASE_PATH=.*|BASE_PATH=${BASE_PATH}|" "${APP_DIR}/.env"
  else
    echo "BASE_PATH=${BASE_PATH}" >> "${APP_DIR}/.env"
  fi
  if systemctl list-unit-files 2>/dev/null | grep -q "^${SERVICE_NAME}.service"; then
    systemctl restart "$SERVICE_NAME" || true
  fi
fi

cat <<SUMMARY

==================================================================
  ✅  Nginx configured

  🌐 Panel URL:    ${PUBLIC_URL}
  🔌 API URL:      ${PUBLIC_URL}/api
  🤖 Webhook URL:  ${PUBLIC_URL}/api/webhook/telegram/<botId>

  Next steps:
  1) Open the panel → Settings → set "Public URL" to: ${PUBLIC_URL}
  2) Add your Telegram bot and click "Set Webhook"
==================================================================
SUMMARY
