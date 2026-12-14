# Teligram Suite ✈

**سیستم کامل مدیریت تلگرام، کانال‌ها، ربات‌ها، واتساپ، کاربران و لندینگ‌پیج — با نصب یک‌خطی روی Ubuntu.**

A complete self-hosted dashboard to manage Telegram bots, channels & groups, scheduled posts, auto-replies, bulk campaigns over Telegram/WhatsApp, user/CRM management, landing page builder with lead capture, analytics and settings.

---

## ✨ امکانات (Features)

| بخش | امکانات |
|---|---|
| 🤖 **ربات‌های تلگرام** | افزودن با توکن BotFather، تست اتصال، تنظیم/حذف وبهوک، ربات پیش‌فرض، دریافت پیام‌ها |
| 📢 **کانال‌ها و گروه‌ها** | اتصال با `@username` یا `-100…`، همگام‌سازی عنوان/اعضا/توضیحات از تلگرام |
| 📝 **پست‌ها** | پیش‌نویس، انتشار فوری، **زمان‌بندی خودکار**، پشتیبانی عکس و HTML، حذف از تلگرام |
| 💬 **پاسخ خودکار** | قوانین کلمه کلیدی (شامل/دقیق/شروع با) با شمارنده استفاده |
| 🚀 **کمپین‌ها** | ارسال گروهی تلگرام / واتساپ / صف SMS، متغیر `{{name}}`، مخاطبان هدفمند، گزارش کامل ارسال |
| 🟢 **واتساپ** | سشن چندگانه با QR (Baileys)، اتصال/قطع/خروج، ارسال پیام مستقیم، تاریخچه پیام‌ها |
| 👥 **مدیریت کاربران (CRM)** | جستجو/فیلتر/تگ/نقش/وضعیت، خروجی CSV، ورود گروهی، ثبت خودکار لیدها |
| 🧩 **لندینگ‌پیج** | ساخت با بلوک (هیرو، ویژگی، متن، گالری، فرم، CTA، تماس)، انتشار عمومی در `/p/slug`، فرم جذب لید که مستقیماً کاربر می‌سازد |
| 📈 **آنالیتیکس** | نمودار روند بازدید/ثبت‌نام/پیام، صفحات برتر، منابع کاربران، رویدادها |
| ⚙️ **تنظیمات** | مدیریت ادمین‌ها، تغییر رمز، آدرس عمومی برای وبهوک، نام سایت |
| 🐧 **نصب Ubuntu** | اسکریپت یک‌خطی + سرویس systemd + Nginx/HTTPS اختیاری + آپدیت‌رسان |

> 💾 دیتابیس: SQLite داخلی Node 22 (`node:sqlite`) — بدون نیاز به نصب جداگانه. هیچ وابستگی باینری سنگینی ندارد.

---

## 🚀 نصب روی Ubuntu (یک خط دستور)

```bash
curl -fsSL https://raw.githubusercontent.com/amirrzairan/telegram/main/scripts/install.sh | sudo bash
```

این دستور آخرین **commit منتشرشده روی شاخهٔ `main`** را نصب می‌کند، نه تغییرات شاخه‌ها یا Pull Requestهای ادغام‌نشده. برای به‌روزرسانی نصب قبلی هم همین دستور را دوباره اجرا کنید؛ فایل `.env`، پایگاه داده و نشست‌های موجود حفظ می‌شوند و سرویس مجدداً راه‌اندازی می‌شود. اگر دریافت کد ناموفق باشد یا فایل‌های کد محلی تغییر کرده باشند، نصب متوقف می‌شود. پیش از به‌روزرسانی از داده‌ها نسخهٔ پشتیبان بگیرید. اگر مسیر نصب قدیمی مخزن Git نیست، ابتدا از `.env` و پوشهٔ `data` نسخهٔ پشتیبان بگیرید و در مسیر خالی نصب کنید.


اسکریپت به‌صورت خودکار:
1. Node.js 22 را نصب می‌کند (در صورت نبود)
2. کاربر سیستمی `teligram` می‌سازد
3. کد را در `/opt/teligram-suite` می‌گیرد و `npm install` می‌زند
4. فایل `.env` و دیتابیس `data/app.db` را می‌سازد
5. سرویس systemd به نام `teligram-suite` را ثبت و **اجرا** می‌کند

### گزینه‌های سفارشی‌سازی

```bash
# پورت دلخواه و مسیر دلخواه
curl -fsSL https://raw.githubusercontent.com/amirrzairan/telegram/main/scripts/install.sh | sudo bash -s -- --port=8080 --dir=/opt/mypanel

# فقط نصب فایل‌ها بدون اجرا
... | sudo bash -s -- --no-start

# حذف سرویس (دیتابیس حفظ می‌شود)
sudo bash /opt/teligram-suite/scripts/install.sh --uninstall
```

یا با اجرای اسکریپت از یک نسخهٔ کلون‌شده (کد نصب‌شده همچنان از آخرین `main` دریافت می‌شود):

```bash
git clone https://github.com/amirrzairan/telegram.git
cd telegram
sudo bash install.sh
```

### بعد از نصب

- 🌐 پنل: `http://SERVER_IP:3000`
- 👤 پیش‌فرض: `admin` / `admin123` ← **فوراً از تنظیمات تغییر دهید**
- 📁 نصب: `/opt/teligram-suite` — 🗄 دیتابیس: `/opt/teligram-suite/data/app.db`

```bash
systemctl status  teligram-suite
systemctl restart teligram-suite
journalctl -u teligram-suite -f
```

---

## 🔒 HTTPS + دامنه (برای وبهوک تلگرام لازم است)

راهنمای کامل دامنهٔ شما، تنظیمات ایمن و عیب‌یابی: [راهنمای HTTPS و وبهوک](docs/https-webhook-fa.md). در صورت استفاده از polling، HTTPS برای دریافت پیام ربات الزامی نیست؛ وبهوک به HTTPS عمومی معتبر نیاز دارد.

```bash
sudo bash /opt/teligram-suite/scripts/setup-nginx.sh panel.example.com you@example.com
```

سپس در پنل → **تنظیمات** → «آدرس عمومی» را `https://panel.example.com` قرار دهید. حالا در صفحهٔ **ربات‌ها** دکمهٔ «تنظیم وبهوک» را بزنید (آدرس وبهوک: `https://panel.example.com/api/webhook/telegram/<botId>`).

> برای ربات‌های بدون وبهوک، دریافت با polling به‌صورت پیش‌فرض فعال است؛ برای غیرفعال‌کردن آن `TELEGRAM_POLLING=0` را در `.env` تنظیم و سرویس را ری‌استارت کنید. سرور باید به `api.telegram.org` دسترسی داشته باشد. هم‌زمان فقط یک نمونه از برنامه باید پیام‌های یک ربات را دریافت کند. اگر همان ربات در سرویس دیگری وبهوک دارد، polling کار نمی‌کند؛ وضعیت دریافت را در صفحه ربات‌ها بررسی کنید و پیش از حذف وبهوک از اثر آن بر سرویس دیگر مطمئن شوید.

برای پاسخ خودکار در بخش «پاسخ خودکار» یک قانون **فعال** برای کلمهٔ «قیمت» و ربات مربوطه (یا همه ربات‌ها) بسازید. برای `/start` باید قانون جداگانه تعریف شود. در صفحهٔ ربات‌ها، «وضعیت دریافت» و بخش صندوق گفتگو را برای عیب‌یابی بررسی کنید.

### راه‌اندازی برای `insta.amirrezasalehi.ir/telegram`

بعد از نصب نسخهٔ حاوی این ابزار، اگر HTTPS دامنه از قبل با Nginx فعال است، دستور زیر سعی می‌کند تنها بلوک HTTPS موجود همان دامنه را با نسخه پشتیبان و تست Nginx به‌روزرسانی کند:

```bash
sudo bash /opt/teligram-suite/scripts/setup-domain.sh
```

اگر پیکربندی مبهم یا متعارض باشد یا HTTPS از قبل وجود نداشته باشد، ابزار متوقف می‌شود و راه‌اندازی دستی در [راهنمای HTTPS](docs/https-webhook-fa.md) لازم است. این فرمان وبهوک را در تلگرام ثبت نمی‌کند؛ پس از تأیید سلامت، آدرس عمومی را در پنل ذخیره و وبهوک را تنظیم کنید.

### 🌐 نصب زیر زیرمسیر (مثلاً `https://example.com/telegram`)

اگر پنل باید زیر یک زیرمسیر روی دامنهٔ موجود اجرا شود (بدون دست‌زدن به سایت اصلی):

```bash
# 1) نصب با BASE_PATH
curl -fsSL https://raw.githubusercontent.com/amirrzairan/telegram/main/scripts/install.sh | sudo bash -s -- --base-path=/telegram

# 2) ساخت قطعهٔ تنظیم Nginx (اعمال خودکار نمی‌شود)
sudo bash /opt/teligram-suite/scripts/setup-nginx.sh insta.example.com you@example.com /telegram
```

اسکریپت در حالت زیرمسیر فقط فایل `/etc/nginx/snippets/teligram-suite-subpath.conf` را می‌سازد و تنظیمات فعال Nginx یا سایت موجود را تغییر نمی‌دهد. پس از پشتیبان‌گیری از تنظیمات Nginx، خط زیر را **داخل بلوک server مربوط به HTTPS همین دامنه** اضافه کنید (اگر location مشابه وجود دارد ابتدا تعارض را برطرف کنید):

```nginx
include /etc/nginx/snippets/teligram-suite-subpath.conf;
```

در فایل `/opt/teligram-suite/.env` مقدار `BASE_PATH=/telegram` و پورتی که در قطعهٔ Nginx تنظیم شده است را بررسی کنید، سپس `sudo systemctl restart teligram-suite` و `sudo nginx -t && sudo systemctl reload nginx` را اجرا کنید. ساخت snippet به‌تنهایی پنل یا HTTPS را فعال نمی‌کند و گواهی جدید نمی‌گیرد.

سپس در پنل → **تنظیمات** → «آدرس عمومی» را `https://insta.example.com/telegram` قرار دهید. لندینگ‌ها هم در `https://insta.example.com/telegram/p/<slug>` منتشر می‌شوند و وبهوک تلگرام روی `https://insta.example.com/telegram/api/webhook/telegram/<botId>` خواهد بود.

> نکته: این اسکریپت در حالت زیرمسیر فقط snippet می‌سازد؛ درج آن در بلوک HTTPS موجود و تست/بارگذاری مجدد Nginx بر عهدهٔ مدیر سرور است.

---

## 🔗 اتصال واتساپ

1. وارد بخش **واتساپ** شوید → «+ سشن جدید»
2. دکمه «اتصال» را بزنید → QR نمایش داده می‌شود
3. در اپ واتساپ: **Linked Devices → Link a Device** و QR را اسکن کنید

اطلاعات اتصال در `/opt/teligram-suite/data/wa/<sessionId>` ذخیره می‌شود و بعد از ری‌استارت خودکار وصل می‌شود.

---

## 🧩 ساخت لندینگ

1. **لندینگ‌ها** → «+ لندینگ جدید» (عنوان + اسلاگ)
2. در ویرایشگر، بلوک‌ها را اضافه/چیدمان کنید: هیرو، ویژگی‌ها، متن، گالری، فرم، CTA، تماس
3. «انتشار» را بزنید — صفحه در `https://<دامنه>/p/<اسلاگ>` در دسترس است
4. هر ثبت‌نام فرم، به‌صورت خودکار در **کاربران** با منبع `landing:<slug>` و تگ `lead` ذخیره می‌شود

---

## 🗂 ساختار پروژه

```
src/
  server.js            ورودی Express + وبهوک + سرویس استاتیک
  lib/
    db.js              SQLite + مایگریشن + تنظیمات + رویدادها
    auth.js            رمز scrypt + توکن سشن
    telegram.js        کلاینت Bot API + هندلر آپدیت/پاسخ خودکار
    whatsapp.js        مدیریت سشن‌های Baileys + QR + ارسال
    scheduler.js       انتشار پست‌های زمان‌بندی‌شده + کمپین‌ها
    http.js, env.js
  routes/              auth, dashboard, users, bots, channels, posts, campaigns,
                       autoreplies, whatsapp, landing, public, analytics, settings
  public/
    index.html         پنل مدیریت (SPA فارسی RTL)
    landing.html       رندر عمومی لندینگ /p/:slug
    js/  api.js ui.js pages.js pages2.js app.js
    css/ app.css landing.css
scripts/
  install.sh           نصب یک‌خطی Ubuntu
  setup-nginx.sh       Nginx + Let's Encrypt
  update.sh            آپدیت از GitHub
  seed-demo.js         داده نمونه
test/smoke.js          تست دود سرتاسری
```

---

## 💻 اجرای محلی (توسعه)

```bash
npm install
npm run seed     # داده نمونه (اختیاری)
npm run dev      # http://localhost:3000
npm test         # تست دود
```

متغیرهای محیطی (`.env`): `PORT`, `HOST`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `DB_PATH`, `WA_DATA_DIR`, `TELEGRAM_POLLING`.

---

## 📦 انتشار و نصب از Releases

با push تگ `v*` (یا اجرای دستی workflow «Release»)، فایل‌های `install.sh`، `setup-nginx.sh`، `update.sh` و بستهٔ کامل در GitHub Releases منتشر می‌شوند:

```bash
curl -fsSL https://github.com/amirrzairan/telegram/releases/latest/download/install.sh | sudo bash
```

---

## 🔐 نکات امنیتی

- رمز پیش‌فرض `admin123` را حتماً عوض کنید
- `.env` و پوشه `data/` را در گیت کامیت نکنید (در `.gitignore` هستند)
- توکن ربات‌ها در دیتابیس ذخیره می‌شود؛ دسترسی فایل‌ها را محدود نگه دارید
- برای محیط عمومی از HTTPS و فایروال (فقط 80/443) استفاده کنید

---

## 📄 لایسنس

MIT

### صندوق گفتگو و پاسخ ترکیبی ربات

صندوق گفتگو پیام‌های دریافت‌شدهٔ ربات‌های متصل و پاسخ دستی اپراتور را نمایش می‌دهد؛ این بخش حساب شخصی تلگرام یا تاریخچهٔ آن را به پنل متصل نمی‌کند. دریافت پیام نیازمند وبهوک تنظیم‌شده یا polling است. ربات فقط به گفتگوهایی دسترسی دارد که تلگرام به آن ارسال می‌کند.

قوانین «پاسخ خودکار» اولویت دارند. پاسخ هوش مصنوعی فقط برای پیام متنی خصوصی بدون قانون منطبق و با تنظیم هر دو متغیر `OPENAI_API_KEY` و `AI_BUSINESS_CONTEXT` در فایل `.env` فعال می‌شود؛ سپس سرویس را مجدداً راه‌اندازی کنید. `OPENAI_MODEL` اختیاری است. متن سؤال مشتری برای تولید پاسخ به OpenAI ارسال می‌شود؛ پیش از فعال‌سازی دربارهٔ حریم خصوصی به کاربران اطلاع دهید و اطلاعات حساس در متن راهنما قرار ندهید. در صورت خطای سرویس، پاسخ هوش مصنوعی ارسال نمی‌شود. کیفیت پاسخ را پیش از استفاده بررسی کنید.

### عیب‌یابی خطای 503 وبهوک

503 به معنی پاسخ ناموفق از مسیر عمومی است، نه لزوماً مشکل قانون پاسخ. از سرور اجرا کنید (اگر پورت یا مسیر نصب سفارشی است آنها را جایگزین کنید):

```bash
sudo systemctl status teligram-suite --no-pager
sudo journalctl -u teligram-suite -n 80 --no-pager
curl -i http://127.0.0.1:3000/telegram/api/health
curl -i https://insta.amirrezasalehi.ir/telegram/api/health
sudo nginx -t
```

اگر درخواست محلی ناموفق است، وضعیت سرویس، PORT و BASE_PATH را بررسی کنید؛ اگر محلی 200 است ولی عمومی 503، بلوک HTTPS فعال، proxy_pass، سرویس یا پراکسی بالادستی و خطای Nginx را بررسی کنید. Nginx برای یک hostname بلوک server جدا را به بلوک HTTPS موجود اضافه نمی‌کند؛ تنظیم location باید در همان بلوک فعال باشد. پیش از تغییر از تنظیمات نسخه پشتیبان بگیرید و خروجی‌های دارای توکن یا اطلاعات خصوصی را به اشتراک نگذارید. پس از رفع خطا، وضعیت دریافت را دوباره بررسی کنید؛ خطای قبلی ممکن است موقتاً در وضعیت تلگرام باقی بماند.
