/* ==========================================================
   Nexo Fiscal · Central fiscal (dashboard)
   ========================================================== */
const SERVICES = [
  { k: 'nfe', nome: 'NF-e · Autorização', org: 'SEFAZ-SP', ms: 184, st: 'ok' },
  { k: 'nfse', nome: 'NFS-e · Emissão', org: 'Ambiente Nacional', ms: 342, st: 'ok' },
  { k: 'cte', nome: 'CT-e · Recepção síncrona', org: 'SEFAZ Virtual RS', ms: 221, st: 'ok' },
  { k: 'mdfe', nome: 'MDF-e · Recepção', org: 'SEFAZ Virtual RS', ms: 1240, st: 'warn' },
  { k: 'ciot', nome: 'CIOT · Geração', org: 'ANTT / IPEF', ms: 410, st: 'ok' }
];
function saudacao() { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
function niceMax(v) { const p = Math.pow(10, Math.floor(Math.log10(v || 1))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }

function emitMenu(anchor, align = 'right') {
  UI.menu(anchor, [{ header: 'Novo documento fiscal' }, ...Object.values(DOCS).map(D => ({ label: D.sigla, hint: D.nome, icon: D.icon, color: D.color, onClick: () => location.hash = '#/emitir/' + D.key }))], { align, width: 300 });
}

Views.dashboard = function (root) {
  const st = Views._dash || (Views._dash = { period: 30, hidden: {} });
  App.onDataChange = () => Views.dashboard(root);
  const P = st.period;
  const start = startOfDay(new Date(+TODAY - (P - 1) * DAY));
  const prevStart = new Date(+start - P * DAY);

  const kp = Object.values(DOCS).map(D => {
    const list = DB[D.key];
    const cur = list.filter(d => d.emissao >= start), prev = list.filter(d => d.emissao >= prevStart && d.emissao < start);
    const ok = cur.filter(d => isValid(d.status));
    const trend = prev.length ? (cur.length - prev.length) / prev.length * 100 : 0;
    const sp = []; const sz = Math.max(1, Math.round(P / 14));
    for (let i = 13; i >= 0; i--) { const to = +TODAY - i * sz * DAY, from = to - sz * DAY; sp.push(list.filter(d => d.emissao > from && d.emissao <= to).length); }
    return { D, cur, ok, total: ok.reduce((s, d) => s + d.valor, 0), trend, sp, rate: cur.length ? Math.round(ok.length / cur.length * 100) : 0 };
  });
  const allCur = kp.flatMap(k => k.cur);
  const allOk = kp.reduce((s, k) => s + k.ok.length, 0);
  const totalVal = kp.reduce((s, k) => s + k.total, 0);
  const pendList = allDocs().filter(d => d.status === 'rejeitada' || d.status === 'processando').sort((a, b) => b.emissao - a.emissao);
  const openMan = DB.mdfe.filter(d => d.status === 'autorizada').length + DB.ciot.filter(d => d.status === 'autorizada').length;

  /* série do gráfico */
  const n = P === 90 ? 13 : P, size = P === 90 ? 7 : 1;
  const end = new Date(TODAY); end.setHours(23, 59, 59, 999);
  const ser = [];
  for (let i = n - 1; i >= 0; i--) {
    const to = new Date(+end - i * size * DAY), from = new Date(+to - size * DAY), counts = {};
    for (const k in DOCS) counts[k] = DB[k].filter(x => x.emissao > from && x.emissao <= to).length;
    ser.push({ from, to, counts, label: size === 1 ? `${to.getDate()} ${MES_CURTO[to.getMonth()]}` : `${new Date(+from + DAY).getDate()} ${MES_CURTO[new Date(+from + DAY).getMonth()]}` });
  }
  const keys = Object.keys(DOCS).filter(k => !st.hidden[k]);
  const maxV = Math.max(1, ...ser.map(b => keys.reduce((s, k) => s + b.counts[k], 0)));
  const nice = niceMax(maxV), every = Math.ceil(n / 10);

  /* distribuição por status */
  const byStatus = {};
  allCur.forEach(d => byStatus[d.status] = (byStatus[d.status] || 0) + 1);
  const statusParts = Object.keys(STATUS).map(s => ({ s, v: byStatus[s] || 0, color: TONE_COLOR[STATUS[s].tone] })).filter(p => p.v);
  if (byStatus.denegada && byStatus.rejeitada) statusParts.find(p => p.s === 'denegada').color = '#be123c';

  const certDays = Math.ceil((CERT.validade - TODAY) / DAY);
  const certPct = Math.max(0, Math.min(100, certDays / 365 * 100));
  const recent = allDocs().sort((a, b) => b.emissao - a.emissao).slice(0, 7);

  root.innerHTML = `
  <div class="page-head">
    <div><div class="eyebrow">${icon('sparkles', 14)}${saudacao()}, Marina</div><h1>Central fiscal</h1><p class="sub">Acompanhe em tempo real a emissão, autorização e os eventos de todos os documentos fiscais eletrônicos da operação.</p></div>
    <div class="head-actions">${UI.seg({ field: 'period', value: P, options: [{ value: 7, label: '7 dias' }, { value: 30, label: '30 dias' }, { value: 90, label: '90 dias' }] })}
      <button class="btn primary" id="btnEmit">${icon('plus', 16)}Emitir documento${icon('chevDown', 14)}</button></div>
  </div>

  <section class="hero card">
    <div class="hero-item"><span class="hero-ic">${icon('fileText', 20)}</span><div><small>Documentos emitidos</small><strong>${fmtNum(allCur.length)}</strong><em>nos últimos ${P} dias</em></div></div>
    <div class="hero-item"><span class="hero-ic">${icon('dollar', 20)}</span><div><small>Valor movimentado</small><strong>${fmtCompact(totalVal)}</strong><em>em documentos válidos</em></div></div>
    <div class="hero-item"><span class="hero-ic">${icon('shield', 20)}</span><div><small>Taxa de autorização</small><strong>${allCur.length ? (Math.round(allOk / allCur.length * 1000) / 10).toLocaleString('pt-BR') : 0}%</strong><em>meta da operação: 97%</em></div></div>
    <div class="hero-item"><span class="hero-ic">${icon('zap', 20)}</span><div><small>Tempo médio de autorização</small><strong>1,8 s</strong><em>${icon('arrowDown', 12)} 0,4 s vs. período anterior</em></div></div>
  </section>

  <div class="kpi-grid">${kp.map(k => `
    <a class="kpi" href="#/docs/${k.D.key}" style="--accent:${k.D.color}">
      <div class="kpi-top"><span class="kpi-ic">${icon(k.D.icon, 18)}</span><div class="kpi-name"><strong>${k.D.sigla}</strong><small>${k.D.curto}</small></div></div>
      <div class="kpi-val-row"><div class="kpi-value">${fmtNum(k.cur.length)}</div><span class="trend ${k.trend >= 0 ? 'up' : 'down'}">${icon(k.trend >= 0 ? 'arrowUpRight' : 'arrowDownRight', 12)}${Math.abs(k.trend).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</span></div>
      <div class="kpi-sub">${fmtCompact(k.total)} ${k.D.key === 'mdfe' ? 'em carga manifestada' : k.D.key === 'ciot' ? 'em fretes contratados' : 'em documentos válidos'}</div>
      <div class="kpi-spark">${spark(k.sp, k.D.color)}</div>
      <div class="kpi-foot"><span><i class="rate" style="--p:${k.rate}%"></i>${k.rate}% autorizados</span><span class="kpi-link">Abrir${icon('arrowRight', 13)}</span></div>
    </a>`).join('')}</div>

  <div class="dash-grid">
    <section class="card span-8">
      <div class="card-head"><div><h3>Volume de emissões</h3><p>${P === 90 ? 'Agrupado por semana' : 'Documentos por dia'} · todos os modelos</p></div>
        <div class="legend">${Object.values(DOCS).map(D => `<button class="lg ${st.hidden[D.key] ? 'off' : ''}" data-lg="${D.key}" style="--accent:${D.color}"><i></i>${D.sigla}</button>`).join('')}</div></div>
      <div class="chart" id="chart">
        <div class="chart-grid">${[1, .75, .5, .25, 0].map(f => `<div class="gl"><span>${fmtNum(Math.round(nice * f))}</span></div>`).join('')}</div>
        <div class="chart-bars">${ser.map((b, i) => { const tot = keys.reduce((s, k) => s + b.counts[k], 0); return `<div class="bar-col" data-i="${i}"><div class="bar-stack" style="height:${tot / nice * 100}%">${keys.map(k => b.counts[k] ? `<i style="flex:${b.counts[k]};background:${DOCS[k].color}"></i>` : '').join('')}</div><span class="bar-lbl">${(n - 1 - i) % every === 0 ? b.label : ''}</span></div>`; }).join('')}</div>
        <div class="chart-tip" id="chartTip"></div>
      </div>
    </section>

    <section class="card span-4">
      <div class="card-head"><div><h3>Saúde dos serviços</h3><p>Órgãos autorizadores em tempo real</p></div><button class="icon-btn bordered" id="svcRefresh" data-tip="Consultar status">${icon('refresh', 16)}</button></div>
      <div class="svc-list" id="svcList"></div>
      <div class="svc-foot">${icon('wifi', 14)}Última verificação <span id="svcTime">há poucos segundos</span></div>
    </section>

    <section class="card span-4">
      <div class="card-head"><div><h3>Situação dos documentos</h3><p>Últimos ${P} dias</p></div></div>
      <div class="donut-wrap">${donut(statusParts, 168, 20)}<div class="donut-c"><strong>${fmtNum(allCur.length)}</strong><small>documentos</small></div></div>
      <div class="st-legend">${statusParts.map(p => `<div><i style="background:${p.color}"></i><span>${STATUS[p.s].label}</span><strong>${fmtNum(p.v)}</strong><em>${(p.v / allCur.length * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</em></div>`).join('')}</div>
    </section>

    <section class="card span-4">
      <div class="card-head"><div><h3>Pendências</h3><p>${pendList.length} documentos exigem atenção</p></div>${openMan ? `<span class="pill warning">${openMan} em aberto</span>` : ''}</div>
      <div class="pend-list">${pendList.length ? pendList.slice(0, 5).map(d => `<button class="pend" data-doc="${d.id}">${typeChip(d.type)}<div><strong>${docTitle(d)}</strong><span>${esc(d.status === 'rejeitada' ? d.motivo : 'Aguardando retorno do lote')}</span></div><em>${timeAgo(d.emissao)}</em>${icon('chevRight', 16, 'pend-go')}</button>`).join('')
        : `<div class="empty sm"><div class="empty-art" style="--accent:#22c55e">${icon('checkCircle', 24)}</div><strong>Tudo em dia</strong><span>Nenhuma rejeição ou lote pendente.</span></div>`}</div>
    </section>

    <section class="card span-4 cert-card">
      <div class="card-head"><div><h3>Certificado digital</h3><p>${CERT.tipo} · ${CERT.emissor}</p></div><span class="pill ${certDays < 90 ? 'warning' : 'success'}">${certDays < 90 ? 'Renovar em breve' : 'Válido'}</span></div>
      <div class="cert-body">
        <div class="ring" style="--p:${certPct}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" class="ring-v" style="stroke-dasharray:${(certPct / 100 * 326.7).toFixed(1)} 326.7"/></svg><div><strong>${certDays}</strong><small>dias restantes</small></div></div>
        <div class="cert-info"><div><small>Titular</small><span>${EMPRESA.razao}</span></div><div><small>Validade</small><span>${fmtDate(CERT.validade)}</span></div><div><small>Série</small><span class="mono">${CERT.serie}</span></div></div>
      </div>
      <a class="btn soft block" href="#/config">${icon('key', 15)}Gerenciar certificado</a>
    </section>

    <section class="card span-12">
      <div class="card-head"><div><h3>Últimas emissões</h3><p>Atividade mais recente em todos os modelos</p></div><button class="btn ghost sm" id="btnPal">${icon('search', 14)}Buscar documento</button></div>
      <div class="recent">${recent.map(d => `<button class="rec" data-doc="${d.id}">${typeChip(d.type)}<div class="rec-main"><strong>${docTitle(d)}</strong><span>${esc(partyName(d))}</span></div><span class="rec-val">${fmtBRL(d.valor)}</span>${chip(d.type, d.status)}<em>${timeAgo(d.emissao)}</em></button>`).join('')}</div>
    </section>
  </div>`;

  /* serviços */
  const drawSvc = () => {
    $('#svcList', root).innerHTML = SERVICES.map(s => `<div class="svc" style="--accent:${DOCS[s.k].color}"><span class="svc-dot ${s.st}"></span><div class="svc-txt"><strong>${s.nome}</strong><small>${s.org}</small></div><div class="svc-lat"><div class="lat-bar"><i class="${s.st}" style="width:${Math.min(100, s.ms / 15)}%"></i></div><span class="${s.st}">${s.ms >= 1000 ? (s.ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' s' : s.ms + ' ms'}</span></div></div>`).join('');
  };
  drawSvc();
  $('#svcRefresh', root).onclick = e => {
    const b = e.currentTarget; b.classList.add('spinning');
    setTimeout(() => {
      SERVICES.forEach(s => { s.ms = Math.round(s.k === 'mdfe' ? 600 + Math.random() * 900 : 140 + Math.random() * 320); s.st = s.ms > 1000 ? 'warn' : 'ok'; });
      drawSvc(); b.classList.remove('spinning'); $('#svcTime', root).textContent = 'agora mesmo';
      toast({ title: 'Status atualizado', msg: SERVICES.some(s => s.st === 'warn') ? 'Um serviço apresenta lentidão' : 'Todos os serviços operando normalmente', tone: SERVICES.some(s => s.st === 'warn') ? 'warning' : 'success' });
    }, 1100);
  };

  /* eventos */
  root.querySelector('[data-seg]').addEventListener('ui-seg', e => { st.period = +e.detail.value; Views.dashboard(root); });
  $('#btnEmit', root).onclick = e => emitMenu(e.currentTarget);
  $('#btnPal', root).onclick = () => Palette.open();
  root.onclick = e => {
    const lg = e.target.closest('[data-lg]');
    if (lg) { const k = lg.dataset.lg; st.hidden[k] = !st.hidden[k]; if (Object.keys(DOCS).every(x => st.hidden[x])) st.hidden[k] = false; Views.dashboard(root); return; }
    const dd = e.target.closest('[data-doc]');
    if (dd) openDoc(findDoc(dd.dataset.doc));
  };
  const chart = $('#chart', root), tip = $('#chartTip', root);
  chart.addEventListener('mousemove', e => {
    const col = e.target.closest('.bar-col');
    if (!col) { tip.classList.remove('show'); return; }
    const b = ser[+col.dataset.i], tot = keys.reduce((s, k) => s + b.counts[k], 0);
    tip.innerHTML = `<strong>${size === 1 ? fmtDate(b.to) : `${fmtDate(new Date(+b.from + DAY))} – ${fmtDate(b.to)}`}</strong>${keys.map(k => `<div><i style="background:${DOCS[k].color}"></i><span>${DOCS[k].sigla}</span><b>${b.counts[k]}</b></div>`).join('')}<div class="tip-tot"><span>Total</span><b>${tot}</b></div>`;
    const cr = chart.getBoundingClientRect(), r = col.getBoundingClientRect();
    let x = r.left - cr.left + r.width / 2 - tip.offsetWidth / 2;
    x = Math.max(0, Math.min(x, cr.width - tip.offsetWidth));
    tip.style.left = x + 'px';
    tip.classList.add('show');
    $$('.bar-col', chart).forEach(c => c.classList.toggle('hover', c === col));
  });
  chart.addEventListener('mouseleave', () => { tip.classList.remove('show'); $$('.bar-col', chart).forEach(c => c.classList.remove('hover')); });
};
