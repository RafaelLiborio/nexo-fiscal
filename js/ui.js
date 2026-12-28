/* ==========================================================
   Nexo Fiscal · Biblioteca de componentes
   (100% customizados: nada de select/date/alert/confirm nativos)
   ========================================================== */
const Views = {};
const App = {
  theme: localStorage.getItem('nexo-theme') || 'light',
  palette: localStorage.getItem('nexo-palette-v2') || 'mono',
  empresa: 0,
  ambiente: 'homologacao',
  route: { name: 'dashboard' },
  onDataChange: null
};
if (!['light', 'dark'].includes(App.theme)) App.theme = 'light';
if (!['pastel', 'mono', 'ocean', 'sage'].includes(App.palette)) App.palette = 'mono';
document.documentElement.dataset.theme = App.theme;
document.documentElement.dataset.palette = App.palette;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = d => new Date(d).toLocaleDateString('pt-BR');
const fmtTime = d => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const fmtDT = d => `${fmtDate(d)} às ${fmtTime(d)}`;
const fmtShort = iso => iso ? iso.split('-').reverse().join('/') : '';
const isoOf = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const toISO = dt => isoOf(dt.getFullYear(), dt.getMonth(), dt.getDate());
const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function fmtCompact(v) {
  if (v >= 1e6) return 'R$ ' + (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (v >= 1e4) return 'R$ ' + (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' mil';
  return fmtBRL(v);
}
function timeAgo(d) {
  const m = Math.round((Date.now() - d) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const dd = Math.round(h / 24);
  if (dd < 30) return `há ${dd} ${dd > 1 ? 'dias' : 'dia'}`;
  return fmtDate(d);
}
function parseMoney(s) {
  if (typeof s === 'number') return s;
  s = String(s || '').replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s); return isNaN(n) ? 0 : n;
}
const moneyStr = v => (v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function initials(n) {
  const w = String(n).replace(/\b(Ltda|S\.A\.|de|da|do|dos|das|e)\b/gi, ' ').trim().split(/\s+/);
  return (w[0]?.[0] || '') + (w[1]?.[0] || '');
}
function hue(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
const TONE_COLOR = { success: '#22c55e', info: '#3b82f6', danger: '#f43f5e', muted: '#64748b', warning: '#f59e0b', neutral: '#a78bfa' };
const chip = (type, s) => `<span class="status tone-${STATUS[s].tone}"><i></i>${statusLabel(type, s)}</span>`;
const typeChip = type => { const D = DOCS[type]; return `<span class="tchip" style="--accent:${D.color}">${icon(D.icon, 13)}${D.sigla}</span>`; };
const avatar = (name, cls = '') => `<span class="av ${cls}" style="--h:${hue(name)}">${esc(initials(name).toUpperCase())}</span>`;

/* ---------------- Registro de componentes ---------------- */
const UI = { reg: {}, n: 0, id() { return 'u' + (++this.n); }, reset() { this.reg = {}; } };

/* ---------------- Popover ---------------- */
const Pop = {
  el: null, anchor: null, opt: null,
  open(anchor, html, opt = {}) {
    if (this.anchor === anchor) { this.close(); return; }
    this.close();
    const p = document.createElement('div');
    p.className = 'pop ' + (opt.cls || '');
    p.innerHTML = html;
    $('#layer-pop').appendChild(p);
    if (opt.width) p.style.minWidth = Math.min(opt.width, innerWidth - 16) + 'px';
    p.style.maxWidth = (innerWidth - 16) + 'px';
    this.el = p; this.anchor = anchor; this.opt = opt;
    anchor.classList.add('is-open');
    opt.onMount && opt.onMount(p);
    this.position();
    requestAnimationFrame(() => p.classList.add('show'));
  },
  position() {
    if (!this.el) return;
    const r = this.anchor.getBoundingClientRect(), p = this.el;
    const pw = p.offsetWidth, ph = p.offsetHeight;
    let left = this.opt.align === 'right' ? r.right - pw : r.left;
    left = Math.max(8, Math.min(left, innerWidth - pw - 8));
    let top = r.bottom + 6;
    if ((top + ph > innerHeight - 8 && r.top - ph - 6 > 8) || this.opt.up) { top = r.top - ph - 6; p.classList.add('up'); }
    p.style.left = left + 'px'; p.style.top = Math.max(8, top) + 'px';
  },
  close() {
    if (!this.el) return;
    const p = this.el;
    this.anchor && this.anchor.classList.remove('is-open');
    p.classList.remove('show');
    setTimeout(() => p.remove(), 160);
    const o = this.opt;
    this.el = null; this.anchor = null; this.opt = null;
    o && o.onClose && o.onClose();
  }
};
document.addEventListener('mousedown', e => {
  if (Pop.el && !Pop.el.contains(e.target) && !Pop.anchor.contains(e.target)) Pop.close();
});
document.addEventListener('scroll', e => { if (Pop.el && !Pop.el.contains(e.target)) Pop.close(); }, true);
window.addEventListener('resize', () => Pop.close());

/* ---------------- Select ---------------- */
const optLabel = o => `${o.color ? `<i class="dot" style="background:${o.color}"></i>` : ''}<span class="sl-txt">${esc(o.label)}</span>`;
UI.select = function (o) {
  const id = UI.id(); UI.reg[id] = o;
  const cur = o.options.find(x => String(x.value) === String(o.value ?? ''));
  return `<button type="button" class="select ${o.cls || ''} ${cur ? '' : 'is-empty'} ${o.invalid ? 'invalid' : ''}" data-select="${id}">
    ${o.icon ? `<span class="select-ic">${icon(o.icon, 16)}</span>` : ''}
    <span class="select-label">${cur ? optLabel(cur) : esc(o.placeholder || 'Selecione')}</span>
    ${icon('chevDown', 16, 'select-caret')}
  </button>`;
};
function openSelect(btn) {
  const o = UI.reg[btn.dataset.select]; if (!o) return;
  let active = -1, list = [];
  const render = (q = '') => {
    const nq = norm(q);
    list = o.options.filter(x => !nq || norm(x.label + ' ' + (x.hint || '')).includes(nq));
    return list.length ? list.map((x, i) => `<div class="opt ${String(x.value) === String(o.value ?? '') ? 'selected' : ''}" data-i="${i}">
      ${x.color ? `<i class="dot" style="background:${x.color}"></i>` : ''}${x.icon ? icon(x.icon, 16) : ''}
      <div class="opt-txt"><span>${esc(x.label)}</span>${x.hint ? `<small>${esc(x.hint)}</small>` : ''}</div>${icon('check', 15, 'opt-check')}</div>`).join('')
      : `<div class="opt-empty">${icon('search', 18)}Nenhum resultado para “${esc(q)}”</div>`;
  };
  const html = `${o.searchable ? `<div class="pop-search">${icon('search', 15)}<input placeholder="Buscar…" autocomplete="off" spellcheck="false"></div>` : ''}<div class="opt-list">${render()}</div>`;
  Pop.open(btn, html, {
    width: Math.min(Math.max(btn.offsetWidth, o.popWidth || 0), innerWidth - 16), cls: 'pop-select', align: o.align,
    onMount(p) {
      const inp = $('.pop-search input', p), box = $('.opt-list', p);
      const choose = i => {
        const item = list[i]; if (!item) return;
        o.value = item.value;
        btn.classList.remove('is-empty', 'invalid');
        $('.select-label', btn).innerHTML = optLabel(item);
        Pop.close();
        o.onChange && o.onChange(item.value, item);
      };
      const hl = () => $$('.opt', box).forEach((el, i) => { el.classList.toggle('active', i === active); if (i === active) el.scrollIntoView({ block: 'nearest' }); });
      if (inp) { setTimeout(() => inp.focus(), 30); inp.addEventListener('input', () => { box.innerHTML = render(inp.value); active = list.length ? 0 : -1; hl(); }); }
      p.addEventListener('click', e => { const el = e.target.closest('.opt'); if (el) choose(+el.dataset.i); });
      p.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { active = Math.min(list.length - 1, active + 1); hl(); e.preventDefault(); }
        if (e.key === 'ArrowUp') { active = Math.max(0, active - 1); hl(); e.preventDefault(); }
        if (e.key === 'Enter') { choose(active < 0 ? 0 : active); e.preventDefault(); }
      });
    }
  });
}

/* ---------------- Calendário ---------------- */
const DOW = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
function calGrid(y, m, clsFor) {
  const start = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), today = toISO(TODAY);
  let cells = '';
  for (let i = 0; i < start; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const iso = isoOf(y, m, d);
    cells += `<button type="button" class="cal-day ${iso === today ? 'today' : ''} ${clsFor(iso)}" data-day="${iso}">${d}</button>`;
  }
  return `<div class="cal-head"><button type="button" class="icon-btn sm" data-nav="-1">${icon('chevLeft', 16)}</button><strong>${MESES[m]} <span>${y}</span></strong><button type="button" class="icon-btn sm" data-nav="1">${icon('chevRight', 16)}</button></div>
    <div class="cal-dow">${DOW.map(d => `<span>${d}</span>`).join('')}</div><div class="cal-grid">${cells}</div>`;
}
UI.date = function (o) {
  const id = UI.id(); UI.reg[id] = o;
  return `<button type="button" class="select date-btn ${o.value ? '' : 'is-empty'} ${o.invalid ? 'invalid' : ''}" data-date="${id}">
    <span class="select-ic">${icon('calendar', 16)}</span><span class="select-label">${o.value ? fmtShort(o.value) : esc(o.placeholder || 'dd/mm/aaaa')}</span>${icon('chevDown', 16, 'select-caret')}</button>`;
};
function openDate(btn) {
  const o = UI.reg[btn.dataset.date]; if (!o) return;
  const base = o.value ? new Date(o.value + 'T12:00') : new Date(TODAY);
  let y = base.getFullYear(), m = base.getMonth();
  const draw = p => {
    p.innerHTML = `<div class="cal">${calGrid(y, m, iso => iso === o.value ? 'sel' : '')}
      <div class="cal-foot"><button type="button" class="btn ghost sm" data-clear>Limpar</button><button type="button" class="btn soft sm" data-today>Hoje</button></div></div>`;
  };
  const set = v => {
    o.value = v;
    $('.select-label', btn).textContent = v ? fmtShort(v) : (o.placeholder || 'dd/mm/aaaa');
    btn.classList.toggle('is-empty', !v); btn.classList.remove('invalid');
    Pop.close(); o.onChange && o.onChange(v);
  };
  Pop.open(btn, '', {
    cls: 'pop-cal', onMount(p) {
      draw(p);
      p.addEventListener('click', e => {
        const nav = e.target.closest('[data-nav]');
        if (nav) { m += +nav.dataset.nav; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(p); return; }
        const d = e.target.closest('[data-day]'); if (d) return set(d.dataset.day);
        if (e.target.closest('[data-today]')) return set(toISO(TODAY));
        if (e.target.closest('[data-clear]')) return set('');
      });
    }
  });
}

/* ---------------- Período (range) ---------------- */
const rangeLabel = o => o.from ? (o.to && o.to !== o.from ? `${fmtShort(o.from)} – ${fmtShort(o.to)}` : fmtShort(o.from)) : (o.placeholder || 'Período');
UI.range = function (o) {
  const id = UI.id(); UI.reg[id] = o;
  return `<button type="button" class="select range-btn ${o.from ? '' : 'is-empty'}" data-range="${id}"><span class="select-ic">${icon('calendar', 16)}</span><span class="select-label">${rangeLabel(o)}</span>${icon('chevDown', 16, 'select-caret')}</button>`;
};
function openRange(btn) {
  const o = UI.reg[btn.dataset.range]; if (!o) return;
  let from = o.from, to = o.to;
  const base = from ? new Date(from + 'T12:00') : new Date(TODAY);
  let y = base.getFullYear(), m = base.getMonth();
  const presets = [['Hoje', 0], ['Últimos 7 dias', 6], ['Últimos 30 dias', 29], ['Últimos 90 dias', 89], ['Este mês', 'month'], ['Mês anterior', 'prev']];
  const draw = p => {
    p.innerHTML = `<div class="range"><div class="range-presets"><small>Atalhos</small>${presets.map((pr, i) => `<button type="button" data-preset="${i}">${pr[0]}</button>`).join('')}<button type="button" data-preset="clear" class="muted">Limpar período</button></div>
      <div class="range-cal cal">${calGrid(y, m, iso => { if (!from) return ''; const t = to || from; if (iso === from || iso === t) return 'sel'; if (iso > from && iso < t) return 'in'; return ''; })}
      <div class="range-hint">${icon('info', 14)}${from && !to ? 'Agora selecione a data final' : 'Clique na data inicial e depois na final'}</div></div></div>`;
  };
  const apply = () => {
    o.from = from; o.to = to;
    $('.select-label', btn).textContent = rangeLabel(o);
    btn.classList.toggle('is-empty', !from);
    Pop.close(); o.onChange && o.onChange(from, to);
  };
  Pop.open(btn, '', {
    cls: 'pop-cal pop-range', onMount(p) {
      draw(p);
      p.addEventListener('click', e => {
        const nav = e.target.closest('[data-nav]');
        if (nav) { m += +nav.dataset.nav; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(p); return; }
        const day = e.target.closest('[data-day]');
        if (day) {
          const v = day.dataset.day;
          if (!from || to) { from = v; to = null; draw(p); }
          else { if (v < from) { to = from; from = v; } else to = v; apply(); }
          return;
        }
        const pr = e.target.closest('[data-preset]');
        if (pr) {
          const k = pr.dataset.preset;
          if (k === 'clear') { from = null; to = null; return apply(); }
          const v = presets[+k][1];
          if (v === 'month') { from = isoOf(TODAY.getFullYear(), TODAY.getMonth(), 1); to = toISO(TODAY); }
          else if (v === 'prev') { const a = new Date(TODAY.getFullYear(), TODAY.getMonth() - 1, 1), b = new Date(TODAY.getFullYear(), TODAY.getMonth(), 0); from = toISO(a); to = toISO(b); }
          else { from = toISO(new Date(+TODAY - v * DAY)); to = toISO(TODAY); }
          apply();
        }
      });
    }
  });
}

/* ---------------- Controles simples ---------------- */
UI.seg = o => `<div class="seg ${o.cls || ''}" data-seg ${o.field ? `data-field="${o.field}"` : ''} data-value="${esc(o.value)}">${o.options.map(x => `<button type="button" data-v="${esc(x.value)}" class="${String(x.value) === String(o.value) ? 'active' : ''}">${x.icon ? icon(x.icon, 15) : ''}${esc(x.label)}</button>`).join('')}</div>`;
UI.toggle = o => `<button type="button" role="switch" class="toggle ${o.on ? 'on' : ''}" data-toggle ${o.field ? `data-field="${o.field}"` : ''} aria-checked="${!!o.on}"><i></i></button>`;
UI.check = (on, attrs = '') => `<span role="checkbox" tabindex="0" aria-checked="${on === true}" class="check ${on === true ? 'on' : on === 'partial' ? 'partial' : ''}" ${attrs}>${icon('check', 12)}<b></b></span>`;

/* ---------------- Menu ---------------- */
UI.menu = function (anchor, items, opt = {}) {
  const html = `<div class="menu">${items.map((it, i) => it.divider ? '<div class="menu-div"></div>'
    : it.header ? `<div class="menu-head">${esc(it.header)}</div>`
    : `<button type="button" class="menu-item ${it.danger ? 'danger' : ''} ${it.active ? 'active' : ''}" data-i="${i}">${it.color ? `<span class="menu-sw" style="--accent:${it.color}">${icon(it.icon, 15)}</span>` : it.icon ? icon(it.icon, 16) : ''}<span class="menu-txt">${esc(it.label)}${it.hint ? `<small>${esc(it.hint)}</small>` : ''}</span>${it.kbd ? `<kbd>${it.kbd}</kbd>` : ''}${it.active ? icon('check', 15, 'menu-check') : ''}</button>`).join('')}</div>`;
  Pop.open(anchor, html, {
    align: opt.align || 'right', up: opt.up, cls: 'pop-menu', width: opt.width,
    onMount(p) { p.addEventListener('click', e => { const b = e.target.closest('.menu-item'); if (!b) return; const it = items[+b.dataset.i]; Pop.close(); it.onClick && it.onClick(); }); }
  });
};

/* ---------------- Modal ---------------- */
const Modal = {
  stack: [],
  open(o) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal-backdrop"></div><div class="modal ${o.size || ''}" role="dialog" aria-modal="true" ${o.accent ? `style="--accent:${o.accent}"` : ''}>
      ${o.hideHeader ? '' : `<div class="modal-head">${o.icon ? `<div class="modal-ic tone-${o.tone || 'primary'}">${icon(o.icon, 20)}</div>` : ''}<div class="modal-titles"><h3>${esc(o.title)}</h3>${o.subtitle ? `<p>${o.subtitle}</p>` : ''}</div>${o.dismissible === false ? '' : `<button type="button" class="icon-btn" data-close>${icon('x', 18)}</button>`}</div>`}
      <div class="modal-body">${o.body || ''}</div>
      ${o.actions ? `<div class="modal-foot">${o.footNote ? `<span class="foot-note">${o.footNote}</span>` : ''}${o.actions.map((a, i) => `<button type="button" class="btn ${a.kind || 'ghost'}" data-act="${i}">${a.icon ? icon(a.icon, 16) : ''}${esc(a.label)}</button>`).join('')}</div>` : ''}
    </div>`;
    $('#layer-modal').appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('show'));
    const ref = {
      el: wrap, dismissible: o.dismissible !== false,
      close() {
        if (ref.closed) return; ref.closed = true;
        wrap.classList.remove('show'); setTimeout(() => wrap.remove(), 240);
        Modal.stack = Modal.stack.filter(x => x !== ref);
        o.onClose && o.onClose();
      }
    };
    wrap.addEventListener('click', e => {
      if (e.target.closest('[data-close]') || (e.target.classList.contains('modal-backdrop') && ref.dismissible)) return ref.close();
      const a = e.target.closest('[data-act]');
      if (a && o.actions) { const act = o.actions[+a.dataset.act]; const r = act.onClick ? act.onClick(ref, a) : undefined; if (r !== false) ref.close(); }
    });
    Modal.stack.push(ref);
    o.onMount && o.onMount($('.modal', wrap), ref);
    return ref;
  },
  confirm(o) {
    return new Promise(res => {
      let done = false;
      Modal.open({
        ...o, size: 'sm',
        actions: [
          { label: o.cancelLabel || 'Voltar', kind: 'ghost', onClick: () => { done = true; res(false); } },
          { label: o.confirmLabel || 'Confirmar', kind: o.danger ? 'danger' : 'primary', icon: o.confirmIcon, onClick: () => { done = true; res(true); } }
        ],
        onClose: () => { if (!done) res(false); }
      });
    });
  }
};

/* ---------------- Toast ---------------- */
const TONE_ICON = { success: 'checkCircle', danger: 'xCircle', warning: 'alert', info: 'info' };
function toast(o) {
  const t = document.createElement('div');
  const tone = o.tone || 'success';
  t.className = `toast tone-${tone}`;
  const dur = o.duration || 4000;
  t.innerHTML = `<div class="toast-ic">${icon(TONE_ICON[tone], 18)}</div><div class="toast-txt"><strong>${esc(o.title)}</strong>${o.msg ? `<span>${o.msg}</span>` : ''}</div><button type="button" class="icon-btn sm" data-x>${icon('x', 14)}</button><div class="toast-bar" style="animation-duration:${dur}ms"></div>`;
  $('#layer-toast').appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  const kill = () => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); };
  $('[data-x]', t).onclick = kill;
  setTimeout(kill, dur);
}

/* ---------------- Drawer ---------------- */
const Drawer = {
  el: null, doc: null, redraw: null,
  open(o = {}) {
    this.close(true);
    const w = document.createElement('div');
    w.className = 'drawer-wrap';
    w.innerHTML = `<div class="drawer-backdrop"></div><aside class="drawer ${o.cls || ''}"></aside>`;
    $('#layer-drawer').appendChild(w);
    requestAnimationFrame(() => w.classList.add('show'));
    w.addEventListener('click', e => { if (e.target.classList.contains('drawer-backdrop') || e.target.closest('[data-drawer-close]')) this.close(); });
    this.el = w;
    return $('.drawer', w);
  },
  close(instant) {
    if (!this.el) return;
    const w = this.el; this.el = null; this.doc = null; this.redraw = null;
    if (instant) { w.remove(); return; }
    w.classList.remove('show'); setTimeout(() => w.remove(), 300);
  }
};

/* ---------------- Utilidades ---------------- */
function btnLoading(btn, on, text = 'Processando…') {
  if (!btn) return;
  if (on) { btn.dataset.html = btn.innerHTML; btn.innerHTML = `<span class="spin"></span>${text}`; btn.disabled = true; btn.classList.add('loading'); }
  else { btn.innerHTML = btn.dataset.html || btn.innerHTML; btn.disabled = false; btn.classList.remove('loading'); }
}
function copyText(t, label = 'Copiado para a área de transferência') {
  try { navigator.clipboard && navigator.clipboard.writeText(t); } catch (e) { /* demo */ }
  toast({ title: label, msg: `<code>${esc(t.length > 48 ? t.slice(0, 48) + '…' : t)}</code>`, tone: 'info', duration: 2600 });
}
function spark(vals, color) {
  const max = Math.max(1, ...vals), n = vals.length - 1 || 1;
  const pts = vals.map((v, i) => `${(i / n * 100).toFixed(2)},${(28 - v / max * 24).toFixed(2)}`);
  const id = 'g' + Math.random().toString(36).slice(2, 8);
  return `<svg viewBox="0 0 100 30" preserveAspectRatio="none" class="spark"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="M0,30 L${pts.join(' L')} L100,30 Z" fill="url(#${id})"/><polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
function donut(parts, size = 160, stroke = 18) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r, c = size / 2;
  const tot = parts.reduce((s, p) => s + p.v, 0) || 1;
  let off = 0;
  const segs = parts.filter(p => p.v > 0).map((p, idx) => {
    const len = p.v / tot * C;
    const s = `<circle class="donut-seg" data-seg="${idx}" r="${r}" cx="${c}" cy="${c}" fill="none" stroke="${p.color}" stroke-width="${stroke}" stroke-dasharray="${Math.max(0, len - 4)} ${C}" stroke-dashoffset="${-off}"/>`;
    off += len; return s;
  }).join('');
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="donut"><circle r="${r}" cx="${c}" cy="${c}" fill="none" stroke="var(--cb-well)" stroke-width="${stroke}"/><g transform="rotate(-90 ${c} ${c})">${segs}</g></svg>`;
}

/* ---------------- Delegação global ---------------- */
document.addEventListener('click', e => {
  const s = e.target.closest('[data-select]'); if (s) { openSelect(s); return; }
  const d = e.target.closest('[data-date]'); if (d) { openDate(d); return; }
  const rg = e.target.closest('[data-range]'); if (rg) { openRange(rg); return; }
  const tg = e.target.closest('[data-toggle]');
  if (tg) {
    tg.classList.toggle('on');
    const on = tg.classList.contains('on');
    tg.setAttribute('aria-checked', on);
    tg.dispatchEvent(new CustomEvent('ui-toggle', { bubbles: true, detail: { on, field: tg.dataset.field } }));
    return;
  }
  const sg = e.target.closest('[data-seg] > button');
  if (sg) {
    const wrap = sg.parentElement;
    [...wrap.children].forEach(b => b.classList.toggle('active', b === sg));
    wrap.dataset.value = sg.dataset.v;
    wrap.dispatchEvent(new CustomEvent('ui-seg', { bubbles: true, detail: { value: sg.dataset.v, field: wrap.dataset.field } }));
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (Pop.el) { Pop.close(); return; }
    if (typeof Palette !== 'undefined' && Palette.el) { Palette.close(); return; }
    const top = Modal.stack[Modal.stack.length - 1];
    if (top) { if (top.dismissible) top.close(); return; }
    if (Drawer.el) { Drawer.close(); return; }
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.check')) { e.preventDefault(); e.target.click(); }
});
