/* UI utilities — toasts, modals, formatting, charts, icons */
const Icons = {
  edit: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  refresh: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
  pause: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M8 5v14M16 5v14"/></svg>',
  play: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12-7.5Z"/></svg>',
  copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
};

const UI = {
  esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  toast(message, type = '') {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${type === 'success' ? '✅' : type === 'error' ? '⚠️' : 'ℹ️'}</span><span>${this.esc(message)}</span>`;
    root.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s, transform .25s'; el.style.transform = 'translateY(8px)'; setTimeout(() => el.remove(), 260); }, 3200);
  },
  success(m) { this.toast(m, 'success'); },
  error(m) { this.toast(m, 'error'); },

  loading(text = 'در حال بارگذاری…') {
    return `<div class="loading-screen"><div class="spinner"></div><span>${this.esc(text)}</span></div>`;
  },

  modal({ title, body, size = '', onOpen }) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal ${size}" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h3>${this.esc(title)}</h3>
          <button class="icon-btn" data-close-modal aria-label="بستن">✕</button>
        </div>
        <div class="modal-body">${body}</div>
      </div>`;
    root.classList.remove('hidden');
    root.querySelector('[data-close-modal]').onclick = () => this.closeModal();
    root.onclick = (e) => { if (e.target === root) this.closeModal(); };
    if (onOpen) onOpen(root.querySelector('.modal-body'));
    const firstInput = root.querySelector('input, select, textarea');
    if (firstInput) setTimeout(() => firstInput.focus(), 60);
    return root;
  },
  closeModal() {
    const root = document.getElementById('modal-root');
    root.classList.add('hidden');
    root.innerHTML = '';
  },
  confirm(message, title = 'تأیید عملیات') {
    return new Promise((resolve) => {
      this.modal({
        title,
        body: `<p style="margin:0 0 20px;color:var(--text-2);line-height:1.9">${this.esc(message)}</p>
          <div class="form-actions" style="justify-content:flex-start">
            <button class="btn btn-danger" id="confirm-yes">بله، انجام بده</button>
            <button class="btn btn-ghost" data-close-modal>انصراف</button>
          </div>`,
        onOpen(body) {
          body.querySelector('#confirm-yes').onclick = () => { UI.closeModal(); resolve(true); };
          body.querySelectorAll('[data-close-modal]').forEach((b) => { b.onclick = () => { UI.closeModal(); resolve(false); }; });
        },
      });
    });
  },

  date(value) {
    if (!value) return '—';
    const d = new Date(String(value).replace(' ', 'T') + (String(value).includes('Z') ? '' : 'Z'));
    if (isNaN(d)) return this.esc(value);
    return d.toLocaleDateString('fa-IR', { year: 'numeric', month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  },
  dateShort(value) {
    if (!value) return '—';
    const d = new Date(String(value).replace(' ', 'T') + (String(value).includes('Z') ? '' : 'Z'));
    if (isNaN(d)) return this.esc(value);
    return d.toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' });
  },
  num(n) { return Number(n || 0).toLocaleString('fa-IR'); },
  badge(text, color = 'gray') { return `<span class="badge badge-${color}">${this.esc(text)}</span>`; },
  statusBadge(status) {
    const map = {
      active: ['فعال', 'green'], inactive: ['غیرفعال', 'gray'], blocked: ['مسدود', 'red'],
      published: ['منتشر شده', 'green'], draft: ['پیش‌نویس', 'gray'], scheduled: ['زمان‌بندی شده', 'amber'],
      failed: ['ناموفق', 'red'], sending: ['در حال ارسال', 'blue'], sent: ['ارسال شده', 'green'], deleted: ['حذف شده', 'gray'],
      connected: ['متصل', 'green'], connecting: ['در حال اتصال', 'blue'], qr: ['در انتظار QR', 'amber'], disconnected: ['قطع', 'gray'],
      admin: ['مدیر', 'purple'], user: ['کاربر', 'blue'], operator: ['اپراتور', 'amber'],
      queued: ['در صف', 'gray'], received: ['دریافتی', 'blue'],
    };
    const [label, color] = map[status] || [status, 'gray'];
    const pulse = status === 'connecting' || status === 'sending' ? ' pulse' : '';
    return `<span class="badge badge-${color}"><i class="dot${pulse}" style="background:currentColor;width:6px;height:6px"></i>${this.esc(label)}</span>`;
  },
  empty(icon, text, extra = '') {
    return `<div class="empty"><span class="empty-icon">${icon}</span><div>${this.esc(text)}</div>${extra}</div>`;
  },
  options(list, selected) {
    return list.map(([value, label]) => `<option value="${this.esc(value)}" ${String(value) === String(selected ?? '') ? 'selected' : ''}>${this.esc(label)}</option>`).join('');
  },
  formToObject(form) {
    const data = {};
    new FormData(form).forEach((v, k) => { data[k] = typeof v === 'string' ? v.trim() : v; });
    form.querySelectorAll('input[type=checkbox]').forEach((cb) => { data[cb.name] = cb.checked ? 1 : 0; });
    return data;
  },

  /* Simple SVG line chart with multiple series + smooth area fill */
  lineChart(series, labels, height = 215) {
    const W = 640, H = height, pad = { top: 14, right: 14, bottom: 26, left: 40 };
    const max = Math.max(5, ...series.flatMap((s) => s.data));
    const innerW = W - pad.left - pad.right, innerH = H - pad.top - pad.bottom;
    const x = (i) => pad.left + (labels.length <= 1 ? innerW / 2 : (i / (labels.length - 1)) * innerW);
    const y = (v) => pad.top + innerH - (v / max) * innerH;
    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => {
      const gy = pad.top + innerH - f * innerH;
      return `<line x1="${pad.left}" x2="${W - pad.right}" y1="${gy}" y2="${gy}" stroke="currentColor" opacity=".08" stroke-width="1"/>
        <text x="${pad.left - 8}" y="${gy + 4}" font-size="10" fill="currentColor" opacity=".45" text-anchor="end">${Math.round(max * f)}</text>`;
    }).join('');
    const step = Math.max(1, Math.ceil(labels.length / 7));
    const xLabels = labels.map((l, i) => i % step === 0 ? `<text x="${x(i)}" y="${H - 6}" font-size="10" fill="currentColor" opacity=".45" text-anchor="middle">${this.esc(l)}</text>` : '').join('');
    let gid = 0;
    const paths = series.map((s) => {
      const id = `lg${++gid}-${Math.random().toString(36).slice(2, 7)}`;
      const pts = s.data.map((v, i) => `${x(i)},${y(v)}`).join(' ');
      const area = `${pad.left},${pad.top + innerH} ${pts} ${x(s.data.length - 1)},${pad.top + innerH}`;
      return `
        <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${s.color}" stop-opacity=".26"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/>
        </linearGradient></defs>
        <polygon points="${area}" fill="url(#${id})"/>
        <polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
        ${s.data.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.2" fill="var(--surface)" stroke="${s.color}" stroke-width="2"><title>${this.esc(labels[i])}: ${v}</title></circle>`).join('')}`;
    }).join('');
    const legend = `<div class="chart-legend">${series.map((s) => `<span><i class="legend-dot" style="background:${s.color}"></i>${this.esc(s.name)}</span>`).join('')}</div>`;
    return `<div style="color:var(--text)"><svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${gridLines}${paths}${xLabels}</svg></div>${legend}`;
  },

  async copy(text) {
    try { await navigator.clipboard.writeText(text); this.success('کپی شد'); }
    catch { this.toast('کپی ناموفق بود'); }
  },
};
