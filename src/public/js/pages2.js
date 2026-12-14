/* Page renderers (continued): whatsapp, landing builder, analytics, settings */

/* ================= WHATSAPP ================= */
Pages.whatsapp = {
  title: 'واتساپ',
  actions: '<button class="btn btn-primary btn-sm" id="wa-add">+ سشن جدید</button>',
  _poll: null,
  async render(el) {
    const data = await API.get('/whatsapp/sessions');
    const msgs = await API.get('/whatsapp/messages');
    const active = data.items.find((s) => s.status === 'qr') || data.items.find((s) => s.status === 'connecting') || data.items.find((s) => s.status === 'connected');
    el.innerHTML = `
      <div class="wa-grid">
        <div class="card">
          <div class="card-head"><h3>🟢 سشن‌های واتساپ</h3></div>
          <div class="card-body no-pad">
            ${data.items.length ? `<div class="table-wrap"><table>
              <thead><tr><th>نام</th><th>شماره</th><th>وضعیت</th><th></th></tr></thead>
              <tbody>${data.items.map((s) => `<tr>
                <td class="cell-main">${UI.esc(s.name)}</td>
                <td class="mono">${UI.esc(s.phone || '—')}</td>
                <td>${UI.statusBadge(s.status)}</td>
                <td><div class="td-actions">
                  ${s.status === 'disconnected' ? `<button class="btn btn-success btn-xs" data-wa-start="${s.id}">اتصال</button>` : ''}
                  ${s.status === 'connected' ? `<button class="btn btn-ghost btn-xs" data-wa-stop="${s.id}">قطع</button><button class="btn btn-danger btn-xs" data-wa-logout="${s.id}">خروج</button>` : ''}
                  ${s.status === 'qr' || s.status === 'connecting' ? `<button class="btn btn-ghost btn-xs" data-wa-stop="${s.id}">لغو</button>` : ''}
                  <button class="icon-btn" title="حذف سشن" data-del-wa="${s.id}">${Icons.trash}</button>
                </div></td>
              </tr>`).join('')}</tbody></table></div>` : UI.empty('🟢', 'هنوز سشن واتساپی ندارید', '<button class="btn btn-primary btn-sm" style="margin-top:12px" id="wa-add-empty">+ ساخت سشن و اتصال</button>')}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>📱 اتصال با QR</h3></div>
          <div class="card-body">
            ${active?.status === 'qr' && active.qr ? `
              <div class="qr-box">
                <div class="wa-status-banner wa-banner-qr">📷 QR را با WhatsApp > Linked Devices اسکن کنید</div>
                <div class="qr-frame"><img src="${UI.esc(active.qr)}" alt="QR"></div>
                <div class="cell-sub">سشن: ${UI.esc(active.name)} — این کد هر چند ثانیه تازه می‌شود</div>
              </div>`
            : active?.status === 'connected' ? `
              <div class="qr-box">
                <div class="wa-status-banner wa-banner-connected">✅ متصل به شماره ${UI.esc(active.phone || '—')}</div>
                <p class="cell-sub">می‌توانید از بخش کمپین‌ها یا ارسال مستقیم پیام بفرستید.</p>
              </div>`
            : active?.status === 'connecting' ? `
              <div class="qr-box">
                <div class="wa-status-banner wa-banner-qr">⏳ در حال اتصال و دریافت QR…</div>
                <div class="qr-frame" style="font-size:28px">⏳</div>
              </div>`
            : `<div class="qr-box"><div class="wa-status-banner wa-banner-off">هیچ سشن فعالی وجود ندارد</div>
                <p class="cell-sub">یک سشن بسازید و دکمه «اتصال» را بزنید تا QR نمایش داده شود.</p></div>`}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>✉️ ارسال سریع پیام واتساپ</h3></div>
        <div class="card-body">
          <form id="wa-send-form">
            <div class="field-row">
              <label class="field">شماره گیرنده * <small>با کد کشور</small><input name="to" class="mono" placeholder="989121234567" required></label>
              <label class="field">سشن<select name="session_id">${data.items.map((s) => `<option value="${s.id}" ${s.status === 'connected' ? 'selected' : ''}>${UI.esc(s.name)}</option>`).join('')}</select></label>
            </div>
            <label class="field">متن پیام *<textarea name="text" required placeholder="سلام!"></textarea></label>
            <div class="form-actions"><button class="btn btn-primary" type="submit">ارسال پیام</button></div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>📨 پیام‌های اخیر واتساپ</h3></div>
        <div class="card-body no-pad">
          ${msgs.items.length ? `<div class="table-wrap" style="max-height:340px;overflow:auto"><table>
            <thead><tr><th>جهت</th><th>طرف مقابل</th><th>متن</th><th>وضعیت</th><th>زمان</th></tr></thead>
            <tbody>${msgs.items.map((m) => `<tr>
              <td>${m.direction === 'in' ? UI.badge('دریافتی', 'blue') : UI.badge('ارسالی', 'green')}</td>
              <td class="mono">${UI.esc(m.to_number || m.from_number || '—')}</td>
              <td style="max-width:280px;white-space:normal">${UI.esc((m.text || '').slice(0, 90))}</td>
              <td>${UI.statusBadge(m.status)}</td>
              <td class="cell-sub">${UI.date(m.created_at)}</td>
            </tr>`).join('')}</tbody></table></div>` : UI.empty('📨', 'هنوز پیامی رد و بدل نشده')}
        </div>
      </div>`;

    const openAdd = () => {
      UI.modal({
        title: 'سشن واتساپ جدید',
        body: `<form id="wa-form">
          <label class="field">نام سشن *<input name="name" required placeholder="شماره پشتیبانی"></label>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
            <button class="btn btn-primary" type="submit">ساخت و اتصال</button>
          </div>
        </form>`,
        onOpen(body) {
          body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
          body.querySelector('#wa-form').onsubmit = async (e) => {
            e.preventDefault();
            try {
              const s = await API.post('/whatsapp/sessions', UI.formToObject(e.target));
              await API.post(`/whatsapp/sessions/${s.id}/start`);
              UI.success('سشن ساخته شد؛ در حال دریافت QR…'); UI.closeModal(); App.refresh();
            } catch (err) { UI.error(err.message); }
          };
        },
      });
    };
    [el.querySelector('#wa-add'), el.querySelector('#wa-add-empty'), document.querySelector('.topbar-actions #wa-add')].filter(Boolean).forEach((b) => { b.onclick = openAdd; });
    el.querySelectorAll('[data-wa-start]').forEach((b) => { b.onclick = async () => { try { await API.post(`/whatsapp/sessions/${b.dataset.waStart}/start`); UI.success('در حال اتصال…'); App.refresh(); } catch (e) { UI.error(e.message); } }; });
    el.querySelectorAll('[data-wa-stop]').forEach((b) => { b.onclick = async () => { try { await API.post(`/whatsapp/sessions/${b.dataset.waStop}/stop`); UI.success('قطع شد'); App.refresh(); } catch (e) { UI.error(e.message); } }; });
    el.querySelectorAll('[data-wa-logout]').forEach((b) => { b.onclick = async () => { if (!(await UI.confirm('از حساب واتساپ خارج شود؟'))) return; try { await API.post(`/whatsapp/sessions/${b.dataset.waLogout}/logout`); UI.success('خارج شد'); App.refresh(); } catch (e) { UI.error(e.message); } }; });
    el.querySelectorAll('[data-del-wa]').forEach((b) => { b.onclick = async () => { if (!(await UI.confirm('سشن حذف شود؟'))) return; try { await API.del(`/whatsapp/sessions/${b.dataset.delWa}`); UI.success('حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); } }; });
    el.querySelector('#wa-send-form').onsubmit = async (e) => {
      e.preventDefault();
      try { await API.post('/whatsapp/send', UI.formToObject(e.target)); UI.success('پیام ارسال شد'); e.target.reset(); App.refresh(); }
      catch (err) { UI.error(err.message); }
    };

    clearInterval(this._poll);
    const hasPending = data.items.some((s) => s.status === 'qr' || s.status === 'connecting');
    if (hasPending) this._poll = setInterval(() => { if (location.hash.startsWith('#/whatsapp')) App.refresh(); }, 3000);
  },
};

/* ================= LANDING PAGES ================= */
Pages.landing = {
  title: 'لندینگ‌ها',
  actions: '<button class="btn btn-primary btn-sm" id="lp-add">+ لندینگ جدید</button>',
  async render(el) {
    const data = await API.get('/landing');
    el.innerHTML = `
      <div class="card">
        <div class="card-body no-pad">
          ${data.items.length ? `<div class="table-wrap"><table>
            <thead><tr><th>عنوان</th><th>اسلاگ</th><th>وضعیت</th><th>بازدید</th><th>ثبت‌نام</th><th>لینک عمومی</th><th></th></tr></thead>
            <tbody>${data.items.map((p) => `<tr>
              <td class="cell-main">${UI.esc(p.title)}</td>
              <td class="mono">/p/${UI.esc(p.slug)}</td>
              <td>${p.published ? UI.badge('منتشر شده', 'green') : UI.badge('پیش‌نویس', 'gray')}</td>
              <td>${UI.num(p.visits)}</td>
              <td>${UI.num(p.submissions)}</td>
              <td><button class="btn btn-ghost btn-xs" data-copy-lp="${UI.esc(p.slug)}">📋 کپی لینک</button></td>
              <td><div class="td-actions">
                <a class="btn btn-ghost btn-xs" href="#/landing/${p.id}">🧩 ویرایشگر</a>
                <button class="icon-btn" title="${p.published ? 'لغو انتشار' : 'انتشار'}" data-pub-lp="${p.id}">${p.published ? '🔒' : '🚀'}</button>
                <button class="icon-btn" title="حذف" data-del-lp="${p.id}">${Icons.trash}</button>
              </div></td>
            </tr>`).join('')}</tbody></table></div>` : UI.empty('🧩', 'هنوز لندینگی نساخته‌اید', '<button class="btn btn-primary btn-sm" style="margin-top:12px" id="lp-add-empty">+ ساخت اولین لندینگ</button>')}
        </div>
      </div>`;
    const openAdd = () => {
      UI.modal({
        title: 'لندینگ جدید',
        body: `<form id="lp-form">
          <label class="field">عنوان *<input name="title" required placeholder="ثبت‌نام دوره رایگان"></label>
          <label class="field">اسلاگ * <small>آدرس: /p/your-slug</small><input name="slug" required class="mono" placeholder="register"></label>
          <label class="field">توضیح کوتاه<input name="description" placeholder="اختیاری"></label>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
            <button class="btn btn-primary" type="submit">ساخت و ویرایش</button>
          </div>
        </form>`,
        onOpen(body) {
          body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
          body.querySelector('#lp-form').onsubmit = async (e) => {
            e.preventDefault();
            try {
              const p = await API.post('/landing', UI.formToObject(e.target));
              UI.closeModal(); UI.success('لندینگ ساخته شد'); location.hash = `#/landing/${p.id}`;
            } catch (err) { UI.error(err.message); }
          };
        },
      });
    };
    [el.querySelector('#lp-add'), el.querySelector('#lp-add-empty'), document.querySelector('.topbar-actions #lp-add')].filter(Boolean).forEach((b) => { b.onclick = openAdd; });
    el.querySelectorAll('[data-copy-lp]').forEach((b) => { b.onclick = () => UI.copy(`${location.origin}${API.base}/p/${b.dataset.copyLp}`); });
    el.querySelectorAll('[data-pub-lp]').forEach((b) => { b.onclick = async () => { try { const r = await API.post(`/landing/${b.dataset.pubLp}/publish`); UI.success(r.published ? 'منتشر شد' : 'از حالت انتشار خارج شد'); App.refresh(); } catch (e) { UI.error(e.message); } }; });
    el.querySelectorAll('[data-del-lp]').forEach((b) => { b.onclick = async () => { if (!(await UI.confirm('لندینگ و آمار آن حذف شود؟'))) return; try { await API.del(`/landing/${b.dataset.delLp}`); UI.success('حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); } }; });
  },
};

const BLOCK_TYPES = {
  hero: { icon: '🎯', label: 'هیرو (بنر اصلی)', fields: [['title', 'عنوان اصلی'], ['subtitle', 'زیرعنوان'], ['cta', 'متن دکمه'], ['cta_link', 'لینک دکمه'], ['image', 'لینک تصویر پس‌زمینه']] },
  features: { icon: '✨', label: 'ویژگی‌ها', fields: [['title', 'عنوان بخش'], ['items', 'ویژگی‌ها (هر خط یک مورد)']] },
  text: { icon: '📄', label: 'متن', fields: [['title', 'عنوان (اختیاری)'], ['body', 'متن']] },
  form: { icon: '📝', label: 'فرم ثبت‌نام', fields: [['title', 'عنوان فرم'], ['description', 'توضیح'], ['button', 'متن دکمه ارسال'], ['fields', 'فیلدها (با کاما: name,phone,email,message)']] },
  gallery: { icon: '🖼', label: 'گالری تصاویر', fields: [['title', 'عنوان'], ['images', 'لینک تصاویر (هر خط یک لینک)']] },
  cta: { icon: '🚀', label: 'دعوت به اقدام', fields: [['title', 'عنوان'], ['subtitle', 'زیرعنوان'], ['button', 'متن دکمه'], ['link', 'لینک دکمه (اختیاری)'], ['telegram', 'آیدی تلگرام برای دکمه (اختیاری)']] },
  contact: { icon: '📞', label: 'اطلاعات تماس', fields: [['title', 'عنوان'], ['phone', 'تلفن'], ['email', 'ایمیل'], ['address', 'آدرس']] },
};

/* Landing builder page: #/landing/:id */
Pages['landing-builder'] = {
  title: 'ویرایشگر لندینگ',
  async render(el, ctx) {
    const id = ctx.params.id;
    const data = await API.get(`/landing/${id}`);
    const page = data.page;
    const blocks = page.blocks || [];
    const blockHtml = (b, i) => {
      const t = BLOCK_TYPES[b.type] || { icon: '🧩', label: b.type };
      const preview = Object.entries(b).filter(([k]) => k !== 'type').map(([, v]) => v).join(' · ').slice(0, 90);
      return `<div class="block-item">
        <span class="block-type-icon">${t.icon}</span>
        <div class="block-meta"><strong>${t.label}</strong><small>${UI.esc(preview || '—')}</small></div>
        <button class="icon-btn" data-up-block="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="icon-btn" data-down-block="${i}" ${i === blocks.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="icon-btn" title="ویرایش بلوک" data-edit-block="${i}">${Icons.edit}</button>
        <button class="icon-btn" title="حذف بلوک" data-del-block="${i}">${Icons.trash}</button>
      </div>`;
    };
    el.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h3>${UI.esc(page.title)} <span class="cell-sub">— /p/${UI.esc(page.slug)}</span></h3>
          <div style="display:flex;gap:8px">
            <button class="btn btn-ghost btn-sm" id="lb-preview">👁 پیش‌نمایش</button>
            <button class="btn btn-ghost btn-sm" id="lb-copy">📋 کپی لینک</button>
            <button class="btn btn-primary btn-sm" id="lb-publish">${page.published ? '🔒 لغو انتشار' : '🚀 انتشار'}</button>
          </div>
        </div>
        <div class="card-body">
          <div class="grid grid-2" style="margin-bottom:14px">
            <div class="kv"><span>وضعیت</span><span>${page.published ? UI.badge('منتشر شده', 'green') : UI.badge('پیش‌نویس', 'gray')}</span></div>
            <div class="kv"><span>بازدید / ثبت‌نام</span><span>${UI.num(page.visits)} / ${UI.num(page.submissions)}</span></div>
          </div>
          <div class="blocks-list" id="blocks-list">${blocks.length ? blocks.map(blockHtml).join('') : UI.empty('🧩', 'هنوز بلوکی به صفحه اضافه نکرده‌اید')}</div>
          <div class="block-add-bar" style="margin-top:14px">
            ${Object.entries(BLOCK_TYPES).map(([type, t]) => `<button class="btn btn-ghost btn-sm" data-add-block="${type}">${t.icon} + ${t.label}</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <div class="card-head"><h3>📥 ثبت‌نام‌های این صفحه</h3></div>
          <div class="card-body no-pad">
            ${data.submissions.length ? `<div class="table-wrap" style="max-height:320px;overflow:auto"><table>
              <thead><tr><th>نام</th><th>تماس</th><th>پیام</th><th>تاریخ</th></tr></thead>
              <tbody>${data.submissions.map((s) => `<tr>
                <td class="cell-main">${UI.esc(s.name || '—')}</td>
                <td class="mono cell-sub">${UI.esc(s.phone || '')}<br>${UI.esc(s.email || '')}</td>
                <td style="white-space:normal">${UI.esc((s.message || '').slice(0, 70))}</td>
                <td class="cell-sub">${UI.dateShort(s.created_at)}</td>
              </tr>`).join('')}</tbody></table></div>` : UI.empty('📥', 'هنوز ثبت‌نامی نداشته')}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>⚙️ تنظیمات صفحه</h3></div>
          <div class="card-body">
            <form id="lb-settings">
              <label class="field">عنوان<input name="title" value="${UI.esc(page.title)}"></label>
              <label class="field">اسلاگ<input name="slug" class="mono" value="${UI.esc(page.slug)}"></label>
              <label class="field">توضیح متا <small>برای SEO</small><input name="description" value="${UI.esc(page.description || '')}"></label>
              <div class="form-actions"><button class="btn btn-ghost btn-sm" type="submit">ذخیره تنظیمات</button></div>
            </form>
          </div>
        </div>
      </div>`;

    const reload = () => App.refresh();
    const saveBlocks = async (newBlocks) => {
      await API.put(`/landing/${page.id}`, { blocks: newBlocks });
      reload();
    };
    el.querySelectorAll('[data-add-block]').forEach((b) => {
      b.onclick = () => {
        const type = b.dataset.addBlock;
        const t = BLOCK_TYPES[type];
        const blank = { type };
        t.fields.forEach(([k]) => { blank[k] = ''; });
        this.openBlockModal(type, blank, blocks.length, saveBlocks, blocks);
      };
    });
    el.querySelectorAll('[data-edit-block]').forEach((b) => {
      b.onclick = () => { const i = Number(b.dataset.editBlock); this.openBlockModal(blocks[i].type, blocks[i], i, saveBlocks, blocks); };
    });
    el.querySelectorAll('[data-del-block]').forEach((b) => {
      b.onclick = async () => { blocks.splice(Number(b.dataset.delBlock), 1); await saveBlocks(blocks); };
    });
    el.querySelectorAll('[data-up-block]').forEach((b) => {
      b.onclick = async () => { const i = Number(b.dataset.upBlock); [blocks[i - 1], blocks[i]] = [blocks[i], blocks[i - 1]]; await saveBlocks(blocks); };
    });
    el.querySelectorAll('[data-down-block]').forEach((b) => {
      b.onclick = async () => { const i = Number(b.dataset.downBlock); [blocks[i + 1], blocks[i]] = [blocks[i], blocks[i + 1]]; await saveBlocks(blocks); };
    });
    el.querySelector('#lb-publish').onclick = async () => { try { const r = await API.post(`/landing/${page.id}/publish`); UI.success(r.published ? 'منتشر شد' : 'لغو انتشار شد'); reload(); } catch (e) { UI.error(e.message); } };
    el.querySelector('#lb-preview').onclick = () => window.open(`${API.base}/p/${page.slug}`, '_blank');
    el.querySelector('#lb-copy').onclick = () => UI.copy(`${location.origin}${API.base}/p/${page.slug}`);
    el.querySelector('#lb-settings').onsubmit = async (e) => {
      e.preventDefault();
      try { await API.put(`/landing/${page.id}`, UI.formToObject(e.target)); UI.success('ذخیره شد'); reload(); } catch (err) { UI.error(err.message); }
    };
  },
  openBlockModal(type, block, index, saveBlocks, blocks) {
    const t = BLOCK_TYPES[type];
    UI.modal({
      title: `${t.icon} ${t.label}`,
      size: 'modal-lg',
      body: `<form id="block-form">
        ${t.fields.map(([key, label]) => {
          const isMulti = ['body', 'items', 'images'].includes(key);
          return `<label class="field">${label}${isMulti ? `<textarea name="${key}" style="min-height:90px">${UI.esc(block[key] || '')}</textarea>` : `<input name="${key}" value="${UI.esc(block[key] || '')}">`}</label>`;
        }).join('')}
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
          <button class="btn btn-primary" type="submit">ذخیره بلوک</button>
        </div>
      </form>`,
      onOpen(body) {
        body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
        body.querySelector('#block-form').onsubmit = async (e) => {
          e.preventDefault();
          const values = UI.formToObject(e.target);
          const updated = { type, ...values };
          if (index >= blocks.length) blocks.push(updated); else blocks[index] = updated;
          UI.closeModal();
          try { await saveBlocks(blocks); UI.success('بلوک ذخیره شد'); } catch (err) { UI.error(err.message); }
        };
      },
    });
  },
};

/* ================= ANALYTICS ================= */
Pages.analytics = {
  title: 'آنالیتیکس',
  async render(el) {
    const d = await API.get('/analytics/overview?days=14');
    const total = (key) => d.series.reduce((sum, day) => sum + Number(day[key] || 0), 0);
    el.innerHTML = `
      <div class="section-heading"><div><span>گزارش عملکرد</span><h3>آمار ۱۴ روز اخیر</h3></div><p>براساس داده‌های ثبت‌شده در پنل</p></div>
      <div class="grid grid-4">
        ${[['بازدید لندینگ', 'visits', '◉'], ['ثبت‌نام لندینگ', 'submissions', '✦'], ['کاربران جدید', 'new_users', '♙'], ['پیام ورودی تلگرام', 'telegram_messages', '✉']].map(([label, key, icon]) => `<div class="card stat-card"><div class="stat-top"><span class="stat-icon">${icon}</span></div><div class="stat-value">${UI.num(total(key))}</div><div class="stat-label">${label}</div></div>`).join('')}
      </div>
      <div class="card">
        <div class="card-head"><h3>📈 روند ۱۴ روز اخیر</h3></div>
        <div class="card-body">
          ${UI.lineChart([
            { name: 'بازدید لندینگ', color: '#7c5cff', data: d.series.map((x) => x.visits) },
            { name: 'ثبت‌نام لندینگ', color: '#22c55e', data: d.series.map((x) => x.submissions) },
            { name: 'کاربر جدید', color: '#229ed9', data: d.series.map((x) => x.new_users) },
            { name: 'پیام تلگرام', color: '#f59e0b', data: d.series.map((x) => x.telegram_messages) },
          ], d.series.map((x) => UI.dateShort(x.date)))}
        </div>
      </div>
      <div class="grid grid-3">
        <div class="card">
          <div class="card-head"><h3>🏆 صفحات برتر</h3></div>
          <div class="card-body no-pad">${d.topPages.length ? `<div class="table-wrap"><table>
            <thead><tr><th>صفحه</th><th>بازدید</th><th>ثبت‌نام</th></tr></thead>
            <tbody>${d.topPages.map((p) => `<tr><td class="cell-main">${UI.esc(p.title)}<div class="cell-sub mono">/p/${UI.esc(p.slug)}</div></td><td>${UI.num(p.visits)}</td><td>${UI.num(p.submissions)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('🧩', 'صفحه‌ای ندارید')}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>📊 منابع کاربران</h3></div>
          <div class="card-body no-pad">${d.sources.length ? `<div class="table-wrap"><table>
            <thead><tr><th>منبع</th><th>تعداد</th></tr></thead>
            <tbody>${d.sources.map((s) => `<tr><td>${UI.badge(s.source || 'نامشخص', 'blue')}</td><td>${UI.num(s.c)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('👥', 'داده‌ای نیست')}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>🔔 رویدادهای پرتکرار</h3></div>
          <div class="card-body no-pad">${d.topEvents.length ? `<div class="table-wrap"><table>
            <thead><tr><th>رویداد</th><th>تعداد</th></tr></thead>
            <tbody>${d.topEvents.map((x) => `<tr><td class="mono">${UI.esc(x.event)}</td><td>${UI.num(x.c)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('🔔', 'رویدادی ثبت نشده')}</div>
        </div>
      </div>`;
  },
};

/* ================= SETTINGS ================= */
Pages.settings = {
  title: 'تنظیمات',
  async render(el) {
    const [data, admins] = await Promise.all([API.get('/settings'), API.get('/settings/admins')]);
    const s = data.settings;
    el.innerHTML = `
      <div class="grid grid-2">
        <div class="card">
          <div class="card-head"><h3>⚙️ تنظیمات کلی</h3></div>
          <div class="card-body">
            <form id="set-form">
              <label class="field">نام سایت<input name="site_name" value="${UI.esc(s.site_name || '')}"></label>
              <label class="field">آدرس عمومی (Public URL) <small>آدرس کامل HTTPS شامل زیرمسیر، بدون /api یا مسیر وبهوک</small><input name="public_url" class="mono" dir="ltr" type="url" value="${UI.esc(s.public_url || '')}" placeholder="https://insta.amirrezasalehi.ir/telegram"></label>
              <div class="url-suggestion"><span>آدرس پیشنهادی این پروژه: <bdi>https://insta.amirrezasalehi.ir/telegram</bdi></span><button type="button" class="btn btn-ghost btn-sm" id="use-project-url">استفاده از آدرس</button></div>
              <p class="cell-sub">پس از ذخیره، برای هر ربات وبهوک را دوباره تنظیم کنید. تنظیم آدرس به‌تنهایی Nginx و HTTPS را راه‌اندازی نمی‌کند.</p>
              <div class="field-row">
                <label class="field">منطقه زمانی<input name="timezone" value="${UI.esc(s.timezone || 'Asia/Tehran')}"></label>
                <label class="field">تلفن پشتیبانی<input name="support_phone" value="${UI.esc(s.support_phone || '')}"></label>
              </div>
              <div class="form-actions"><button class="btn btn-primary" type="submit">ذخیره تنظیمات</button></div>
            </form>
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h3>🔑 تغییر رمز عبور</h3></div>
          <div class="card-body">
            <form id="pw-form">
              <label class="field">رمز عبور جدید <small>حداقل ۶ کاراکتر</small><input name="newPassword" type="password" required minlength="6"></label>
              <div class="form-actions"><button class="btn btn-primary" type="submit">تغییر رمز</button></div>
            </form>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>👤 ادمین‌ها</h3><button class="btn btn-primary btn-sm" id="admin-add">+ ادمین جدید</button></div>
        <div class="card-body no-pad">
          <div class="table-wrap"><table>
            <thead><tr><th>نام کاربری</th><th>نقش</th><th>تاریخ ساخت</th><th></th></tr></thead>
            <tbody>${admins.items.map((a) => `<tr>
              <td class="cell-main">${UI.esc(a.username)}</td>
              <td>${UI.statusBadge(a.role)}</td>
              <td class="cell-sub">${UI.date(a.created_at)}</td>
              <td>${admins.items.length > 1 ? `<button class="icon-btn" title="حذف ادمین" data-del-admin="${a.id}">${Icons.trash}</button>` : ''}</td>
            </tr>`).join('')}</tbody></table></div>
        </div>
      </div>`;

    el.querySelector('#use-project-url').onclick = () => { el.querySelector('#set-form [name=public_url]').value = 'https://insta.amirrezasalehi.ir/telegram'; };
    el.querySelector('#set-form').onsubmit = async (e) => {
      e.preventDefault();
      try { await API.put('/settings', UI.formToObject(e.target)); UI.success('تنظیمات ذخیره شد'); } catch (err) { UI.error(err.message); }
    };
    el.querySelector('#pw-form').onsubmit = async (e) => {
      e.preventDefault();
      try { await API.post('/auth/change-password', UI.formToObject(e.target)); UI.success('رمز عبور تغییر کرد'); e.target.reset(); } catch (err) { UI.error(err.message); }
    };
    el.querySelector('#admin-add').onclick = () => {
      UI.modal({
        title: 'ادمین جدید',
        body: `<form id="admin-form">
          <label class="field">نام کاربری *<input name="username" required></label>
          <label class="field">رمز عبور *<input name="password" type="password" required minlength="6"></label>
          <div class="form-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>انصراف</button>
            <button class="btn btn-primary" type="submit">افزودن</button>
          </div>
        </form>`,
        onOpen(body) {
          body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => UI.closeModal(); });
          body.querySelector('#admin-form').onsubmit = async (e) => {
            e.preventDefault();
            try { await API.post('/settings/admins', UI.formToObject(e.target)); UI.closeModal(); UI.success('ادمین اضافه شد'); App.refresh(); } catch (err) { UI.error(err.message); }
          };
        },
      });
    };
    el.querySelectorAll('[data-del-admin]').forEach((b) => {
      b.onclick = async () => { if (!(await UI.confirm('ادمین حذف شود؟'))) return; try { await API.del(`/settings/admins/${b.dataset.delAdmin}`); UI.success('حذف شد'); App.refresh(); } catch (e) { UI.error(e.message); } };
    });
  },
};

/* ================= BOT INBOX ================= */
Pages.inbox = {
  title: 'صندوق گفتگو',
  selected: null,
  async render(el) {
    const { items } = await API.get('/inbox');
    const selected = this.selected && items.find((x) => String(x.bot_id) === this.selected.bot && x.chat_id === this.selected.chat);
    el.innerHTML = `<div class="inbox-intro"><div><span>مرکز ارتباط با مشتریان</span><h3>گفتگوهای ربات</h3><p>پیام‌های دریافت‌شده توسط ربات‌های تلگرام و پاسخ اپراتور در یک جا.</p></div><button class="btn btn-ghost btn-sm" id="inbox-refresh">↻ بروزرسانی</button></div>
      <div class="inbox-layout card"><aside class="inbox-list"><div class="inbox-list-head">گفتگوها <span>${UI.num(items.length)}</span></div><div class="inbox-search"><input type="search" id="inbox-search" placeholder="جستجو در گفتگوها…" aria-label="جستجو در گفتگوها"></div>
      ${items.length ? items.map((x, i) => `<button class="inbox-contact ${selected === x ? 'selected' : ''}" data-conversation="${i}"><span class="inbox-avatar">✉</span><span class="inbox-contact-copy"><strong>${UI.esc(x.bot_name)}</strong><small dir="ltr">${UI.esc(x.chat_id)}</small><span>${UI.esc(x.last_text || 'پیام بدون متن')}</span></span><time>${UI.dateShort(x.created_at)}</time></button>`).join('') : '<div class="inbox-empty">هنوز پیامی از ربات‌ها دریافت نشده است.</div>'}</aside>
      <section class="inbox-thread" id="inbox-thread"><div class="inbox-empty">یک گفتگو را برای مشاهدهٔ پیام‌ها انتخاب کنید.</div></section></div>
      <p class="inbox-note">این بخش پیام‌های دریافتی ربات‌ها را نمایش می‌دهد؛ حساب شخصی تلگرام به اتصال جداگانه نیاز دارد.</p>`;
    document.getElementById('inbox-refresh').onclick = () => App.refresh();
    el.querySelector('#inbox-search').oninput = (e) => { const q = e.target.value.trim().toLocaleLowerCase(); el.querySelectorAll('[data-conversation]').forEach((b) => { b.hidden = !b.textContent.toLocaleLowerCase().includes(q); }); };
    el.querySelectorAll('[data-conversation]').forEach((button) => {
      button.onclick = () => { const x = items[Number(button.dataset.conversation)]; this.selected = { bot: String(x.bot_id), chat: x.chat_id }; App.refresh(); };
    });
    if (!selected) return;
    const thread = document.getElementById('inbox-thread');
    const endpoint = `/inbox/${encodeURIComponent(selected.bot_id)}/${encodeURIComponent(selected.chat_id)}`;
    const messages = await API.get(endpoint);
    thread.innerHTML = `<div class="inbox-thread-head"><span class="inbox-avatar">✉</span><div><strong>${UI.esc(selected.bot_name)}</strong><small dir="ltr">${UI.esc(selected.chat_id)}</small></div></div>
      <div class="inbox-messages">${messages.items.map((m) => `<div class="message-bubble ${m.direction === 'out' ? 'out' : ''}"><div>${UI.esc(m.text || 'پیام بدون متن')}</div><time>${UI.date(m.created_at)}</time></div>`).join('')}</div>
      <form class="inbox-compose" id="inbox-compose"><input name="text" maxlength="4096" required placeholder="پاسخ خود را بنویسید…" aria-label="متن پاسخ"><button class="btn btn-primary" type="submit">ارسال پیام ←</button></form>`;
    const area = thread.querySelector('.inbox-messages'); area.scrollTop = area.scrollHeight;
    thread.querySelector('#inbox-compose').onsubmit = async (e) => {
      e.preventDefault(); const input = e.currentTarget.elements.text; const button = e.currentTarget.querySelector('button');
      button.disabled = true;
      try { await API.post(endpoint, { text: input.value }); await App.refresh(); }
      catch (err) { UI.toast(err.message, 'error'); button.disabled = false; }
    };
  },
};
