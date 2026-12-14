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
#  Sub-path mode creates a snippet for manual inclusion in the existing TLS server.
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

# A separate server block for the same hostname does NOT extend an existing
# HTTPS virtual host and can break the root site. Generate only a location
# snippet; the administrator must include it in the existing TLS server block.
if [ -n "$BASE_PATH" ]; then
  [[ "$DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]] || { echo "Invalid domain" >&2; exit 1; }
  [[ "$BASE_PATH" =~ ^/[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*$ ]] || { echo "Invalid base path" >&2; exit 1; }
  [[ "$APP_PORT" =~ ^[0-9]+$ ]] && [ "$APP_PORT" -ge 1 ] && [ "$APP_PORT" -le 65535 ] || { echo "Invalid port" >&2; exit 1; }
  SNIPPETS_DIR="${NGINX_SNIPPETS_DIR:-/etc/nginx/snippets}"
  mkdir -p "$SNIPPETS_DIR"
  SNIPPET="${SNIPPETS_DIR}/teligram-suite-subpath.conf"
  # Compare first; never overwrite an existing or symlinked configuration.
  TEMP_SNIPPET="$(mktemp "${SNIPPETS_DIR}/.teligram-suite.XXXXXX")"
  trap 'rm -f "$TEMP_SNIPPET"' EXIT
  cat > "$TEMP_SNIPPET" <<CONF
# Include this inside the existing HTTPS server block for ${DOMAIN}.
location = ${BASE_PATH} {
    return 301 ${BASE_PATH}/;
}
location ^~ ${BASE_PATH}/ {
    proxy_pass http://127.0.0.1:${APP_PORT};
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_read_timeout 60s;
}
CONF
  chmod 644 "$TEMP_SNIPPET"
  if [ -L "$SNIPPET" ]; then
    echo "Snippet is a symlink: $SNIPPET. Inspect it manually; refusing to overwrite." >&2
    exit 1
  elif [ -e "$SNIPPET" ]; then
    if [ ! -f "$SNIPPET" ] || ! cmp -s "$TEMP_SNIPPET" "$SNIPPET"; then
      echo "Snippet differs: $SNIPPET. It was NOT changed; back it up and inspect the domain, locations and proxy port before editing." >&2
      exit 1
    fi
    echo "Snippet already exists and matches: $SNIPPET (unchanged)."
  else
    # Atomic create without replacing a file created by another process.
    if ! ln "$TEMP_SNIPPET" "$SNIPPET"; then
      echo "Could not safely create $SNIPPET; inspect the existing file and retry." >&2
      exit 1
    fi
    echo "Snippet created: $SNIPPET"
  fi
  rm -f "$TEMP_SNIPPET"
  trap - EXIT
  cat <<SUMMARY

IMPORTANT: the active nginx configuration has NOT been changed or reloaded.
1. Back up your existing nginx configuration.
2. Inside the EXISTING HTTPS server block for ${DOMAIN}, add:
   include ${SNIPPET};
   Resolve any existing ${BASE_PATH} location conflict first.
3. Confirm ${APP_DIR}/.env contains BASE_PATH=${BASE_PATH} and PORT=${APP_PORT}.
4. Run: sudo systemctl restart ${SERVICE_NAME}
5. Run: sudo nginx -t && sudo systemctl reload nginx
6. Check: curl -i http://127.0.0.1:${APP_PORT}${BASE_PATH}/api/health
          curl -i https://${DOMAIN}${BASE_PATH}/api/health
No certificate was requested; use your existing certificate on this hostname.
SUMMARY
  exit 0
fi

log "Installing nginx & certbot..."
apt-get update -qq
apt-get install -y -qq nginx certbot python3-certbot-nginx >/dev/null

# ---------- Build nginx config ----------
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

# Root-domain mode only; sub-path mode returned above.
ln -sf /etc/nginx/sites-available/teligram-suite /etc/nginx/sites-enabled/teligram-suite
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
