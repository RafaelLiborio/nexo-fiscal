/* ==========================================================
   Nexo Fiscal · Shell estilo Corbel
   Floating Dock (esquerda desktop / base mobile) + Top PillTabs
   ========================================================== */
const PALETTES = [
  { id: 'mono', label: 'Mono', hint: 'Preto, grafite e papel', swatches: ['#121212', '#6a6a66', '#d2d2cd', '#ffffff'] },
  { id: 'pastel', label: 'Pastel', hint: 'Céu, menta, limão e coral', swatches: ['#a9d2f1', '#a7e1ca', '#f1e08f', '#f6b4a3'] },
  { id: 'ocean', label: 'Ocean', hint: 'Azuis e cianos profundos', swatches: ['#173f5f', '#2a6f9a', '#9fcbef', '#9fdce0'] },
  { id: 'sage', label: 'Sage', hint: 'Verdes sálvia e areia', swatches: ['#234a3a', '#2f6b4f', '#bfe0c4', '#ece2a8'] }
];

const TEAM_MEMBERS = [
  { initials: 'MA', name: 'Marina Andrade · Gerente Fiscal', hue: 210 },
  { initials: 'RC', name: 'Rafael Costa · Analista SEFAZ', hue: 158 },
  { initials: 'JP', name: 'Juliana Prado · Operações', hue: 28 },
  { initials: 'LM', name: 'Lucas Mendes · Logística', hue: 268 }
];

function docCountBadge(k) {
  const pend = DB[k].filter(d => d.status === 'rejeitada' || d.status === 'processando').length;
  if (pend) return pend;
  return 0;
}

function activePillId() {
  const r = App.route;
  if (r.name === 'flow') return 'flow';
  if (r.name === 'docs' || r.name === 'wizard') return r.type;
  if (r.name === 'config') return null;
  return 'dashboard';
}

/* Mantém nome renderSidebar() por compatibilidade com views-docs, views-wizard e views-config */
function renderSidebar() {
  const dock = $('#dock'); if (!dock) return;
  const r = App.route;
  const pendCount = allDocs().filter(d => d.status === 'rejeitada').length;
  const pal = PALETTES.find(p => p.id === App.palette) || PALETTES[0];

  const isDocActive = r.name === 'docs' || r.name === 'wizard';
  const tip = (txt) => `<span class="cb-tipr">${esc(txt)}</span>`;

  dock.innerHTML = `
  <div class="dock-inner">
    <a href="#/dashboard" class="dock-brand" aria-label="Nexo Fiscal — Central">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
        <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor"/>
      </svg>
    </a>

    <div class="dock-group">
      <a href="#/dashboard" class="cb-dock-btn" ${r.name === 'dashboard' ? 'aria-current="page"' : ''} aria-label="Central fiscal">
        ${icon('dashboard', 19)}${tip('Central fiscal')}
      </a>
      <a href="#/fluxo" class="cb-dock-btn" ${r.name === 'flow' ? 'aria-current="page"' : ''} aria-label="Fluxo fiscal">
        ${icon('flow', 19)}${tip('Fluxo fiscal')}
      </a>
      <button type="button" class="cb-dock-btn" id="dockEmit" aria-label="Emitir documento">
        ${icon('plus', 20)}${tip('Emitir documento')}
      </button>
      <button type="button" class="cb-dock-btn dock-only-mobile" id="dockMore" data-on="${isDocActive ? 'true' : 'false'}" aria-label="Operações fiscais">
        ${icon('layers', 19)}
      </button>
      <a href="#/config" class="cb-dock-btn dock-hide-mobile" ${r.name === 'config' ? 'aria-current="page"' : ''} aria-label="Configurações">
        ${icon('settings', 19)}${tip('Configurações')}
      </a>
    </div>

    <div class="dock-sep dock-hide-mobile" aria-hidden="true"></div>

    <div class="dock-group dock-util">
      <button type="button" class="cb-dock-btn" id="dockSearch" aria-label="Busca rápida (Ctrl+K)">
        ${icon('search', 18)}${tip('Busca · Ctrl K')}
      </button>
      <button type="button" class="cb-dock-btn" id="dockBell" aria-label="Notificações">
        ${icon('bell', 18)}
        ${pendCount ? `<span class="dock-dot" aria-hidden="true">${Math.min(pendCount, 9)}</span>` : ''}
        ${tip(pendCount ? `${pendCount} alertas fiscais` : 'Notificações')}
      </button>
      <button type="button" class="cb-dock-btn dock-hide-mobile" id="dockPalette" aria-label="Paleta de cores">
        ${icon('palette', 18)}${tip(`Paleta: ${pal.label}`)}
      </button>
      <button type="button" class="cb-dock-btn" id="dockTheme" aria-label="${App.theme === 'dark' ? 'Tema claro' : 'Tema escuro'}">
        ${icon(App.theme === 'dark' ? 'sun' : 'moon', 18)}${tip(App.theme === 'dark' ? 'Tema claro' : 'Tema escuro')}
      </button>
    </div>
  </div>`;

  $('#dockEmit', dock).onclick = e => emitMenu(e.currentTarget, innerWidth <= 1023 ? 'right' : 'left', innerWidth <= 1023);
  $('#dockSearch', dock).onclick = () => Palette.open();
  $('#dockTheme', dock).onclick = e => toggleTheme(e.currentTarget);

  const btnPal = $('#dockPalette', dock);
  if (btnPal) btnPal.onclick = e => openPaletteMenu(e.currentTarget);

  $('#dockBell', dock).onclick = e => openNotifPop(e.currentTarget);

  const btnMore = $('#dockMore', dock);
  if (btnMore) btnMore.onclick = e => UI.menu(e.currentTarget, [
    { header: 'Operações fiscais' },
    ...Object.values(DOCS).map(D => ({
      label: D.sigla, hint: D.curto, icon: D.icon, color: D.color,
      active: isDocActive && r.type === D.key,
      onClick: () => location.hash = '#/docs/' + D.key
    })),
    { divider: true },
    { label: 'Configurações', icon: 'settings', active: r.name === 'config', onClick: () => location.hash = '#/config' },
    { header: 'Paleta de cores' },
    ...PALETTES.map(p => ({
      label: p.label, hint: p.hint, icon: 'palette', active: App.palette === p.id,
      onClick: () => setPalette(p.id)
    }))
  ], { align: 'right', up: true, width: 250 });

  updateTopTabs();
}

function openPaletteMenu(anchor) {
  const html = `<div class="menu pal-menu">
    <div class="menu-head">Paleta de cores</div>
    ${PALETTES.map(p => `
      <button type="button" class="menu-item ${App.palette === p.id ? 'active' : ''}" data-pal="${p.id}">
        <span class="pal-mini">${p.swatches.map(c => `<i style="background:${c}"></i>`).join('')}</span>
        <span class="menu-txt">${esc(p.label)}<small>${esc(p.hint)}</small></span>
        ${App.palette === p.id ? icon('check', 15, 'menu-check') : ''}
      </button>`).join('')}
  </div>`;
  Pop.open(anchor, html, {
    align: 'left', up: true, width: 250, cls: 'pop-menu',
    onMount(p) {
      p.addEventListener('click', ev => {
        const b = ev.target.closest('[data-pal]'); if (!b) return;
        const id = b.dataset.pal;
        Pop.close();
        setPalette(id);
      });
    }
  });
}

function openNotifPop(anchor) {
  const rej = allDocs().filter(d => d.status === 'rejeitada').sort((a, b) => b.emissao - a.emissao).slice(0, 4);
  const openMdfe = DB.mdfe.filter(d => d.status === 'autorizada').slice(0, 2);
  const items = [
    ...rej.map(d => ({ doc: d, icon: 'xCircle', tone: 'danger', title: `${docTitle(d)} rejeitado`, sub: d.motivo, time: timeAgo(d.emissao) })),
    ...openMdfe.map(d => ({ doc: d, icon: 'flag', tone: 'warning', title: `${docTitle(d)} em aberto`, sub: `${d.veiculo.placa} · ${d.origem[0]} → ${d.destino[0]}`, time: timeAgo(d.emissao) }))
  ];
  Pop.open(anchor, `<div class="notif-pop">
    <div class="np-head"><strong>Alertas fiscais</strong><span class="pill ${items.length ? 'danger' : 'success'}">${items.length}</span></div>
    <div class="np-list">${items.length ? items.map((it, i) => `<button type="button" class="np-item tone-${it.tone}" data-ni="${i}"><span class="np-ic">${icon(it.icon, 16)}</span><div><strong>${esc(it.title)}</strong><span>${esc(it.sub)}</span></div><time>${it.time}</time></button>`).join('') : `<div class="opt-empty">${icon('checkCircle', 18)}Tudo em dia</div>`}</div>
  </div>`, {
    align: innerWidth <= 1023 ? 'right' : 'left',
    up: true,
    width: 340,
    cls: 'pop-notif',
    onMount(p) {
      p.addEventListener('click', ev => {
        const b = ev.target.closest('[data-ni]');
        if (!b) return;
        const doc = items[+b.dataset.ni].doc;
        Pop.close();
        openDoc(doc);
      });
    }
  });
}

function positionPillThumb(nav, instant = false) {
  if (!nav) return;
  const thumb = $('.pill-thumb', nav);
  const active = $('.pill-tab.active', nav);
  if (!thumb) return;
  if (!active || !active.offsetWidth) {
    thumb.style.opacity = '0';
    return;
  }
  const x = active.offsetLeft;
  const w = active.offsetWidth;
  if (instant) thumb.style.transition = 'none';
  thumb.style.width = `${w}px`;
  thumb.style.transform = `translate3d(${x}px, 0, 0)`;
  thumb.style.opacity = '1';
  if (instant) {
    thumb.getBoundingClientRect();
    thumb.style.transition = '';
  }
  if (nav.scrollWidth > nav.clientWidth && innerWidth <= 1180) {
    const targetLeft = Math.max(0, x - (nav.clientWidth - w) / 2);
    nav.scrollTo({ left: targetLeft, behavior: instant ? 'auto' : 'smooth' });
  }
}

let _pillRO = null;
function bindPillObserver(nav) {
  if (_pillRO) { _pillRO.disconnect(); _pillRO = null; }
  if (!nav || typeof ResizeObserver === 'undefined') return;
  _pillRO = new ResizeObserver(() => positionPillThumb(nav, true));
  _pillRO.observe(nav);
  const tb = $('#topbar');
  if (tb) _pillRO.observe(tb);
}

function updateTopTabs() {
  const nav = $('#pillTabs');
  if (!nav) return;
  const cur = activePillId();
  $$('.pill-tab', nav).forEach(btn => {
    const on = btn.dataset.ptab === cur;
    btn.classList.toggle('active', on);
    if (on) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  positionPillThumb(nav, false);
}

function renderTopbar() {
  const tb = $('#topbar'); if (!tb) return;
  const emp = EMPRESAS[App.empresa] || EMPRESA;
  const cur = activePillId();

  const tabs = [
    { id: 'dashboard', label: 'Central', href: '#/dashboard' },
    { id: 'flow', label: 'Fluxo', href: '#/fluxo' },
    ...Object.values(DOCS).map(D => ({
      id: D.key,
      label: D.sigla,
      href: '#/docs/' + D.key,
      count: docCountBadge(D.key)
    }))
  ];

  tb.innerHTML = `
  <div class="tb-left">
    <button type="button" class="brand-switch" id="empSwitch" data-tip="Trocar empresa ou filial">
      <span class="brand-mark-cb">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
          <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor"/>
        </svg>
      </span>
      <span class="brand-info">
        <strong>Nexo Fiscal</strong>
        <small>${esc(emp.fantasia)} · ${esc(emp.uf)}</small>
      </span>
      ${icon('chevDown', 14, 'brand-caret')}
    </button>
  </div>

  <nav class="pill-tabs cb-noscroll" id="pillTabs" aria-label="Navegação principal">
    <div class="pill-track">
      <span class="pill-thumb" aria-hidden="true"></span>
      ${tabs.map(t => `<a class="pill-tab ${cur === t.id ? 'active' : ''}" data-ptab="${t.id}" href="${t.href}" ${cur === t.id ? 'aria-current="page"' : ''}>
        <span>${t.label}</span>
        ${t.count ? `<b class="pt-badge">${t.count}</b>` : ''}
      </a>`).join('')}
    </div>
  </nav>

  <div class="tb-right">
    <button type="button" class="tb-search-pill" id="btnSearch" data-tip="Busca rápida (Ctrl+K)">
      ${icon('search', 15)}
      <span>Buscar…</span>
      <kbd>Ctrl K</kbd>
    </button>
    <button type="button" class="env-btn ${App.ambiente}" id="btnEnv" data-tip="Alternar ambiente fiscal">
      <i></i><span>${App.ambiente === 'producao' ? 'Produção' : 'Homologação'}</span>${icon('chevDown', 13)}
    </button>
    <div class="tb-stack" aria-label="Equipe fiscal">
      ${TEAM_MEMBERS.slice(1).map(m => `<span class="cb-av stack-av" style="--h:${m.hue}" data-tip="${esc(m.name)}">${m.initials}</span>`).join('')}
    </div>
    <button type="button" class="cb-av owner-av" id="btnOwner" style="--h:210" data-tip="Marina Andrade · Configurações">MA</button>
  </div>`;

  requestAnimationFrame(() => {
    const nav = $('#pillTabs', tb);
    positionPillThumb(nav, true);
    bindPillObserver(nav);
  });

  $('#empSwitch', tb).onclick = e => UI.menu(e.currentTarget, [
    { header: 'Empresa / filial ativa' },
    ...EMPRESAS.map((em, i) => ({
      label: em.fantasia, hint: `${em.cnpj} · ${em.cidade}/${em.uf}`,
      icon: 'building', active: App.empresa === i,
      onClick: () => {
        App.empresa = i;
        renderTopbar(); renderSidebar();
        toast({ title: 'Empresa ativa alterada', msg: `${em.fantasia} (${em.cidade}/${em.uf})`, tone: 'info' });
        if (App.route.name === 'config') Views.config($('#view'));
      }
    }))
  ], { align: 'left', width: 290 });

  $('#btnSearch', tb).onclick = () => Palette.open();
  $('#btnOwner', tb).onclick = () => { location.hash = '#/config'; };
  $('#btnEnv', tb).onclick = e => UI.menu(e.currentTarget, [
    { header: 'Ambiente de transmissão' },
    { label: 'Homologação', hint: 'Sem valor fiscal · demonstração', icon: 'shield', active: App.ambiente === 'homologacao', onClick: () => setAmbiente('homologacao') },
    { label: 'Produção', hint: 'Ambiente oficial (simulado na demo)', icon: 'zap', active: App.ambiente === 'producao', onClick: () => setAmbiente('producao') }
  ], { width: 255 });
}

window.addEventListener('resize', () => {
  const nav = $('#pillTabs');
  if (nav) positionPillThumb(nav, true);
});

function setAmbiente(amb) {
  App.ambiente = amb;
  renderTopbar(); renderSidebar();
  if (App.route.name === 'config') Views.config($('#view'));
  if (App.route.name === 'wizard') Views.wizard($('#view'), App.route.type);
  if (App.route.name === 'dashboard') Views.dashboard($('#view'));
  toast({ title: `Ambiente: ${amb === 'producao' ? 'Produção' : 'Homologação'}`, tone: amb === 'producao' ? 'warning' : 'info', duration: 2400 });
}

function setPalette(pal) {
  if (!PALETTES.some(p => p.id === pal)) return;
  App.palette = pal;
  document.documentElement.dataset.palette = pal;
  localStorage.setItem('nexo-palette-v2', pal);
  renderSidebar();
  renderTopbar();
  if (App.route.name === 'config') Views.config($('#view'));
  const info = PALETTES.find(p => p.id === pal);
  toast({ title: `Paleta: ${info.label}`, msg: info.hint, tone: 'info', duration: 2000 });
}

function setTheme(theme, anchor) {
  if (theme === App.theme) return;
  const apply = () => {
    App.theme = theme;
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('nexo-theme', theme);
    renderSidebar();
    renderTopbar();
    if (App.route.name === 'config') Views.config($('#view'));
  };
  if (document.startViewTransition && anchor) {
    const r = anchor.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = document.startViewTransition(apply);
    t.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] },
        { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(() => {});
  } else {
    apply();
  }
}

function toggleTheme(anchor) {
  setTheme(App.theme === 'dark' ? 'light' : 'dark', anchor);
}

/* ---------------- Command Palette (Ctrl+K) ---------------- */
const Palette = {
  el: null,
  open() {
    if (this.el) { this.close(); return; }
    let idx = 0, flat = [];
    const wrap = document.createElement('div');
    wrap.className = 'pal-wrap';
    wrap.innerHTML = `<div class="pal-backdrop"></div>
      <div class="pal" role="dialog" aria-modal="true">
        <div class="pal-input">${icon('search', 18)}<input id="palQ" placeholder="Digite um número, destinatário, placa ou comando…" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div>
        <div class="pal-list" id="palList"></div>
        <div class="pal-foot"><span><kbd>↑↓</kbd> navegar</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Esc</kbd> fechar</span></div>
      </div>`;
    $('#layer-modal').appendChild(wrap);
    this.el = wrap;
    requestAnimationFrame(() => wrap.classList.add('show'));

    const inp = $('#palQ', wrap), box = $('#palList', wrap);
    const baseActions = [
      { group: 'Ações rápidas', label: 'Abrir fluxo fiscal integrado', hint: 'NF-e → CT-e → CIOT → MDF-e', icon: 'flow', run: () => location.hash = '#/fluxo' },
      ...Object.values(DOCS).map(D => ({ group: 'Ações rápidas', label: `Emitir ${D.sigla}`, hint: D.nome, icon: D.icon, color: D.color, run: () => location.hash = '#/emitir/' + D.key })),
      { group: 'Aparência', label: App.theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro', hint: 'Aparência da interface', icon: App.theme === 'dark' ? 'sun' : 'moon', run: () => toggleTheme() },
      ...PALETTES.map(p => ({ group: 'Aparência', label: `Paleta ${p.label}`, hint: p.hint, icon: 'palette', run: () => setPalette(p.id) })),
      { group: 'Navegação', label: 'Central fiscal', hint: 'Painel de indicadores', icon: 'dashboard', run: () => location.hash = '#/dashboard' },
      ...Object.values(DOCS).map(D => ({ group: 'Navegação', label: `Listar ${D.sigla}`, hint: `${fmtNum(DB[D.key].length)} documentos`, icon: D.icon, color: D.color, run: () => location.hash = '#/docs/' + D.key })),
      { group: 'Navegação', label: 'Configurações fiscais', hint: 'Certificado, ambiente, séries e aparência', icon: 'settings', run: () => location.hash = '#/config' }
    ];

    const render = (q = '') => {
      const nq = norm(q.trim());
      const acts = baseActions.filter(a => !nq || norm(a.label + ' ' + a.hint).includes(nq));
      const docs = nq.length >= 2
        ? allDocs().filter(d => d.search.includes(nq.replace(/\s/g, '')) || d.search.includes(nq)).slice(0, 8)
            .map(d => ({ group: 'Documentos encontrados', label: docTitle(d), hint: `${partyName(d)} · ${fmtBRL(d.valor)}`, icon: DOCS[d.type].icon, color: DOCS[d.type].color, run: () => openDoc(d), badge: chip(d.type, d.status) }))
        : [];
      flat = [...acts, ...docs];
      if (!flat.length) { box.innerHTML = `<div class="opt-empty">${icon('search', 18)}Nenhum resultado para “${esc(q)}”</div>`; return; }
      idx = Math.min(idx, flat.length - 1);
      let lastG = '';
      box.innerHTML = flat.map((it, i) => {
        const hdr = it.group !== lastG ? `<div class="pal-group">${it.group}</div>` : '';
        lastG = it.group;
        return `${hdr}<button type="button" class="pal-item ${i === idx ? 'active' : ''}" data-pi="${i}">
          <span class="pal-ic" ${it.color ? `style="--accent:${it.color}"` : ''}>${icon(it.icon, 16)}</span>
          <div class="pal-txt"><strong>${esc(it.label)}</strong><small>${esc(it.hint)}</small></div>
          ${it.badge || ''}
        </button>`;
      }).join('');
    };

    const hl = () => $$('.pal-item', box).forEach((el, i) => {
      el.classList.toggle('active', i === idx);
      if (i === idx) el.scrollIntoView({ block: 'nearest' });
    });
    const run = i => { const it = flat[i]; if (!it) return; this.close(); it.run(); };

    inp.addEventListener('input', () => { idx = 0; render(inp.value); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { idx = Math.min(flat.length - 1, idx + 1); hl(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); hl(); e.preventDefault(); }
      if (e.key === 'Enter') { run(idx); e.preventDefault(); }
    });
    wrap.addEventListener('click', e => {
      if (e.target.classList.contains('pal-backdrop')) { this.close(); return; }
      const pi = e.target.closest('[data-pi]'); if (pi) run(+pi.dataset.pi);
    });
    render('');
    setTimeout(() => inp.focus(), 40);
  },
  close() {
    if (!this.el) return;
    const w = this.el; this.el = null;
    w.classList.remove('show');
    setTimeout(() => w.remove(), 180);
  }
};

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); Palette.open(); }
});

/* ---------------- Tooltips customizados (substituem title nativo) ---------------- */
let _tipEl = null;
function showTip(target) {
  const txt = target.getAttribute('data-tip'); if (!txt) return;
  hideTip();
  const el = document.createElement('div');
  el.className = 'tip-float';
  el.textContent = txt;
  document.body.appendChild(el);
  const r = target.getBoundingClientRect();
  let left = r.left + r.width / 2 - el.offsetWidth / 2;
  left = Math.max(8, Math.min(left, innerWidth - el.offsetWidth - 8));
  let top = r.top - el.offsetHeight - 8;
  if (top < 8) top = r.bottom + 8;
  el.style.left = left + 'px';
  el.style.top = top + 'px';
  requestAnimationFrame(() => el.classList.add('show'));
  _tipEl = el;
}
function hideTip() { if (_tipEl) { _tipEl.remove(); _tipEl = null; } }
document.addEventListener('mouseover', e => { const t = e.target.closest('[data-tip]'); if (t) showTip(t); });
document.addEventListener('mouseout', e => { if (e.target.closest('[data-tip]')) hideTip(); });
document.addEventListener('mousedown', hideTip);
document.addEventListener('scroll', hideTip, true);

/* ---------------- Roteador ---------------- */
function parseRoute() {
  const h = (location.hash || '#/dashboard').replace(/^#\/?/, '');
  const [a, b] = h.split('/');
  if (a === 'fluxo') return { name: 'flow' };
  if (a === 'docs' && DOCS[b]) return { name: 'docs', type: b };
  if (a === 'emitir' && DOCS[b]) return { name: 'wizard', type: b };
  if (a === 'config') return { name: 'config' };
  return { name: 'dashboard' };
}

function navigate() {
  Pop.close();
  hideTip();
  Drawer.close(true);
  Modal.stack.slice().forEach(m => m.close());
  UI.reset();
  if (typeof clearFlowTimers === 'function') clearFlowTimers();
  const r = parseRoute();
  App.route = r;
  const view = $('#view');
  view.scrollTop = 0;
  renderTopbar();
  renderSidebar();
  if (r.name === 'flow') Views.flow(view);
  else if (r.name === 'docs') Views.docs(view, r.type);
  else if (r.name === 'wizard') Views.wizard(view, r.type);
  else if (r.name === 'config') Views.config(view);
  else Views.dashboard(view);
}

window.addEventListener('hashchange', navigate);
navigate();
