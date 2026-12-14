/* App shell: router, auth, sidebar */
const App = {
  currentPage: null,
  admin: null,

  routes() {
    return {
      dashboard: Pages.dashboard,
      users: Pages.users,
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
    window.addEventListener('hashchange', () => this.route());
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
      a.classList.toggle('active', a.dataset.route === name);
    });
    document.getElementById('page-title').textContent = page.title || 'پنل';
    document.getElementById('topbar-actions').innerHTML = page.actions || '';
    document.getElementById('page-title').dataset.page = pageKey;

    const content = document.getElementById('content');
    content.innerHTML = `<div class="empty">⏳ در حال بارگذاری…</div>`;
    try {
      await page.render(content, { params, query });
      if (page.actions) {
        // bind handlers for elements already bound inside render() via querying topbar again
      }
    } catch (err) {
      content.innerHTML = `<div class="card"><div class="card-body">${UI.empty('⚠️', err.message || 'خطا در بارگذاری')}</div></div>`;
    }
    document.querySelector('.sidebar')?.classList.remove('open');
  },

  refresh() {
    return this.route();
  },

  init() {
    const loginForm = document.getElementById('login-form');
    loginForm.onsubmit = async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('login-error');
      errEl.classList.add('hidden');
      const { username, password } = UI.formToObject(loginForm);
      try {
        const res = await API.post('/auth/login', { username, password });
        API.setToken(res.token);
        loginForm.reset();
        await this.boot();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    };

    document.getElementById('logout-btn').onclick = async () => {
      try { await API.post('/auth/logout'); } catch { /* ignore */ }
      API.setToken('');
      location.hash = '';
      this.showLogin();
    };

    const sidebar = document.querySelector('.sidebar');
    document.getElementById('menu-toggle').onclick = () => sidebar.classList.toggle('open');

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') UI.closeModal();
    });

    // Close modal buttons injected dynamically
    document.addEventListener('click', (e) => {
      if (e.target.matches?.('[data-close-modal]')) UI.closeModal();
    });

    this.boot();
  },
};

window.App = App;
document.addEventListener('DOMContentLoaded', () => App.init());
