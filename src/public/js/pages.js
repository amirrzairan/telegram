/* Page renderers — each has { title, actions?, render(el, ctx) } */
const Pages = {};

/* ================= DASHBOARD ================= */
Pages.dashboard = {
  title: 'داشبورد',
  async render(el) {
    const d = await API.get('/dashboard');
    const s = d.stats;
    const statCard = (icon, label, value, color, sub = '') => `
      <div class="card stat-card hoverable" style="--stat-tint:${color}1f">
        <div class="stat-top"><span class="stat-icon">${icon}</span>${sub}</div>
        <div class="stat-value">${UI.num(value)}</div>
        <div class="stat-label">${label}</div>
      </div>`;
    const adminName = (window.App && App.admin && App.admin.username) || 'مدیر';
    const hour = new Date().getHours();
    const greeting = hour < 5 ? 'شب بخیر' : hour < 12 ? 'صبح بخیر' : hour < 17 ? 'ظهر بخیر' : hour < 20 ? 'عصر بخیر' : 'شب بخیر';
    const todayFa = new Date().toLocaleDateString('fa-IR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    el.innerHTML = `
      <div class="hero-banner">
        <div class="hero-illustration" aria-hidden="true"></div>
        <div>
          <span class="hero-eyebrow">نمای کلی فضای کاری <span>✦</span></span>
          <h3>${greeting}، ${UI.esc(adminName)} 👋</h3>
          <p>عملکرد و فعالیت‌های ارتباطی خود را در یک نگاه دنبال کنید.</p>
          <div class="hero-date">${todayFa}</div>
        </div>
        <div class="hero-actions">
          <a class="btn btn-hero btn-sm" href="#/posts">${Icons.plus} پست جدید</a>
          <a class="btn btn-hero btn-sm" href="#/channels">📢 کانال‌ها</a>
          <a class="btn btn-hero btn-sm" href="#/whatsapp">🟢 واتساپ</a>
          <a class="btn btn-hero btn-sm" href="#/landing">🧩 لندینگ</a>
        </div>
      </div>
      ${!d.health.telegram_configured ? `<div class="alert alert-warn">⚠️ هنوز ربات تلگرامی اضافه نکرده‌اید. از بخش <a href="#/bots" style="font-weight:700;text-decoration:underline">ربات‌ها</a> توکن ربات را ثبت کنید و از بخش <a href="#/channels" style="font-weight:700;text-decoration:underline">کانال‌ها</a> کانال خود را متصل کنید.</div>` : ''}
      <div class="section-heading"><div><span>گزارش لحظه‌ای</span><h3>وضعیت کسب‌وکار</h3></div><p>نمایی از فعالیت‌های شما</p></div>
      <div class="grid grid-4 dashboard-stats">
        ${statCard('👥', 'کل کاربران', s.users, '#229ed9', `<span class="stat-delta delta-up">+${UI.num(s.new_users_today)} امروز</span>`)}
        ${statCard('📢', 'کانال‌ها', s.channels, '#7c5cff')}
        ${statCard('🧩', 'لندینگ‌ها', s.landing_pages, '#f59e0b', `<span class="stat-delta" style="color:var(--muted)">${UI.num(s.landing_visits)} بازدید</span>`)}
        ${statCard('🟢', 'واتساپ متصل', s.whatsapp_connected, '#22c55e', `<span class="stat-delta" style="color:var(--muted)">از ${UI.num(s.whatsapp_sessions)} سشن</span>`)}
        ${statCard('🤖', 'ربات‌های تلگرام', s.bots, '#0ea5e9')}
        ${statCard('📝', 'پست‌های منتشرشده', s.published_posts, '#14b8a6')}
        ${statCard('🚀', 'کمپین‌ها', s.campaigns, '#f43f5e')}
        ${statCard('📥', 'ثبت‌نام لندینگ', s.landing_submissions, '#8b5cf6', `<span class="stat-delta" style="color:var(--muted)">${UI.num(s.messages_today)} پیام امروز</span>`)}
      </div>

      <div class="section-heading"><div><span>عملکرد و ارتباطات</span><h3>فعالیت‌های اخیر</h3></div></div>
      <div class="grid grid-2">
        <div class="card">
          <div class="card-head"><h3>📈 روند ۷ روز اخیر</h3></div>
          <div class="card-body">
            ${UI.lineChart([
              { name: 'بازدید لندینگ', color: '#7c5cff', data: d.chart.map((x) => x.visitors) },
              { name: 'ثبت‌نام‌ها', color: '#22c55e', data: d.chart.map((x) => x.submissions) },
              { name: 'کاربران جدید', color: '#229ed9', data: d.chart.map((x) => x.new_users) },
            ], d.chart.map((x) => UI.dateShort(x.date)))}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>📢 کانال‌های متصل</h3><a class="btn btn-ghost btn-sm" href="#/channels">مدیریت</a></div>
          <div class="card-body no-pad">
            ${d.channels.length ? `<div class="table-wrap"><table>
              <thead><tr><th>کانال</th><th>اعضا</th><th>نوع</th></tr></thead>
              <tbody>${d.channels.map((c) => `<tr>
                <td><div class="cell-main">${UI.esc(c.title)}</div><div class="cell-sub mono">${UI.esc(c.username || '')}</div></td>
                <td>${UI.num(c.members_count)}</td>
                <td>${c.type === 'group' ? UI.badge('گروه', 'blue') : UI.badge('کانال', 'purple')}</td>
              </tr>`).join('')}</tbody></table></div>` : UI.empty('📢', 'هنوز کانالی اضافه نشده')}
          </div>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <div class="card-head"><h3>👥 آخرین کاربران</h3><a class="btn btn-ghost btn-sm" href="#/users">همه کاربران</a></div>
          <div class="card-body no-pad">
            ${d.recent_users.length ? `<div class="table-wrap"><table>
              <thead><tr><th>کاربر</th><th>وضعیت</th><th>منبع</th><th>تاریخ</th></tr></thead>
              <tbody>${d.recent_users.map((u) => `<tr>
                <td><div class="cell-main">${UI.esc(u.name)}</div><div class="cell-sub mono">${UI.esc(u.phone || u.email || '')}</div></td>
                <td>${UI.statusBadge(u.status)}</td>
                <td>${UI.badge(u.source || 'admin', 'gray')}</td>
                <td class="cell-sub">${UI.dateShort(u.created_at)}</td>
              </tr>`).join('')}</tbody></table></div>` : UI.empty('👥', 'هنوز کاربری ثبت نشده')}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>📥 آخرین ثبت‌نام‌های لندینگ</h3><a class="btn btn-ghost btn-sm" href="#/landing">لندینگ‌ها</a></div>
          <div class="card-body no-pad">
            ${d.recent_submissions.length ? `<div class="table-wrap"><table>
              <thead><tr><th>نام</th><th>صفحه</th><th>تماس</th><th>تاریخ</th></tr></thead>
              <tbody>${d.recent_submissions.map((x) => `<tr>
                <td class="cell-main">${UI.esc(x.name || '—')}</td>
                <td>${UI.badge(x.page_title || '—', 'blue')}</td>
                <td class="mono cell-sub">${UI.esc(x.phone || x.email || '')}</td>
                <td class="cell-sub">${UI.dateShort(x.created_at)}</td>
              </tr>`).join('')}</tbody></table></div>` : UI.empty('🧩', 'هنوز ثبت‌نامی از لندینگ نیامده')}
          </div>
        </div>
      </div>`;
  },
};

/* ================= USERS ================= */
Pages.users = {
  title: 'کاربران',
  actions: '<button class="btn btn-ghost btn-sm" id="users-export">⬇ خروجی CSV</button><button class="btn btn-primary btn-sm" id="users-add">+ کاربر جدید</button>',
  state: { q: '', status: '', role: '', page: 1 },
  async render(el) {
    const state = this.state;
    const params = new URLSearchParams({ q: state.q, status: state.status, role: state.role, page: state.page, limit: 15 });
    const data = await API.get(`/users?${params}`);
    el.innerHTML = `
      <div class="toolbar">
        <div class="search"><input id="u-search" placeholder="جستجو نام، ایمیل یا شماره…" value="${UI.esc(state.q)}"></div>
        <select id="u-status">${UI.options([['', 'همه وضعیت‌ها'], ['active', 'فعال'], ['inactive', 'غیرفعال'], ['blocked', 'مسدود']], state.status)}</select>
        <select id="u-role">${UI.options([['', 'همه نقش‌ها'], ['user', 'کاربر'], ['operator', 'اپراتور'], ['admin', 'مدیر']], state.role)}</select>
      </div>
      <div class="card">
        <div class="card-body no-pad">
          ${data.items.length ? `<div class="table-wrap"><table>
            <thead><tr><th>#</th><th>نام</th><th>تماس</th><th>نقش</th><th>وضعیت</th><th>تگ‌ها</th><th>منبع</th><th>تاریخ</th><th></th></tr></thead>
            <tbody>${data.items.map((u) => `<tr>
              <td class="cell-sub">${u.id}</td>
              <td><div class="cell-main">${UI.esc(u.name)}</div><div class="cell-sub">${UI.esc(u.email || '')}</div></td>
              <td class="mono">${UI.esc(u.phone || '—')}</td>
              <td>${UI.statusBadge(u.role)}</td>
              <td>${UI.statusBadge(u.status)}</td>
              <td>${(u.tags || '').split(',').filter(Boolean).map((t) => UI.badge(t.trim(), 'blue')).join(' ') || '—'}</td>
              <td>${UI.badge(u.source || 'admin', 'gray')}</td>
              <td class="cell-sub">${UI.dateShort(u.created_at)}</td>
              <td><div class="td-actions">
                <button class="icon-btn" title="ویرایش" data-edit-user="${u.id}">${Icons.edit}</button>
                <button class="icon-btn" title="${u.status === 'active' ? 'غیرفعال کردن' : 'فعال کردن'}" data-toggle-user="${u.id}" data-status="${u.status}">${u.status === 'active' ? Icons.pause : Icons.play}</button>
                <button class="icon-btn" title="حذف" data-del-user="${u.id}">${Icons.trash}</button>
              </div></td>
            </tr>`).join('')}</tbody></table></div>
            <div class="pagination">
              <span>مجموع ${UI.num(data.total)} کاربر</span>
              <div class="pages">${Array.from({ length: Math.min(data.pages, 7) }, (_, i) => {
                const p = data.pages <= 7 ? i + 1 : (data.page <= 4 ? i + 1 : data.page - 3 + i);
                if (p < 1 || p > data.pages) return '';
                return `<button class="page-btn ${p === data.page ? 'active' : ''}" data-page="${p}">${p}</button>`;
              }).join('')}</div>
            </div>` : UI.empty('👥', 'کاربری یافت نشد', '<button class="btn btn-primary btn-sm" style="margin-top:12px" id="users-add-empty">+ افزودن اولین کاربر</button>')}
        </div>
      </div>`;

    const reload = (patch = {}) => { Object.assign(this.state, patch); App.refresh(); };
    const search = el.querySelector('#u-search');
    let timer;
    search.oninput = () => { clearTimeout(timer); timer = setTimeout(() => reload({ q: search.value.trim(), page: 1 }), 350); };
    el.querySelector('#u-status').onchange = (e) => reload({ status: e.target.value, page: 1 });
    el.querySelector('#u-role').onchange = (e) => reload({ role: e.target.value, page: 1 });
    el.querySelectorAll('[data-page]').forEach((b) => { b.onclick = () => reload({ page: Number(b.dataset.page) }); });
    el.querySelectorAll('[data-edit-user]').forEach((b) => { b.onclick = () => this.openForm(data.items.find((u) => u.id === Number(b.dataset.editUser))); });
    el.querySelectorAll('[data-toggle-user]').forEach((b) => {
      b.onclick = async () => {
        try {
          await API.patch(`/users/${b.dataset.toggleUser}/status`, { status: b.dataset.status === 'active' ? 'inactive' : 'active' });
          UI.success('وضعیت کاربر تغییر کرد'); App.refresh();
        } catch (e) { UI.error(e.message); }
      };
    });
    el.querySelectorAll('[data-del-user]').forEach((b) => {
      b.onclick = async () => {
        if (!(await UI.confirm('این کاربر برای همیشه حذف می‌شود. مطمئن هستید؟'))) return;
        try { await API.del(`/users/${b.dataset.delUser}`); UI.success('کاربر حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); }
      };
    });
    [el.querySelector('#users-add'), el.querySelector('.topbar-actions #users-add'), el.querySelector('#users-add-empty')].filter(Boolean)
      .forEach((b) => { b.onclick = () => this.openForm(null); });
    const exportBtn = el.querySelector('.topbar-actions #users-export');
    if (exportBtn) exportBtn.onclick = async () => {
      const res = await API.raw('/users/export');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'users.csv'; a.click();
      URL.revokeObjectURL(a.href);
    };
  },
  openForm(user) {
    const isEdit = !!user;
    UI.modal({
      title: isEdit ? 'ویرایش کاربر' : 'کاربر جدید',
      body: `<form id="user-form">
        <div class="field-row">
          <label class="field">نام کامل *<input name="name" value="${UI.esc(user?.name || '')}" required></label>
          <label class="field">شماره تماس<input name="phone" value="${UI.esc(user?.phone || '')}" placeholder="+98912..."></label>
        </div>
        <label class="field">ایمیل<input name="email" type="email" value="${UI.esc(user?.email || '')}"></label>
        <div class="field-row">
          <label class="field">نقش<select name="role">${UI.options([['user', 'کاربر'], ['operator', 'اپراتور'], ['admin', 'مدیر']], user?.role || 'user')}</select></label>
          <label class="field">وضعیت<select name="status">${UI.options([['active', 'فعال'], ['inactive', 'غیرفعال'], ['blocked', 'مسدود']], user?.status || 'active')}</select></label>
        </div>
        <label class="field">تگ‌ها <small>با کاما جدا کنید</small><input name="tags" value="${UI.esc(user?.tags || '')}" placeholder="vip, customer"></label>
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
          <button class="btn btn-primary" type="submit">${isEdit ? 'ذخیره تغییرات' : 'افزودن کاربر'}</button>
        </div>
      </form>`,
      onOpen(body) {
        body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
        body.querySelector('#user-form').onsubmit = async (e) => {
          e.preventDefault();
          const payload = UI.formToObject(e.target);
          try {
            if (isEdit) await API.put(`/users/${user.id}`, payload);
            else await API.post('/users', payload);
            UI.success(isEdit ? 'تغییرات ذخیره شد' : 'کاربر اضافه شد');
            UI.closeModal(); App.refresh();
          } catch (err) { UI.error(err.message); }
        };
      },
    });
  },
};

/* ================= BOTS ================= */
Pages.bots = {
  title: 'ربات‌های تلگرام',
  actions: '<button class="btn btn-primary btn-sm" id="bot-add">+ افزودن ربات</button>',
  async render(el) {
    const data = await API.get('/bots');
    el.innerHTML = `
      <div class="alert">💡 برای دریافت پیام‌ها، ربات بدون وبهوک از polling استفاده می‌کند؛ در صورت تنظیم وبهوک، آدرس HTTPS باید از تلگرام قابل دسترسی باشد. برای پاسخ، در بخش پاسخ خودکار قانون بسازید.</div>
      ${data.items.length ? `<div class="grid grid-2">${data.items.map((b) => `
        <div class="card hoverable">
          <div class="card-body">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
              <span style="font-size:26px">🤖</span>
              <div style="flex:1">
                <div style="font-weight:700">${UI.esc(b.name)} ${data.default_bot_id === b.id ? UI.badge('پیش‌فرض', 'purple') : ''}</div>
                <div class="cell-sub mono">@${UI.esc(b.username || '—')} · ${UI.esc(b.token)}</div>
              </div>
              ${b.enabled ? UI.badge('فعال', 'green') : UI.badge('غیرفعال', 'gray')}
            </div>
            <div class="kv"><span>وبهوک</span><span>${b.webhook_set ? UI.badge('تنظیم شده', 'green') : UI.badge('تنظیم نشده', 'amber')}</span></div>
            <div class="kv"><span>تاریخ افزودن</span><span class="cell-sub">${UI.date(b.created_at)}</span></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:14px">
              <button class="btn btn-ghost btn-sm" data-test-bot="${b.id}">🔌 تست اتصال</button>
              <button class="btn btn-ghost btn-sm" data-delivery-bot="${b.id}">📨 وضعیت دریافت</button>
              <button class="btn btn-success btn-sm" data-webhook-bot="${b.id}">🔗 تنظیم وبهوک</button>
              ${b.webhook_set ? `<button class="btn btn-ghost btn-sm" data-del-webhook="${b.id}">حذف وبهوک</button>` : ''}
              <button class="btn btn-ghost btn-sm" data-default-bot="${b.id}">⭐ پیش‌فرض</button>
              <button class="btn btn-danger btn-sm" data-del-bot="${b.id}">حذف</button>
            </div>
          </div>
        </div>`).join('')}</div>`
      : `<div class="card">${UI.empty('🤖', 'هنوز رباتی اضافه نشده', '<button class="btn btn-primary btn-sm" style="margin-top:12px" id="bot-add-empty">+ افزودن اولین ربات</button>')}</div>`}`;

    [el.querySelector('#bot-add'), el.querySelector('#bot-add-empty'), document.querySelector('.topbar-actions #bot-add')].filter(Boolean)
      .forEach((b) => { b.onclick = () => this.openForm(); });
    el.querySelectorAll('[data-test-bot]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true; b.textContent = 'در حال تست…';
        try { const r = await API.post(`/bots/${b.dataset.testBot}/test`); UI.success(`اتصال برقرار است: @${r.me.username || r.me.first_name}`); }
        catch (e) { UI.error(e.message); } finally { b.disabled = false; b.textContent = '🔌 تست اتصال'; }
      };
    });
    el.querySelectorAll('[data-delivery-bot]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try {
          const r = await API.get(`/bots/${b.dataset.deliveryBot}/delivery-status`);
          let detail = !r.enabled ? 'ربات غیرفعال است.'
            : r.webhook_configured && !r.telegram_webhook_active ? 'پنل وبهوک را فعال می‌داند، اما تلگرام وبهوکی ندارد. وبهوک را دوباره تنظیم یا حذف کنید.'
            : !r.webhook_configured && r.telegram_webhook_active ? 'وبهوکی خارج از این پنل روی ربات فعال است. برای استفاده از polling باید وبهوک را آگاهانه حذف کنید.'
            : r.webhook_configured ? 'وبهوک در تلگرام ثبت شده است؛ ثبت شدن لزوماً به معنی رسیدن پیام نیست.'
            : !r.polling_enabled ? 'دریافت polling غیرفعال است.'
            : r.polling?.ok === false ? 'دریافت polling ناموفق است؛ دسترسی سرور به تلگرام را بررسی کنید.'
            : r.polling?.ok ? 'آخرین بررسی polling موفق بود.' : 'هنوز وضعیت polling بررسی نشده است؛ چند ثانیه دیگر تلاش کنید.';
          UI.modal({ title: 'وضعیت دریافت پیام', body: `<p>${UI.esc(detail)}</p><p>پیام‌های منتظر در تلگرام: ${UI.num(r.pending_updates)}</p>${r.webhook_last_error ? `<p>آخرین خطای وبهوک: ${UI.esc(r.webhook_last_error)}</p>` : ''}${/503|502|504/.test(r.webhook_last_error || '') ? '<p class="alert alert-warn">پاسخ سرور عمومی ناموفق است. سرویس برنامه و سلامت محلی و سپس پراکسی HTTPS را بررسی کنید. خطای قبلی ممکن است پس از رفع مشکل مدتی باقی بماند.</p>' : ''}<p class="cell-sub">برای تست، یک قانون فعال برای «قیمت» و در صورت نیاز قانونی جداگانه برای /start بسازید.</p>` });
        } catch (err) { UI.error(err.message); } finally { b.disabled = false; }
      };
    });
    el.querySelectorAll('[data-webhook-bot]').forEach((b) => {
      b.onclick = async () => {
        try { const r = await API.post(`/bots/${b.dataset.webhookBot}/webhook`, {}); UI.success('وبهوک تنظیم شد: ' + r.url); App.refresh(); }
        catch (e) { UI.error(e.message); }
      };
    });
    el.querySelectorAll('[data-del-webhook]').forEach((b) => {
      b.onclick = async () => { try { await API.post(`/bots/${b.dataset.delWebhook}/webhook/delete`); UI.success('وبهوک حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); } };
    });
    el.querySelectorAll('[data-default-bot]').forEach((b) => {
      b.onclick = async () => { try { await API.post(`/bots/${b.dataset.defaultBot}/set-default`); UI.success('ربات پیش‌فرض تغییر کرد'); App.refresh(); } catch (e) { UI.error(e.message); } };
    });
    el.querySelectorAll('[data-del-bot]').forEach((b) => {
      b.onclick = async () => {
        if (!(await UI.confirm('ربات حذف شود؟'))) return;
        try { await API.del(`/bots/${b.dataset.delBot}`); UI.success('ربات حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); }
      };
    });
  },
  openForm() {
    UI.modal({
      title: 'افزودن ربات تلگرام',
      body: `<form id="bot-form">
        <label class="field">نام نمایشی <small>مثلاً «ربات پشتیبانی»</small><input name="name" required placeholder="ربات اصلی"></label>
        <label class="field">توکن ربات <small>از @BotFather — مثل 123456:ABC-DEF…</small><input name="token" required class="mono" placeholder="123456789:AAH..."></label>
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
          <button class="btn btn-primary" type="submit">افزودن ربات</button>
        </div>
      </form>`,
      onOpen(body) {
        body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
        body.querySelector('#bot-form').onsubmit = async (e) => {
          e.preventDefault();
          try { await API.post('/bots', UI.formToObject(e.target)); UI.success('ربات اضافه شد'); UI.closeModal(); App.refresh(); }
          catch (err) { UI.error(err.message); }
        };
      },
    });
  },
};

/* ================= CHANNELS ================= */
Pages.channels = {
  title: 'کانال‌ها و گروه‌ها',
  actions: '<button class="btn btn-primary btn-sm" id="ch-add">+ افزودن کانال</button>',
  async render(el) {
    const [data, botsData] = await Promise.all([API.get('/channels'), API.get('/bots')]);
    el.innerHTML = `
      <div class="alert">📌 قبل از افزودن، ربات را در کانال/گروه <b>ادمین</b> کنید. شناسه کانال می‌تواند <code>@username</code> یا <code>-100…</code> باشد.</div>
      <div class="card">
        <div class="card-body no-pad">
          ${data.items.length ? `<div class="table-wrap"><table>
            <thead><tr><th>کانال</th><th>شناسه</th><th>نوع</th><th>اعضا</th><th>ربات</th><th>عملیات</th></tr></thead>
            <tbody>${data.items.map((c) => `<tr>
              <td><div class="cell-main">${UI.esc(c.title)}</div><div class="cell-sub">${UI.esc(c.description || '')}</div></td>
              <td class="mono">${UI.esc(c.chat_id)}</td>
              <td>${c.type === 'group' ? UI.badge('گروه', 'blue') : UI.badge('کانال', 'purple')}</td>
              <td>${UI.num(c.members_count)}</td>
              <td>${UI.esc(c.bot_name || '—')}</td>
              <td><div class="td-actions">
                <button class="icon-btn" title="همگام‌سازی با تلگرام" data-sync-ch="${c.id}">${Icons.refresh}</button>
                <a class="icon-btn" href="#/posts?channel=${c.id}" title="پست‌ها">📝</a>
                <button class="icon-btn" title="حذف" data-del-ch="${c.id}">${Icons.trash}</button>
              </div></td>
            </tr>`).join('')}</tbody></table></div>` : UI.empty('📢', 'هنوز کانالی اضافه نشده', '<button class="btn btn-primary btn-sm" style="margin-top:12px" id="ch-add-empty">+ افزودن کانال</button>')}
        </div>
      </div>`;

    const openForm = () => {
      const botOptions = '<option value="">— بدون ربات —</option>' + botsData.items.map((b) => `<option value="${b.id}">${UI.esc(b.name)} (@${UI.esc(b.username || '')})</option>`).join('');
      UI.modal({
        title: 'افزودن کانال / گروه',
        body: `<form id="ch-form">
          <div class="field-row">
            <label class="field">عنوان *<input name="title" required placeholder="کانال اخبار"></label>
            <label class="field">شناسه کانال * <small>@username یا -100…</small><input name="chat_id" required class="mono" placeholder="@my_channel"></label>
          </div>
          <div class="field-row">
            <label class="field">نوع<select name="type">${UI.options([['channel', 'کانال'], ['group', 'گروه']], 'channel')}</select></label>
            <label class="field">ربات متصل<select name="bot_id">${botOptions}</select></label>
          </div>
          <label class="field">یوزرنیم<input name="username" class="mono" placeholder="my_channel"></label>
          <label class="field">توضیحات<input name="description" placeholder="اختیاری"></label>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
            <button class="btn btn-primary" type="submit">افزودن کانال</button>
          </div>
        </form>`,
        onOpen(body) {
          body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
          body.querySelector('#ch-form').onsubmit = async (e) => {
            e.preventDefault();
            const payload = UI.formToObject(e.target);
            if (payload.bot_id === '') payload.bot_id = null;
            try { await API.post('/channels', payload); UI.success('کانال اضافه شد'); UI.closeModal(); App.refresh(); }
            catch (err) { UI.error(err.message); }
          };
        },
      });
    };
    [el.querySelector('#ch-add'), el.querySelector('#ch-add-empty'), document.querySelector('.topbar-actions #ch-add')].filter(Boolean).forEach((b) => { b.onclick = openForm; });
    el.querySelectorAll('[data-sync-ch]').forEach((b) => {
      b.onclick = async () => {
        b.textContent = '⏳';
        try { await API.post(`/channels/${b.dataset.syncCh}/sync`); UI.success('اطلاعات کانال به‌روز شد'); App.refresh(); }
        catch (e) { UI.error(e.message); b.textContent = '🔄'; }
      };
    });
    el.querySelectorAll('[data-del-ch]').forEach((b) => {
      b.onclick = async () => {
        if (!(await UI.confirm('کانال و همه پست‌های آن حذف شود؟'))) return;
        try { await API.del(`/channels/${b.dataset.delCh}`); UI.success('کانال حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); }
      };
    });
  },
};

/* ================= POSTS ================= */
Pages.posts = {
  title: 'پست‌ها',
  actions: '<button class="btn btn-primary btn-sm" id="post-add">+ پست جدید</button>',
  async render(el, ctx) {
    const channelFilter = ctx?.query?.channel || '';
    const [data, channels] = await Promise.all([API.get(`/posts${channelFilter ? `?channel_id=${channelFilter}` : ''}`), API.get('/channels')]);
    el.innerHTML = `
      <div class="toolbar">
        <select id="post-filter-ch">${UI.options([['', 'همه کانال‌ها'], ...channels.items.map((c) => [c.id, c.title])], channelFilter)}</select>
        <span class="spacer"></span>
      </div>
      <div class="card">
        <div class="card-body no-pad">
          ${data.items.length ? `<div class="table-wrap"><table>
            <thead><tr><th>متن</th><th>کانال</th><th>وضعیت</th><th>زمان انتشار</th><th></th></tr></thead>
            <tbody>${data.items.map((p) => `<tr>
              <td style="max-width:340px"><div class="cell-main" style="white-space:normal">${UI.esc((p.content || '').slice(0, 110))}${(p.content || '').length > 110 ? '…' : ''}</div>
                ${p.error ? `<div class="cell-sub" style="color:var(--red)">${UI.esc(p.error)}</div>` : ''}</td>
              <td>${UI.badge(p.channel_title || '—', 'purple')}</td>
              <td>${UI.statusBadge(p.status)}</td>
              <td class="cell-sub">${p.status === 'scheduled' ? UI.date(p.scheduled_at) : UI.date(p.published_at || p.created_at)}</td>
              <td><div class="td-actions">
                ${p.status !== 'published' ? `<button class="btn btn-success btn-xs" data-publish="${p.id}">🚀 انتشار</button>` : ''}
                ${p.status === 'published' ? `<button class="icon-btn" title="حذف از تلگرام" data-del-tg="${p.id}">${Icons.trash}</button>` : ''}
                <button class="icon-btn" title="ویرایش" data-edit-post="${p.id}">${Icons.edit}</button>
                <button class="icon-btn" title="حذف پست" data-del-post="${p.id}">✕</button>
              </div></td>
            </tr>`).join('')}</tbody></table></div>` : UI.empty('📝', 'هنوز پستی ساخته نشده', '<button class="btn btn-primary btn-sm" style="margin-top:12px" id="post-add-empty">+ ساخت اولین پست</button>')}
        </div>
      </div>`;

    const openForm = (post = null) => {
      if (!channels.items.length) { UI.error('ابتدا یک کانال اضافه کنید'); location.hash = '#/channels'; return; }
      UI.modal({
        title: post ? 'ویرایش پست' : 'پست جدید',
        size: 'modal-lg',
        body: `<form id="post-form">
          <label class="field">کانال *<select name="channel_id" required>${channels.items.map((c) => `<option value="${c.id}" ${post?.channel_id === c.id ? 'selected' : ''}>${UI.esc(c.title)}</option>`).join('')}</select></label>
          <label class="field">متن پست * <small>پشتیبانی از HTML تلگرام: &lt;b&gt; &lt;i&gt; &lt;a&gt;</small>
            <textarea name="content" required style="min-height:160px">${UI.esc(post?.content || '')}</textarea></label>
          <label class="field">لینک تصویر <small>اختیاری — لینک مستقیم عکس</small><input name="media_url" class="mono" value="${UI.esc(post?.media_url || '')}" placeholder="https://…/image.jpg"></label>
          <div class="field-row">
            <label class="field">وضعیت<select name="status">${UI.options([['draft', 'پیش‌نویس'], ['scheduled', 'زمان‌بندی'], ['published', 'انتشار فوری']], post?.status === 'published' ? 'draft' : (post?.status || 'draft'))}</select></label>
            <label class="field">زمان انتشار <small>برای زمان‌بندی</small><input name="scheduled_at" type="datetime-local"></label>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
            <button class="btn btn-primary" type="submit">${post ? 'ذخیره' : 'ساخت پست'}</button>
          </div>
        </form>`,
        onOpen(body) {
          body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
          body.querySelector('#post-form').onsubmit = async (e) => {
            e.preventDefault();
            const p = UI.formToObject(e.target);
            if (p.scheduled_at) p.scheduled_at = p.scheduled_at.replace('T', ' ') + ':00';
            try {
              if (post) await API.put(`/posts/${post.id}`, p);
              else await API.post('/posts', p);
              UI.success('پست ذخیره شد'); UI.closeModal(); App.refresh();
            } catch (err) { UI.error(err.message); }
          };
        },
      });
    };
    [el.querySelector('#post-add'), el.querySelector('#post-add-empty'), document.querySelector('.topbar-actions #post-add')].filter(Boolean).forEach((b) => { b.onclick = () => openForm(); });
    el.querySelector('#post-filter-ch').onchange = (e) => { location.hash = e.target.value ? `#/posts?channel=${e.target.value}` : '#/posts'; };
    el.querySelectorAll('[data-edit-post]').forEach((b) => { b.onclick = () => openForm(data.items.find((p) => p.id === Number(b.dataset.editPost))); });
    el.querySelectorAll('[data-publish]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true; b.textContent = '…';
        try { await API.post(`/posts/${b.dataset.publish}/publish`); UI.success('پست در کانال منتشر شد'); App.refresh(); }
        catch (e) { UI.error(e.message); b.disabled = false; b.textContent = '🚀 انتشار'; }
      };
    });
    el.querySelectorAll('[data-del-tg]').forEach((b) => {
      b.onclick = async () => {
        if (!(await UI.confirm('این پست از تلگرام حذف شود؟'))) return;
        try { await API.post(`/posts/${b.dataset.delTg}/delete-telegram`); UI.success('از تلگرام حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); }
      };
    });
    el.querySelectorAll('[data-del-post]').forEach((b) => {
      b.onclick = async () => {
        if (!(await UI.confirm('پست حذف شود؟'))) return;
        try { await API.del(`/posts/${b.dataset.delPost}`); UI.success('حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); }
      };
    });
  },
};

/* ================= CAMPAIGNS ================= */
Pages.campaigns = {
  title: 'کمپین‌ها (ارسال گروهی)',
  actions: '<button class="btn btn-primary btn-sm" id="camp-add">+ کمپین جدید</button>',
  async render(el) {
    const data = await API.get('/campaigns');
    el.innerHTML = `
      <div class="alert">🚀 ارسال پیام گروهی به کاربران فعال. برای تلگرام، کاربر باید آیدی عددی یا @username معتبر داشته باشد؛ برای واتساپ باید سشن متصل باشد.</div>
      <div class="card">
        <div class="card-body no-pad">
          ${data.items.length ? `<div class="table-wrap"><table>
            <thead><tr><th>نام</th><th>کانال</th><th>وضعیت</th><th>ارسال / کل</th><th>تاریخ</th><th></th></tr></thead>
            <tbody>${data.items.map((c) => `<tr>
              <td><div class="cell-main">${UI.esc(c.name)}</div><div class="cell-sub">${UI.esc((c.message || '').slice(0, 60))}…</div></td>
              <td>${c.channel === 'telegram' ? UI.badge('تلگرام', 'blue') : c.channel === 'whatsapp' ? UI.badge('واتساپ', 'green') : UI.badge('SMS', 'gray')}</td>
              <td>${UI.statusBadge(c.status)}</td>
              <td>${UI.num(c.sent)} / ${UI.num(c.total)} ${c.failed ? `<span style="color:var(--red)">(${UI.num(c.failed)} ناموفق)</span>` : ''}</td>
              <td class="cell-sub">${UI.date(c.sent_at || c.created_at)}</td>
              <td><div class="td-actions">
                ${c.status !== 'sending' ? `<button class="btn btn-success btn-xs" data-send-camp="${c.id}">🚀 ارسال</button>` : ''}
                <button class="icon-btn" title="گزارش ارسال" data-log-camp="${c.id}">📋</button>
                <button class="icon-btn" title="حذف" data-del-camp="${c.id}">${Icons.trash}</button>
              </div></td>
            </tr>`).join('')}</tbody></table></div>` : UI.empty('🚀', 'هنوز کمپینی نساخته‌اید', '<button class="btn btn-primary btn-sm" style="margin-top:12px" id="camp-add-empty">+ ساخت کمپین</button>')}
        </div>
      </div>`;

    const openForm = () => {
      UI.modal({
        title: 'کمپین جدید',
        size: 'modal-lg',
        body: `<form id="camp-form">
          <div class="field-row">
            <label class="field">نام کمپین *<input name="name" required placeholder="تخفیف تابستان"></label>
            <label class="field">کانال ارسال<select name="channel">${UI.options([['telegram', 'تلگرام'], ['whatsapp', 'واتساپ'], ['sms', 'SMS (صف ارسال)']], 'telegram')}</select></label>
          </div>
          <div class="field-row">
            <label class="field">مخاطبان<select name="audience">${UI.options([['all', 'همه کاربران فعال'], ['with_phone', 'دارای شماره تماس'], ['tagged', 'دارای تگ']], 'all')}</select></label>
            <label class="field">زمان‌بندی <small>اختیاری</small><input name="scheduled_at" type="datetime-local"></label>
          </div>
          <label class="field">متن پیام * <small>از {{name}} برای نام کاربر استفاده کنید</small>
            <textarea name="message" required style="min-height:140px">سلام {{name}} عزیز! 🎉</textarea></label>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
            <button class="btn btn-primary" type="submit">ساخت کمپین</button>
          </div>
        </form>`,
        onOpen(body) {
          body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
          body.querySelector('#camp-form').onsubmit = async (e) => {
            e.preventDefault();
            const p = UI.formToObject(e.target);
            if (p.scheduled_at) { p.scheduled_at = p.scheduled_at.replace('T', ' ') + ':00'; p.status = 'scheduled'; }
            try { await API.post('/campaigns', p); UI.success('کمپین ساخته شد'); UI.closeModal(); App.refresh(); }
            catch (err) { UI.error(err.message); }
          };
        },
      });
    };
    [el.querySelector('#camp-add'), el.querySelector('#camp-add-empty'), document.querySelector('.topbar-actions #camp-add')].filter(Boolean).forEach((b) => { b.onclick = openForm; });
    el.querySelectorAll('[data-send-camp]').forEach((b) => {
      b.onclick = async () => {
        if (!(await UI.confirm('کمپین همین الان برای همه مخاطبان ارسال شود؟'))) return;
        b.disabled = true; b.textContent = 'در حال ارسال…';
        try { const r = await API.post(`/campaigns/${b.dataset.sendCamp}/send`); UI.success(`ارسال انجام شد: ${UI.num(r.sent)} موفق، ${UI.num(r.failed)} ناموفق`); App.refresh(); }
        catch (e) { UI.error(e.message); b.disabled = false; b.textContent = '🚀 ارسال'; }
      };
    });
    el.querySelectorAll('[data-log-camp]').forEach((b) => {
      b.onclick = async () => {
        try {
          const d = await API.get(`/campaigns/${b.dataset.logCamp}`);
          UI.modal({
            title: `گزارش: ${d.campaign.name}`,
            size: 'modal-lg',
            body: d.logs.length ? `<div class="table-wrap" style="max-height:60vh;overflow:auto"><table>
              <thead><tr><th>گیرنده</th><th>کاربر</th><th>وضعیت</th><th>خطا</th></tr></thead>
              <tbody>${d.logs.map((l) => `<tr><td class="mono">${UI.esc(l.recipient || '—')}</td><td>${UI.esc(l.user_name || '—')}</td>
                <td>${l.status === 'sent' ? UI.badge('ارسال شد', 'green') : l.status === 'failed' ? UI.badge('ناموفق', 'red') : UI.badge(l.status, 'gray')}</td>
                <td class="cell-sub">${UI.esc(l.error || '')}</td></tr>`).join('')}</tbody></table></div>`
              : UI.empty('📋', 'گزارشی ثبت نشده'),
          });
        } catch (e) { UI.error(e.message); }
      };
    });
    el.querySelectorAll('[data-del-camp]').forEach((b) => {
      b.onclick = async () => {
        if (!(await UI.confirm('کمپین حذف شود؟'))) return;
        try { await API.del(`/campaigns/${b.dataset.delCamp}`); UI.success('حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); }
      };
    });
  },
};

/* ================= AUTO REPLIES ================= */
Pages['auto-replies'] = {
  title: 'پاسخ‌های خودکار',
  actions: '<button class="btn btn-primary btn-sm" id="ar-add">+ قانون جدید</button>',
  async render(el) {
    const [data, bots] = await Promise.all([API.get('/auto-replies'), API.get('/bots')]);
    el.innerHTML = `
      <div class="alert">💬 ابتدا قانون فعال برای ربات موردنظر بسازید (مثلاً کلمه «قیمت»). برای /start یک قانون جداگانه لازم است. سپس در بخش ربات‌ها «وضعیت دریافت» را بررسی کنید.</div>
      <div class="card">
        <div class="card-body no-pad">
          ${data.items.length ? `<div class="table-wrap"><table>
            <thead><tr><th>کلمه کلیدی</th><th>نوع تطبیق</th><th>پاسخ</th><th>ربات</th><th>استفاده</th><th>وضعیت</th><th></th></tr></thead>
            <tbody>${data.items.map((r) => `<tr>
              <td class="cell-main">${UI.esc(r.trigger_text)}</td>
              <td>${UI.badge({ contains: 'شامل باشد', exact: 'دقیق', starts: 'شروع شود با' }[r.match_type] || r.match_type, 'gray')}</td>
              <td style="max-width:260px;white-space:normal">${UI.esc((r.reply_text || '').slice(0, 80))}</td>
              <td>${UI.esc(r.bot_name || 'همه ربات‌ها')}</td>
              <td>${UI.num(r.hits)}</td>
              <td>${r.enabled ? UI.badge('فعال', 'green') : UI.badge('غیرفعال', 'gray')}</td>
              <td><div class="td-actions">
                <button class="icon-btn" aria-label="ویرایش قانون" title="ویرایش" data-edit-ar="${r.id}">${Icons.edit}</button>
                <button class="icon-btn" title="${r.enabled ? 'غیرفعال کردن' : 'فعال کردن'}" data-toggle-ar="${r.id}" data-enabled="${r.enabled}">${r.enabled ? Icons.pause : Icons.play}</button>
                <button class="icon-btn" title="حذف" data-del-ar="${r.id}">${Icons.trash}</button>
              </div></td>
            </tr>`).join('')}</tbody></table></div>` : UI.empty('💬', 'هنوز قانونی ندارید', '<button class="btn btn-primary btn-sm" style="margin-top:12px" id="ar-add-empty">+ قانون جدید</button>')}
        </div>
      </div>`;
    const openForm = (rule = null) => {
      UI.modal({
        title: rule ? 'ویرایش قانون پاسخ خودکار' : 'قانون پاسخ خودکار',
        body: `<form id="ar-form">
          <label class="field">کلمه کلیدی *<input name="trigger_text" required maxlength="500" value="${UI.esc(rule?.trigger_text || '')}" placeholder="قیمت"></label>
          <div class="field-row">
            <label class="field">نوع تطبیق<select name="match_type">${UI.options([['contains', 'شامل باشد'], ['exact', 'دقیقاً برابر'], ['starts', 'شروع شود با']], rule?.match_type || 'contains')}</select></label>
            <label class="field">ربات<select name="bot_id"><option value="">همه ربات‌ها</option>${bots.items.map((b) => `<option value="${b.id}" ${String(rule?.bot_id || '') === String(b.id) ? 'selected' : ''}>${UI.esc(b.name)}</option>`).join('')}</select></label>
          </div>
          <label class="field">متن پاسخ *<textarea name="reply_text" required maxlength="4096" placeholder="سلام! لیست قیمت‌ها: …">${UI.esc(rule?.reply_text || '')}</textarea></label>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
            <button class="btn btn-primary" type="submit">ذخیره قانون</button>
          </div>
        </form>`,
        onOpen(body) {
          body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
          body.querySelector('#ar-form').onsubmit = async (e) => {
            e.preventDefault();
            const p = UI.formToObject(e.target);
            if (p.bot_id === '') p.bot_id = null;
            try { if (rule) await API.put(`/auto-replies/${rule.id}`, p); else await API.post('/auto-replies', p); UI.success(rule ? 'قانون ویرایش شد' : 'قانون اضافه شد'); UI.closeModal(); App.refresh(); } catch (err) { UI.error(err.message); }
          };
        },
      });
    };
    [el.querySelector('#ar-add'), el.querySelector('#ar-add-empty'), document.querySelector('.topbar-actions #ar-add')].filter(Boolean).forEach((b) => { b.onclick = () => openForm(); });
    el.querySelectorAll('[data-edit-ar]').forEach((b) => { b.onclick = () => openForm(data.items.find((r) => String(r.id) === b.dataset.editAr)); });
    el.querySelectorAll('[data-toggle-ar]').forEach((b) => {
      b.onclick = async () => {
        try { await API.put(`/auto-replies/${b.dataset.toggleAr}`, { enabled: b.dataset.enabled === '1' ? 0 : 1 }); App.refresh(); }
        catch (e) { UI.error(e.message); }
      };
    });
    el.querySelectorAll('[data-del-ar]').forEach((b) => {
      b.onclick = async () => {
        if (!(await UI.confirm('قانون حذف شود؟'))) return;
        try { await API.del(`/auto-replies/${b.dataset.delAr}`); UI.success('حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); }
      };
    });
  },
};
