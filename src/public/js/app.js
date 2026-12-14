/* App shell: router, auth, sidebar, theme, command palette */
const App = {
  currentPage: null,
  admin: null,

  routes() {
    return {
      dashboard: Pages.dashboard,
      users: Pages.users,
      inbox: Pages.inbox,
      bots: Pages.bots,
      channels: Pages.channels,
      posts: Pages.posts,
      campaigns: Pages.campaigns,
      'auto-replies': Pages['auto-replies'],
      whatsapp: Pages.whatsapp,
      landing: Pages.landing,
      'landing-builder': Pages['landing-builder'],
      analytics: Pages.analytics,
      settings: Pages.settings,
    };
  },

  /* ---------- Theme ---------- */
  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('teligram_theme', theme); } catch { /* ignore */ }
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  },
  toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    this.applyTheme(cur);
  },

  /* ---------- Sidebar collapse ---------- */
  applyCollapsed(collapsed) {
    const shell = document.getElementById('app-shell');
    if (!shell) return;
    shell.classList.toggle('sidebar-collapsed', collapsed);
    try { localStorage.setItem('teligram_sidebar_collapsed', collapsed ? '1' : '0'); } catch { /* ignore */ }
  },

  /* ---------- Command palette ---------- */
  initPalette() {
    const root = document.getElementById('palette-root');
    const input = document.getElementById('palette-input');
    const list = document.getElementById('palette-list');
    const items = [
      ['داشبورد', 'dashboard', '#/dashboard', '📊'],
      ['کاربران', 'users', '#/users', '👥'],
      ['صندوق گفتگو', 'inbox', '#/inbox', '✉️'],
      ['ربات‌های تلگرام', 'bots', '#/bots', '🤖'],
      ['کانال‌ها و گروه‌ها', 'channels', '#/channels', '📢'],
      ['پست‌ها', 'posts', '#/posts', '📝'],
      ['پاسخ‌های خودکار', 'auto-replies', '#/auto-replies', '💬'],
      ['کمپین‌ها (ارسال گروهی)', 'campaigns', '#/campaigns', '🚀'],
      ['واتساپ', 'whatsapp', '#/whatsapp', '🟢'],
      ['لندینگ‌ها', 'landing', '#/landing', '🧩'],
      ['آنالیتیکس', 'analytics', '#/analytics', '📈'],
      ['تنظیمات', 'settings', '#/settings', '⚙️'],
    ];
    let filtered = items;
    let cursor = 0;

    const renderList = () => {
      list.innerHTML = filtered.length
        ? filtered.map(([label, key, href, icon], i) => `
            <a href="${href}" data-pal-item style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:11px;font-size:13.5px;font-weight:600;color:var(--text-2);${i === cursor ? 'background:var(--primary-soft);color:var(--primary-700)' : ''}">
              <span style="font-size:16px">${icon}</span><span style="flex:1">${label}</span>
              <span class="mono" style="opacity:.45;font-size:11px">${key}</span>
            </a>`).join('')
        : `<div class="empty" style="padding:20px">نتیجه‌ای پیدا نشد</div>`;
      list.querySelectorAll('[data-pal-item]').forEach((a) => {
        a.onclick = () => { App.closePalette(); };
      });
    };
    const open = () => {
      root.classList.remove('hidden');
      input.value = ''; filtered = items; cursor = 0; renderList();
      setTimeout(() => input.focus(), 40);
    };
    const filter = () => {
      const q = input.value.trim().toLowerCase();
      filtered = !q ? items : items.filter(([label, key]) => label.toLowerCase().includes(q) || key.includes(q));
      cursor = 0;
      renderList();
    };

    input.oninput = filter;
    input.onkeydown = (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); cursor = Math.min(cursor + 1, filtered.length - 1); renderList(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cursor = Math.max(cursor - 1, 0); renderList(); }
      else if (e.key === 'Enter') { e.preventDefault(); const item = filtered[cursor]; if (item) { location.hash = item[2]; App.closePalette(); } }
      else if (e.key === 'Escape') { App.closePalette(); }
    };
    root.onclick = (e) => { if (e.target === root) App.closePalette(); };

    document.getElementById('palette-btn').onclick = open;
    this.closePalette = () => root.classList.add('hidden');
    this.openPalette = open;
  },

  async boot() {
    const loginView = document.getElementById('login-view');
    const shell = document.getElementById('app-shell');
    const token = API.getToken();
    if (!token) return this.showLogin();

    try {
      const me = await API.get('/auth/me');
      this.admin = me.admin;
    } catch {
      return this.showLogin();
    }
    loginView.classList.add('hidden');
    shell.classList.remove('hidden');
    document.getElementById('admin-name').textContent = this.admin.username;
    document.getElementById('admin-avatar').textContent = (this.admin.username || 'A')[0].toUpperCase();

    this.applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
    if (document.documentElement.classList.contains('pre-collapsed') || localStorage.getItem('teligram_sidebar_collapsed') === '1') {
      this.applyCollapsed(true);
    }
    document.documentElement.classList.remove('pre-collapsed');

    if (!this._listenersBound) {
      window.addEventListener('hashchange', () => this.route());
      document.getElementById('topbar').addEventListener('scroll', () => {}, { passive: true });
      window.addEventListener('scroll', () => {
        document.getElementById('topbar')?.classList.toggle('scrolled', window.scrollY > 4);
      }, { passive: true });
      this._listenersBound = true;
    }
    await this.route();
  },

  showLogin() {
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('login-view').classList.remove('hidden');
  },

  onUnauthorized() {
    this.showLogin();
  },

  async route() {
    const hash = location.hash.replace(/^#\/?/, '') || 'dashboard';
    const [pathPart, queryPart] = hash.split('?');
    const segments = pathPart.split('/').filter(Boolean);
    const name = segments[0] || 'dashboard';
    const query = Object.fromEntries(new URLSearchParams(queryPart || ''));

    const routes = this.routes();
    let pageKey = name;
    let params = {};
    if (name === 'landing' && segments[1]) { pageKey = 'landing-builder'; params = { id: segments[1] }; }
    const page = routes[pageKey] || routes.dashboard;

    document.querySelectorAll('#nav a').forEach((a) => {
      const active = a.dataset.route === name;
      a.classList.toggle('active', active);
      if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.getElementById('page-title').textContent = page.title || 'پنل';
    document.getElementById('breadcrumb-current').textContent = page.title || 'پنل';
    document.getElementById('topbar-actions').innerHTML = page.actions || '';
    document.getElementById('page-title').dataset.page = pageKey;
    document.title = `${page.title || 'پنل'} — Teligram Suite`;

    const content = document.getElementById('content');
    content.innerHTML = UI.loading();
    this.progressStart();
    try {
      await page.render(content, { params, query });
    } catch (err) {
      content.innerHTML = `<div class="card"><div class="card-body">${UI.empty('⚠️', err.message || 'خطا در بارگذاری')}</div></div>`;
    }
    this.progressDone();
    this.closeSidebar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  refresh() {
    return this.route();
  },

  progressStart() {
    const bar = document.getElementById('route-progress');
    if (!bar) return;
    bar.classList.remove('done');
    bar.classList.add('active');
    bar.style.width = '';
    setTimeout(() => { bar.style.width = '78%'; }, 30);
  },
  progressDone() {
    const bar = document.getElementById('route-progress');
    if (!bar) return;
    bar.classList.remove('active');
    bar.classList.add('done');
    setTimeout(() => { bar.classList.remove('done'); bar.style.width = ''; }, 500);
  },

  init() {
    const loginForm = document.getElementById('login-form');
    loginForm.onsubmit = async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('login-error');
      errEl.classList.add('hidden');
      const { username, password } = UI.formToObject(loginForm);
      const btn = loginForm.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = 'در حال ورود…';
      try {
        const res = await API.post('/auth/login', { username, password });
        API.setToken(res.token);
        loginForm.reset();
        await this.boot();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false; btn.textContent = 'ورود به پنل';
      }
    };

    document.getElementById('logout-btn').onclick = async () => {
      try { await API.post('/auth/logout'); } catch { /* ignore */ }
      API.setToken('');
      location.hash = '';
      this.showLogin();
    };

    const sidebar = document.getElementById('sidebar');
    const menuToggle = document.getElementById('menu-toggle');
    const backdrop = document.getElementById('sidebar-backdrop');
    this.closeSidebar = () => { sidebar.classList.remove('open'); backdrop.classList.remove('visible'); menuToggle.setAttribute('aria-expanded', 'false'); };
    menuToggle.onclick = () => { const open = sidebar.classList.toggle('open'); backdrop.classList.toggle('visible', open); menuToggle.setAttribute('aria-expanded', String(open)); };
    backdrop.onclick = () => this.closeSidebar();
    document.getElementById('collapse-btn').onclick = () => {
      const shell = document.getElementById('app-shell');
      this.applyCollapsed(!shell.classList.contains('sidebar-collapsed'));
    };
    document.getElementById('theme-toggle').onclick = () => this.toggleTheme();
    this.initPalette();

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { UI.closeModal(); this.closePalette?.(); this.closeSidebar?.(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.openPalette?.(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        const shell = document.getElementById('app-shell');
        this.applyCollapsed(!shell.classList.contains('sidebar-collapsed'));
      }
    });

    // Close modal buttons injected dynamically
    document.addEventListener('click', (e) => {
      if (e.target.closest?.('[data-close-modal]')) UI.closeModal();
    });

    this.boot();
  },
};

window.App = App;
document.addEventListener('DOMContentLoaded', () => App.init());
