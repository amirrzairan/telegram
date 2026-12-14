/* UI utilities */
const UI = {
  esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  toast(message, type = '') {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, 3200);
  },
  success(m) { this.toast(m, 'success'); },
  error(m) { this.toast(m, 'error'); },

  modal({ title, body, size = '', onOpen, actions = null }) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal ${size}" role="dialog">
        <div class="modal-head">
          <h3>${this.esc(title)}</h3>
          <button class="icon-btn" data-close-modal>✕</button>
        </div>
        <div class="modal-body">${body}</div>
      </div>`;
    root.classList.remove('hidden');
    root.querySelector('[data-close-modal]').onclick = () => this.closeModal();
    root.onclick = (e) => { if (e.target === root) this.closeModal(); };
    if (onOpen) onOpen(root.querySelector('.modal-body'));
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
        body: `<p style="margin:0 0 18px;color:#414c63">${this.esc(message)}</p>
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
    };
    const [label, color] = map[status] || [status, 'gray'];
    return this.badge(label, color);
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

  /* Simple SVG line chart with multiple series */
  lineChart(series, labels, height = 210) {
    const W = 640, H = height, pad = { top: 14, right: 14, bottom: 26, left: 38 };
    const max = Math.max(5, ...series.flatMap((s) => s.data));
    const innerW = W - pad.left - pad.right, innerH = H - pad.top - pad.bottom;
    const x = (i) => pad.left + (labels.length <= 1 ? innerW / 2 : (i / (labels.length - 1)) * innerW);
    const y = (v) => pad.top + innerH - (v / max) * innerH;
    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => {
      const gy = pad.top + innerH - f * innerH;
      return `<line x1="${pad.left}" x2="${W - pad.right}" y1="${gy}" y2="${gy}" stroke="#eef2f8" stroke-width="1"/>
        <text x="${pad.left - 8}" y="${gy + 4}" font-size="10" fill="#94a3b8" text-anchor="end">${Math.round(max * f)}</text>`;
    }).join('');
    const step = Math.max(1, Math.ceil(labels.length / 7));
    const xLabels = labels.map((l, i) => i % step === 0 ? `<text x="${x(i)}" y="${H - 6}" font-size="10" fill="#94a3b8" text-anchor="middle">${this.esc(l)}</text>` : '').join('');
    const paths = series.map((s) => {
      const pts = s.data.map((v, i) => `${x(i)},${y(v)}`).join(' ');
      const area = `${pad.left},${pad.top + innerH} ${pts} ${x(s.data.length - 1)},${pad.top + innerH}`;
      return `
        <polygon points="${area}" fill="${s.color}" opacity=".08"/>
        <polyline points="${pts}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        ${s.data.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="#fff" stroke="${s.color}" stroke-width="2"><title>${this.esc(labels[i])}: ${v}</title></circle>`).join('')}`;
    }).join('');
    const legend = `<div class="chart-legend">${series.map((s) => `<span><i class="legend-dot" style="background:${s.color}"></i>${this.esc(s.name)}</span>`).join('')}</div>`;
    return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${gridLines}${paths}${xLabels}</svg>${legend}`;
  },

  async copy(text) {
    try { await navigator.clipboard.writeText(text); this.success('کپی شد'); }
    catch { this.toast('کپی ناموفق بود'); }
  },
};
