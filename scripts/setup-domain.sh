#!/usr/bin/env bash
# Configure the existing HTTPS virtual host for this project's fixed domain.
# Never deletes a webhook, creates certificates, or replaces the site's root.
set -euo pipefail
# Non-interactive sudo sessions may omit system administration directories.
PATH="${PATH:-/usr/bin:/bin}:/usr/sbin:/sbin:/usr/bin:/bin"
export PATH
APP_DIR="${APP_DIR:-/opt/teligram-suite}"
SERVICE_NAME="${SERVICE_NAME:-teligram-suite}"
ENV_FILE="${APP_DIR}/.env"
[ "$(id -u)" -eq 0 ] || { echo 'لطفاً دستور را با sudo اجرا کنید.' >&2; exit 1; }
[ -f "$ENV_FILE" ] || { echo 'فایل .env نصب برنامه پیدا نشد؛ ابتدا برنامه را نصب کنید.' >&2; exit 1; }
missing=0
for program in node nginx curl; do
  if command -v "$program" >/dev/null 2>&1; then
    printf '✓ %s: %s\n' "$program" "$(command -v "$program")"
  else
    printf '✗ %s در مسیر اجرایی یافت نشد.\n' "$program" >&2
    missing=1
  fi
done
if [ "$missing" -ne 0 ]; then
  cat >&2 <<'HELP'
هیچ تغییری در برنامه یا Nginx اعمال نشد.
برای بررسی روی سرور: sudo bash -c 'command -v node; command -v nginx; command -v curl; ss -ltnp | grep -E ":(80|443) "'
اگر nginx یافت نشد، پیش از نصب بررسی کنید سایت فعلی از چه وب‌سرور یا پراکسی استفاده می‌کند؛ نصب خودکار ممکن است با سایت موجود تداخل ایجاد کند.
راهنما: /opt/teligram-suite/docs/https-webhook-fa.md
HELP
  exit 1
fi
# Use the existing port; do not evaluate the .env as a shell script.
PORT="$(node - "$ENV_FILE" <<'NODE'
const fs = require('node:fs');
const text = fs.readFileSync(process.argv[2], 'utf8');
const matches = [...text.matchAll(/^\s*PORT\s*=\s*([^\r\n#]*)/gm)];
if (matches.length > 1) process.exit(1);
const port = matches.length ? matches[0][1].trim().replace(/^['"]|['"]$/g, '') : '3000';
if (!/^\d+$/.test(port) || +port < 1 || +port > 65535) process.exit(1);
console.log(port);
NODE
)" || { echo 'PORT در .env معتبر یا یکتا نیست؛ ابتدا آن را بررسی کنید.' >&2; exit 1; }
# Safe snippet generation refuses mismatched existing files.
APP_PORT="$PORT" APP_DIR="$APP_DIR" SERVICE_NAME="$SERVICE_NAME" bash "$APP_DIR/scripts/setup-nginx.sh" insta.amirrezasalehi.ir '' /telegram
# Back up .env, preserve other settings and restore if restarting the app fails.
BACKUP="${ENV_FILE}.teligram-backup-$(date +%Y%m%d%H%M%S)-$$"
cp -p -- "$ENV_FILE" "$BACKUP"
restore_env() { cp -p -- "$BACKUP" "$ENV_FILE"; systemctl restart "$SERVICE_NAME" || true; }
if ! node - "$ENV_FILE" <<'NODE'
const fs = require('node:fs');
const file = process.argv[2];
let text = fs.readFileSync(file, 'utf8');
const re = /^\s*BASE_PATH\s*=.*$/gm;
const matches = text.match(re) || [];
if (matches.length > 1) { console.error('BASE_PATH در .env تکراری است'); process.exit(1); }
if (matches.length) text = text.replace(re, 'BASE_PATH=/telegram');
else text = text.replace(/\s*$/, '\n') + 'BASE_PATH=/telegram\n';
fs.writeFileSync(file, text);
NODE
then
  restore_env
  echo 'تغییر .env ناموفق بود؛ نسخه قبلی بازگردانده شد.' >&2; exit 1
fi
if ! systemctl restart "$SERVICE_NAME"; then
  restore_env
  echo 'راه‌اندازی سرویس ناموفق بود؛ .env قبلی بازگردانده شد.' >&2; exit 1
fi
# Allow the service a short startup window before changing the proxy.
healthy=0
for attempt in 1 2 3 4 5 6 7 8 9 10; do
  if curl --noproxy '*' -fsS --connect-timeout 2 --max-time 4 "http://127.0.0.1:${PORT}/telegram/api/health" 2>/dev/null | node -e 'let s="";process.stdin.on("data",c=>s+=c);process.stdin.on("end",()=>{try{const d=JSON.parse(s);process.exit(d.ok===true&&d.base_path==="/telegram"?0:1)}catch{process.exit(1)}})'; then healthy=1; break; fi
  sleep 1
done
if [ "$healthy" -ne 1 ]; then
  restore_env
  echo 'سلامت محلی برنامه تأیید نشد؛ .env قبلی بازگردانده شد.' >&2; exit 1
fi
# The editor searches the active config and refuses ambiguous/conflicting hosts.
if ! node "$APP_DIR/scripts/apply-existing-nginx.js"; then
  restore_env
  echo 'تنظیم Nginx اعمال نشد؛ .env قبلی بازگردانده شد.' >&2; exit 1
fi
printf '\nتنظیم محلی انجام شد. نسخه پشتیبان .env: %s\n' "$BACKUP"
if ! bash "$APP_DIR/scripts/check-webhook.sh" insta.amirrezasalehi.ir /telegram "$PORT"; then
  echo 'بررسی HTTPS عمومی موفق نبود؛ DNS، گواهی و پراکسی بالادستی را بررسی کنید.' >&2
  exit 1
fi
cat <<'DONE'
آدرس پنل: https://insta.amirrezasalehi.ir/telegram
در تنظیمات پنل آدرس عمومی را ذخیره کنید، سپس وبهوک ربات را مجدداً تنظیم و وضعیت دریافت را بررسی کنید.
DONE
