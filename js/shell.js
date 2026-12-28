/* ==========================================================
   Nexo Fiscal · Shell, Navegação, Palette de Comandos e Tooltips
   ========================================================== */
function renderSidebar() {
  const sb = $('#sidebar'); if (!sb) return;
  const r = App.route;
  const emp = EMPRESAS[App.empresa] || EMPRESA;
  const certDays = Math.ceil((CERT.validade - TODAY) / DAY);

  const badgeFor = k => {
    const pend = DB[k].filter(d => d.status === 'rejeitada' || d.status === 'processando').length;
    if (pend) return `<span class="nav-badge danger">${pend}</span>`;
    if (k === 'mdfe' || k === 'ciot') {
      const open = DB[k].filter(d => d.status === 'autorizada').length;
      if (open) return `<span class="nav-badge warning">${open}</span>`;
    }
    return `<span class="nav-badge">${fmtNum(DB[k].length)}</span>`;
  };

  const navItem = (href, ic, label, active, extra = '', accent = '') =>
    `<a class="nav-item ${active ? 'active' : ''}" href="${href}" ${accent ? `style="--accent:${accent}"` : ''}>
      <span class="nav-ic">${icon(ic, 18)}</span><span class="nav-lbl">${label}</span>${extra}
    </a>`;

  sb.innerHTML = `
  <div class="sb-brand">
    <a href="#/dashboard" class="brand">
      <span class="brand-mark">
        <svg viewBox="0 0 28 28" width="22" height="22" fill="none" aria-hidden="true">
          <path d="M14 2.5L24.5 8.5V19.5L14 25.5L3.5 19.5V8.5L14 2.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
          <path d="M9 17.5V10.5L19 17.5V10.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
      <div class="brand-txt"><strong>Nexo Fiscal</strong><small>Suíte DFe</small></div>
    </a>
    <button type="button" class="icon-btn sm sb-close" id="sbClose">${icon('x', 18)}</button>
  </div>

  <button type="button" class="emp-switch" id="empSwitch">
    <span class="emp-av">${icon('building', 16)}</span>
    <div class="emp-txt"><strong>${esc(emp.fantasia)}</strong><small>${esc(emp.cidade)}/${esc(emp.uf)} · ${esc(emp.cnpj.slice(0, 10))}…</small></div>
    ${icon('chevUpDown', 15, 'emp-caret')}
  </button>

  <button type="button" class="btn primary sb-emit" id="sbEmit">${icon('plus', 16)}Emitir documento${icon('chevDown', 14)}</button>

  <nav class="sb-nav">
    <div class="nav-sec">Visão geral</div>
    ${navItem('#/dashboard', 'dashboard', 'Central fiscal', r.name === 'dashboard')}
    ${navItem('#/fluxo', 'flow', 'Fluxo fiscal', r.name === 'flow', '<span class="nav-badge info">Novo</span>')}

    <div class="nav-sec">Operações fiscais</div>
    ${Object.values(DOCS).map(D => navItem(
      '#/docs/' + D.key, D.icon, D.sigla,
      (r.name === 'docs' || r.name === 'wizard') && r.type === D.key,
      badgeFor(D.key), D.color
    )).join('')}

    <div class="nav-sec">Sistema</div>
    ${navItem('#/config', 'settings', 'Configurações', r.name === 'config')}
  </nav>

  <div class="sb-foot">
    <a href="#/config" class="cert-pill ${certDays < 90 ? 'warning' : 'success'}">
      <span class="cp-dot"></span>
      <div><strong>Certificado ${CERT.tipo}</strong><small>${certDays} dias restantes</small></div>
      ${icon('chevRight', 14)}
    </a>
    <div class="user-card">
      ${avatar('Marina Andrade')}
      <div class="uc-txt"><strong>Marina Andrade</strong><small>Gerente Fiscal</small></div>
    </div>
  </div>`;

  $('#sbClose', sb).onclick = () => document.body.classList.remove('sidebar-open');
  $('#sbEmit', sb).onclick = e => emitMenu(e.currentTarget, 'left');
  $('#empSwitch', sb).onclick = e => UI.menu(e.currentTarget, [
    { header: 'Selecionar empresa / filial' },
    ...EMPRESAS.map((em, i) => ({
      label: em.fantasia, hint: `${em.cnpj} · ${em.cidade}/${em.uf}`,
      icon: 'building', active: App.empresa === i,
      onClick: () => {
        App.empresa = i;
        renderSidebar();
        toast({ title: 'Empresa ativa alterada', msg: `${em.fantasia} (${em.cidade}/${em.uf})`, tone: 'info' });
        if (App.route.name === 'config') Views.config($('#view'));
      }
    }))
  ], { align: 'left', width: 280 });
}

function renderTopbar() {
  const tb = $('#topbar'); if (!tb) return;
  const r = App.route;
  let crumb = 'Central fiscal';
  if (r.name === 'flow') crumb = 'Fluxo fiscal';
  if (r.name === 'config') crumb = 'Configurações';
  if (r.name === 'docs' && DOCS[r.type]) crumb = `${DOCS[r.type].sigla} · ${DOCS[r.type].curto}`;
  if (r.name === 'wizard' && DOCS[r.type]) crumb = `<a href="#/docs/${r.type}">${DOCS[r.type].sigla}</a>${icon('chevRight', 14)}<span>Nova emissão</span>`;

  const pendCount = allDocs().filter(d => d.status === 'rejeitada').length;

  tb.innerHTML = `
  <div class="tb-left">
    <button type="button" class="icon-btn bordered tb-menu" id="btnMenu">${icon('menu', 18)}</button>
    <nav class="crumb"><span>Nexo Fiscal</span>${icon('chevRight', 14)}<strong>${crumb}</strong></nav>
  </div>
  <div class="tb-right">
    <button type="button" class="tb-search" id="btnSearch">
      ${icon('search', 16)}
      <span>Buscar documento, CNPJ ou ação…</span>
      <kbd>Ctrl K</kbd>
    </button>
    <button type="button" class="env-btn ${App.ambiente}" id="btnEnv" data-tip="Alternar ambiente fiscal">
      <i></i><span>${App.ambiente === 'producao' ? 'Produção' : 'Homologação'}</span>${icon('chevDown', 13)}
    </button>
    <button type="button" class="icon-btn bordered tb-bell" id="btnBell" data-tip="Notificações">
      ${icon('bell', 18)}
      ${pendCount ? `<span class="bell-dot">${Math.min(pendCount, 99)}</span>` : ''}
    </button>
    <button type="button" class="icon-btn bordered" id="btnTheme" data-tip="${App.theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}">
      ${icon(App.theme === 'dark' ? 'sun' : 'moon', 18)}
    </button>
  </div>`;

  $('#btnMenu', tb).onclick = () => document.body.classList.toggle('sidebar-open');
  $('#btnSearch', tb).onclick = () => Palette.open();
  $('#btnTheme', tb).onclick = () => toggleTheme();
  $('#btnEnv', tb).onclick = e => UI.menu(e.currentTarget, [
    { header: 'Ambiente de transmissão' },
    { label: 'Homologação', hint: 'Sem valor fiscal · demonstração', icon: 'shield', active: App.ambiente === 'homologacao', onClick: () => setAmbiente('homologacao') },
    { label: 'Produção', hint: 'Ambiente oficial (simulado na demo)', icon: 'zap', active: App.ambiente === 'producao', onClick: () => setAmbiente('producao') }
  ], { width: 250 });

  $('#btnBell', tb).onclick = e => {
    const rej = allDocs().filter(d => d.status === 'rejeitada').sort((a, b) => b.emissao - a.emissao).slice(0, 4);
    const openMdfe = DB.mdfe.filter(d => d.status === 'autorizada').slice(0, 2);
    const items = [
      ...rej.map(d => ({ doc: d, icon: 'xCircle', tone: 'danger', title: `${docTitle(d)} rejeitado`, sub: d.motivo, time: timeAgo(d.emissao) })),
      ...openMdfe.map(d => ({ doc: d, icon: 'flag', tone: 'warning', title: `${docTitle(d)} em aberto`, sub: `${d.veiculo.placa} · ${d.origem[0]} → ${d.destino[0]}`, time: timeAgo(d.emissao) }))
    ];
    Pop.open(e.currentTarget, `<div class="notif-pop">
      <div class="np-head"><strong>Alertas fiscais</strong><span class="pill danger">${items.length}</span></div>
      <div class="np-list">${items.length ? items.map((it, i) => `<button type="button" class="np-item tone-${it.tone}" data-ni="${i}"><span class="np-ic">${icon(it.icon, 16)}</span><div><strong>${esc(it.title)}</strong><span>${esc(it.sub)}</span></div><time>${it.time}</time></button>`).join('') : `<div class="opt-empty">${icon('checkCircle', 18)}Tudo em dia</div>`}</div>
    </div>`, {
      align: 'right', width: 340, cls: 'pop-notif',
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
  };
}

function setAmbiente(amb) {
  App.ambiente = amb;
  renderTopbar(); renderSidebar();
  if (App.route.name === 'config') Views.config($('#view'));
  if (App.route.name === 'wizard') Views.wizard($('#view'), App.route.type);
  toast({ title: `Ambiente: ${amb === 'producao' ? 'Produção' : 'Homologação'}`, tone: amb === 'producao' ? 'warning' : 'info', duration: 2400 });
}
function toggleTheme() {
  App.theme = App.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = App.theme;
  localStorage.setItem('nexo-theme', App.theme);
  renderTopbar();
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
      { group: 'Ações rápidas', label: App.theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro', hint: 'Aparência da interface', icon: App.theme === 'dark' ? 'sun' : 'moon', run: () => toggleTheme() },
      { group: 'Navegação', label: 'Central fiscal', hint: 'Painel de indicadores', icon: 'dashboard', run: () => location.hash = '#/dashboard' },
      ...Object.values(DOCS).map(D => ({ group: 'Navegação', label: `Listar ${D.sigla}`, hint: `${fmtNum(DB[D.key].length)} documentos`, icon: D.icon, color: D.color, run: () => location.hash = '#/docs/' + D.key })),
      { group: 'Navegação', label: 'Configurações fiscais', hint: 'Certificado, ambiente e séries', icon: 'settings', run: () => location.hash = '#/config' }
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

/* ---------------- Scrim mobile ---------------- */
$('#scrim').onclick = () => document.body.classList.remove('sidebar-open');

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
  document.body.classList.remove('sidebar-open');
  const r = parseRoute();
  App.route = r;
  const view = $('#view');
  view.scrollTop = 0;
  renderSidebar();
  renderTopbar();
  if (r.name === 'flow') Views.flow(view);
  else if (r.name === 'docs') Views.docs(view, r.type);
  else if (r.name === 'wizard') Views.wizard(view, r.type);
  else if (r.name === 'config') Views.config(view);
  else Views.dashboard(view);
}

window.addEventListener('hashchange', navigate);
navigate();
