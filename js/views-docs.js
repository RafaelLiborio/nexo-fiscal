/* ==========================================================
   Nexo Fiscal · Listagem de documentos, detalhes e ações
   ========================================================== */
const twoLine = (a, b) => `<div class="cell-2"><span>${esc(a)}</span><small>${esc(b)}</small></div>`;
const partyCell = (nome, sub) => `<div class="cell-party">${avatar(nome)}<div><strong>${esc(nome)}</strong><small>${esc(sub)}</small></div></div>`;
const numCell = d => `<div class="cell-num"><strong>${docNumber(d)}</strong><small>Série ${d.serie}</small></div>`;
const dateCell = d => `<div class="cell-2"><span>${fmtDate(d.emissao)}</span><small>${fmtTime(d.emissao)}</small></div>`;
const moneyCell = v => `<strong class="money">${fmtBRL(v)}</strong>`;
const routeCell = d => `<div class="cell-route"><span>${esc(d.origem[0])}<em>${d.origem[1]}</em></span>${icon('arrowRight', 13)}<span>${esc(d.destino[0])}<em>${d.destino[1]}</em></span></div>`;
const percCell = p => `<div class="perc">${p.map((u, i) => `${i ? '<i></i>' : ''}<span>${u}</span>`).join('')}</div>`;

const COL_NUM = { k: 'numero', label: 'Número', sort: d => d.numero, render: numCell };
const COL_EMI = { k: 'emissao', label: 'Emissão', sort: d => +d.emissao, render: dateCell };
const COL_ST = { k: 'status', label: 'Situação', sort: d => d.status, render: d => chip(d.type, d.status) };
const COLS = {
  nfe: [COL_NUM,
    { k: 'parte', label: 'Destinatário', sort: d => d.parte.nome, render: d => partyCell(d.parte.nome, `${d.parte.doc} · ${d.parte.cidade}/${d.parte.uf}`) },
    { k: 'nat', label: 'Natureza / CFOP', cls: 'hide-lg', render: d => twoLine(d.natureza.nome, 'CFOP ' + d.cfop) },
    COL_EMI, { k: 'valor', label: 'Valor total', cls: 'num', sort: d => d.valor, render: d => moneyCell(d.valor) }, COL_ST],
  nfse: [COL_NUM,
    { k: 'parte', label: 'Tomador', sort: d => d.parte.nome, render: d => partyCell(d.parte.nome, `${d.parte.doc} · ${d.parte.cidade}/${d.parte.uf}`) },
    { k: 'serv', label: 'Serviço', cls: 'hide-lg', render: d => twoLine(d.servico.desc, `Item ${d.servico.cod} · ISS ${d.aliq}%`) },
    COL_EMI, { k: 'valor', label: 'Valor do serviço', cls: 'num', sort: d => d.valor, render: d => moneyCell(d.valor) }, COL_ST],
  cte: [COL_NUM,
    { k: 'parte', label: 'Tomador', sort: d => d.parte.nome, render: d => partyCell(d.parte.nome, d.parte.doc) },
    { k: 'rota', label: 'Rota', cls: 'hide-lg', render: routeCell },
    COL_EMI, { k: 'valor', label: 'Valor do frete', cls: 'num', sort: d => d.valor, render: d => moneyCell(d.valor) }, COL_ST],
  mdfe: [COL_NUM,
    { k: 'perc', label: 'Percurso', render: d => percCell(d.percurso) },
    { k: 'vei', label: 'Veículo / Condutor', cls: 'hide-lg', render: d => twoLine(`${d.veiculo.placa} · ${d.veiculo.tipo}`, d.motorista.nome) },
    COL_EMI, { k: 'peso', label: 'Carga', cls: 'num', sort: d => d.peso, render: d => `<div class="cell-2 r"><strong class="money">${fmtNum(d.peso)} kg</strong><small>${fmtBRL(d.valor)}</small></div>` }, COL_ST],
  ciot: [{ k: 'numero', label: 'Código CIOT', sort: d => d.numero, render: d => `<div class="cell-num"><strong class="mono">${docNumber(d)}</strong><small>${d.tipoTac}</small></div>` },
    { k: 'parte', label: 'Contratado (TAC)', sort: d => d.parte.nome, render: d => partyCell(d.parte.nome, 'CPF ' + d.parte.doc) },
    { k: 'rota', label: 'Rota', cls: 'hide-lg', render: routeCell },
    COL_EMI, { k: 'valor', label: 'Frete contratado', cls: 'num', sort: d => d.valor, render: d => moneyCell(d.valor) }, COL_ST]
};
const F3 = {
  nfe: { ph: 'Todas as naturezas', icon: 'layers', get: d => d.natureza.nome },
  nfse: { ph: 'Todos os serviços', icon: 'briefcase', get: d => `${d.servico.cod} · ${d.servico.desc}` },
  cte: { ph: 'Todas as cargas', icon: 'package', get: d => d.produto },
  mdfe: { ph: 'Todos os veículos', icon: 'truck', get: d => d.veiculo.placa },
  ciot: { ph: 'Todas as formas de pagamento', icon: 'wallet', get: d => d.pagamento }
};

/* ================= Tela de listagem ================= */
Views.docs = function (root, type) {
  const D = DOCS[type];
  if (!D) { location.hash = '#/dashboard'; return; }
  Views._docs = Views._docs || {};
  const S = Views._docs[type] || (Views._docs[type] = { tab: 'todos', q: '', uf: '', f3: '', from: null, to: null, sort: { k: 'emissao', dir: -1 }, page: 1, size: 10, sel: new Set() });
  const cols = COLS[type], f3 = F3[type];
  let pageIds = [], timer = null, qTimer = null;

  const monthDocs = DB[type].filter(d => d.emissao.getMonth() === TODAY.getMonth() && d.emissao.getFullYear() === TODAY.getFullYear());
  const validMonth = monthDocs.filter(d => isValid(d.status));
  const pend = DB[type].filter(d => d.status === 'rejeitada' || d.status === 'processando').length;
  const open = DB[type].filter(d => d.status === 'autorizada').length;
  const stats = [
    ['Emitidos no mês', fmtNum(monthDocs.length), 'fileText', `${MESES[TODAY.getMonth()]} de ${TODAY.getFullYear()}`],
    [type === 'mdfe' ? 'Carga manifestada' : type === 'ciot' ? 'Frete contratado' : 'Valor no mês', fmtCompact(validMonth.reduce((s, d) => s + d.valor, 0)), 'dollar', 'Somente documentos válidos'],
    ['Taxa de autorização', (monthDocs.length ? Math.round(validMonth.length / monthDocs.length * 1000) / 10 : 0).toLocaleString('pt-BR') + '%', 'shield', 'Primeira transmissão'],
    (type === 'mdfe' || type === 'ciot')
      ? ['Em aberto', fmtNum(open), 'flag', 'Aguardando encerramento', open ? 'warning' : '']
      : ['Pendências', fmtNum(pend), 'alert', 'Rejeitados ou em processamento', pend ? 'danger' : '']
  ];

  root.innerHTML = `
  <div class="page-head" style="--accent:${D.color}">
    <div class="doc-title">
      <div class="doc-badge">${icon(D.icon, 26)}</div>
      <div><div class="eyebrow">${D.modelo} · ${D.orgao}</div><h1>${D.sigla} <span>${D.nome}</span></h1><p class="sub">${D.desc}</p></div>
    </div>
    <div class="head-actions">
      <button class="btn ghost" id="btnExport">${icon('download', 16)}Exportar${icon('chevDown', 14)}</button>
      <button class="icon-btn bordered" id="btnSync" data-tip="Sincronizar com ${D.orgao}">${icon('refresh', 17)}</button>
      <a class="btn primary accent" href="#/emitir/${type}">${icon('plus', 16)}Emitir ${D.sigla}</a>
    </div>
  </div>
  <div class="mini-stats" style="--accent:${D.color}">${stats.map(s => `<div class="mini ${s[4] ? 'tone-' + s[4] : ''}"><span class="mini-ic">${icon(s[2], 18)}</span><div><small>${s[0]}</small><strong>${s[1]}</strong><em>${s[3]}</em></div></div>`).join('')}</div>
  <div class="card table-card" style="--accent:${D.color}">
    <div class="tabs-row" id="tabs"></div>
    <div class="filters">
      <div class="input search grow">${icon('search', 16)}<input id="q" placeholder="Buscar por número, chave, ${D.parte.toLowerCase()} ou CNPJ…" value="${esc(S.q)}" autocomplete="off" spellcheck="false"><button class="icon-btn sm clear-q ${S.q ? '' : 'hidden'}" id="clearQ">${icon('x', 14)}</button></div>
      <div id="fUf" class="f-item"></div><div id="fRange" class="f-item"></div><div id="f3" class="f-item wide"></div>
      <button class="btn ghost sm" id="clearF">${icon('rotate', 15)}Limpar</button>
    </div>
    <div id="tableWrap"></div>
  </div>
  <div class="bulk-bar" id="bulk"></div>`;

  const ufs = [...new Set(DB[type].map(docUF))].sort();
  const f3vals = [...new Set(DB[type].map(f3.get))].sort();
  const mountFilters = () => {
    $('#fUf', root).innerHTML = UI.select({ value: S.uf, icon: 'mapPin', searchable: true, popWidth: 240, options: [{ value: '', label: 'Todas as UFs' }, ...ufs.map(u => ({ value: u, label: UF_NOMES[u], hint: u }))], onChange: v => { S.uf = v; S.page = 1; refresh(true); } });
    $('#fRange', root).innerHTML = UI.range({ from: S.from, to: S.to, placeholder: 'Período de emissão', onChange: (f, t) => { S.from = f; S.to = t; S.page = 1; refresh(true); } });
    $('#f3', root).innerHTML = UI.select({ value: S.f3, icon: f3.icon, searchable: f3vals.length > 6, popWidth: 320, options: [{ value: '', label: f3.ph }, ...f3vals.map(v => ({ value: v, label: v }))], onChange: v => { S.f3 = v; S.page = 1; refresh(true); } });
  };
  mountFilters();

  const filtered = () => {
    const q = norm(S.q.trim()).replace(/\s/g, ''), to = S.to || S.from;
    return DB[type].filter(d =>
      (!q || d.search.replace(/\s/g, '').includes(q)) && (!S.uf || docUF(d) === S.uf) && (!S.f3 || f3.get(d) === S.f3) &&
      (!S.from || toISO(d.emissao) >= S.from) && (!to || toISO(d.emissao) <= to));
  };
  const sorter = (a, b) => {
    const c = cols.find(x => x.k === S.sort.k) || COL_EMI;
    const va = c.sort(a), vb = c.sort(b);
    return (va > vb ? 1 : va < vb ? -1 : 0) * S.sort.dir;
  };

  function renderTabs(base) {
    const keys = ['todos', ...Object.keys(WEIGHTS[type])];
    $('#tabs', root).innerHTML = `<div class="tabs">${keys.map(k => {
      const n = k === 'todos' ? base.length : base.filter(d => d.status === k).length;
      return `<button class="${S.tab === k ? 'active' : ''}" data-tab="${k}">${k !== 'todos' ? `<i class="tdot tone-${STATUS[k].tone}"></i>` : ''}${tabLabel(type, k)}<span class="count">${fmtNum(n)}</span></button>`;
    }).join('')}</div>`;
  }
  function skeleton() {
    return `<div class="table-scroll"><table class="tbl"><tbody>${Array.from({ length: Math.min(S.size, 8) }, () => `<tr class="sk-row"><td class="w-check"><i class="sk" style="width:18px;height:18px"></i></td>${cols.map((c, i) => `<td class="${c.cls || ''}"><i class="sk" style="width:${[70, 85, 60, 50, 65, 55][i] || 60}%"></i>${i === 1 ? '<i class="sk sm" style="width:45%"></i>' : ''}</td>`).join('')}<td></td></tr>`).join('')}</tbody></table></div>`;
  }
  function pager(total, pages) {
    const p = S.page, set = new Set([1, pages, p - 1, p, p + 1].filter(x => x >= 1 && x <= pages));
    const arr = [...set].sort((a, b) => a - b);
    let html = '', last = 0;
    arr.forEach(n => { if (n - last > 1) html += '<span class="pg-gap">…</span>'; html += `<button class="pg ${n === p ? 'active' : ''}" data-page="${n}">${n}</button>`; last = n; });
    return `<div class="pager"><button class="pg" data-page="${p - 1}" ${p <= 1 ? 'disabled' : ''}>${icon('chevLeft', 16)}</button>${html}<button class="pg" data-page="${p + 1}" ${p >= pages ? 'disabled' : ''}>${icon('chevRight', 16)}</button></div>`;
  }
  function renderTable(list, slice, pages) {
    const wrap = $('#tableWrap', root); if (!wrap) return;
    pageIds = slice.map(d => d.id);
    if (!list.length) {
      wrap.innerHTML = `<div class="empty"><div class="empty-art" style="--accent:${D.color}">${icon('search', 28)}</div><strong>Nenhum documento encontrado</strong><span>Não há ${D.sigla} que correspondam aos filtros aplicados. Ajuste a busca ou limpe os filtros.</span><button class="btn soft" data-clear>${icon('rotate', 15)}Limpar filtros</button></div>`;
      return;
    }
    const selOnPage = pageIds.filter(id => S.sel.has(id)).length;
    const allState = selOnPage === 0 ? false : selOnPage === pageIds.length ? true : 'partial';
    const from = (S.page - 1) * S.size + 1, to = from + slice.length - 1;
    wrap.innerHTML = `<div class="table-scroll"><table class="tbl">
      <thead><tr><th class="w-check">${UI.check(allState, 'data-checkall')}</th>${cols.map(c => `<th class="${c.cls || ''} ${c.sort ? 'sortable' : ''} ${S.sort.k === c.k ? 'sorted' : ''}" ${c.sort ? `data-sort="${c.k}"` : ''}><span>${c.label}${c.sort ? icon(S.sort.k === c.k ? (S.sort.dir > 0 ? 'arrowUp' : 'arrowDown') : 'chevUpDown', 13, 'sort-ic') : ''}</span></th>`).join('')}<th class="w-act"></th></tr></thead>
      <tbody>${slice.map(d => `<tr data-id="${d.id}" class="${S.sel.has(d.id) ? 'selected' : ''} ${d._new ? 'is-new' : ''}">
        <td class="w-check">${UI.check(S.sel.has(d.id), `data-rowcheck="${d.id}"`)}</td>
        ${cols.map(c => `<td class="${c.cls || ''}" data-label="${c.label}">${c.render(d)}</td>`).join('')}
        <td class="w-act"><button class="icon-btn sm" data-kebab="${d.id}">${icon('more', 17)}</button></td></tr>`).join('')}
      </tbody></table></div>
      <div class="tbl-foot"><span class="muted">Mostrando <strong>${fmtNum(from)}–${fmtNum(to)}</strong> de <strong>${fmtNum(list.length)}</strong> documentos</span>
      <div class="tbl-foot-r"><span class="muted hide-sm">Por página</span><div id="pgSize"></div>${pager(list.length, pages)}</div></div>`;
    $('#pgSize', wrap).innerHTML = UI.select({ value: S.size, cls: 'sm', align: 'right', options: [10, 20, 50].map(n => ({ value: n, label: String(n) })), onChange: v => { S.size = +v; S.page = 1; refresh(true); } });
  }
  function renderBulk() {
    const b = $('#bulk', root); if (!b) return;
    const n = S.sel.size;
    b.classList.toggle('show', n > 0);
    if (!n) return;
    b.innerHTML = `<div class="bulk-inner"><span class="bulk-count">${n}</span><span>${n > 1 ? 'documentos selecionados' : 'documento selecionado'}</span><div class="bulk-sep"></div>
      <button class="btn ghost sm" data-bulk="xml">${icon('code', 15)}Baixar XMLs</button>
      <button class="btn ghost sm" data-bulk="pdf">${icon('printer', 15)}Imprimir ${D.aux}</button>
      <button class="btn ghost sm hide-sm" data-bulk="mail">${icon('mail', 15)}Enviar por e-mail</button>
      <button class="icon-btn sm" data-bulk="clear">${icon('x', 16)}</button></div>`;
  }
  function refresh(sk) {
    const base = filtered();
    renderTabs(base);
    const list = base.filter(d => S.tab === 'todos' || d.status === S.tab).sort(sorter);
    const pages = Math.max(1, Math.ceil(list.length / S.size));
    if (S.page > pages) S.page = pages;
    const slice = list.slice((S.page - 1) * S.size, S.page * S.size);
    clearTimeout(timer);
    if (sk) { $('#tableWrap', root).innerHTML = skeleton(); timer = setTimeout(() => renderTable(list, slice, pages), 340); }
    else renderTable(list, slice, pages);
    renderBulk();
    const cq = $('#clearQ', root); cq && cq.classList.toggle('hidden', !S.q);
  }

  /* ---- eventos ---- */
  $('#q', root).addEventListener('input', e => { S.q = e.target.value; S.page = 1; clearTimeout(qTimer); qTimer = setTimeout(() => refresh(true), 220); });
  $('#clearQ', root).onclick = () => { S.q = ''; $('#q', root).value = ''; refresh(true); };
  $('#clearF', root).onclick = () => { Object.assign(S, { q: '', uf: '', f3: '', from: null, to: null, tab: 'todos', page: 1 }); $('#q', root).value = ''; mountFilters(); refresh(true); };
  $('#tabs', root).addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (!t) return; S.tab = t.dataset.tab; S.page = 1; refresh(true); });
  $('#btnExport', root).onclick = e => UI.menu(e.currentTarget, [
    { header: 'Exportar resultados' },
    { label: 'Planilha Excel (.xlsx)', icon: 'grid', onClick: () => fakeExport('xlsx') },
    { label: 'Arquivo CSV', icon: 'fileText', onClick: () => fakeExport('csv') },
    { label: 'Lote de XMLs (.zip)', icon: 'code', onClick: () => fakeExport('zip') },
    { label: 'Relatório gerencial (PDF)', icon: 'printer', onClick: () => fakeExport('pdf') }
  ]);
  const fakeExport = ext => {
    toast({ title: 'Gerando arquivo…', msg: `Preparando ${fmtNum(filtered().length)} registros`, tone: 'info', duration: 1800 });
    setTimeout(() => toast({ title: 'Exportação concluída', msg: `${D.sigla.toLowerCase().replace('-', '')}_${toISO(TODAY)}.${ext}` }), 1600);
  };
  $('#btnSync', root).onclick = e => {
    const b = e.currentTarget; b.classList.add('spinning');
    setTimeout(() => {
      b.classList.remove('spinning');
      const pendList = DB[type].filter(d => d.status === 'processando');
      pendList.forEach(d => { d.status = 'autorizada'; d.protocolo = '1352' + digits(11); finalizeDoc(d); });
      refresh(); renderSidebar();
      toast({ title: 'Sincronização concluída', msg: pendList.length ? `${pendList.length} documento(s) atualizado(s) para autorizado` : `Todos os documentos estão atualizados com ${D.orgao}` });
    }, 1300);
  };
  const tw = $('#tableWrap', root);
  tw.addEventListener('click', e => {
    const th = e.target.closest('[data-sort]');
    if (th) { const k = th.dataset.sort; S.sort = { k, dir: S.sort.k === k ? -S.sort.dir : -1 }; refresh(); return; }
    if (e.target.closest('[data-checkall]')) { const all = pageIds.every(id => S.sel.has(id)); pageIds.forEach(id => all ? S.sel.delete(id) : S.sel.add(id)); refresh(); return; }
    const rc = e.target.closest('[data-rowcheck]');
    if (rc) { const id = rc.dataset.rowcheck; S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); refresh(); return; }
    const kb = e.target.closest('[data-kebab]');
    if (kb) { UI.menu(kb, docActions(findDoc(kb.dataset.kebab)), { width: 230 }); return; }
    const pg = e.target.closest('[data-page]');
    if (pg && !pg.disabled) { S.page = +pg.dataset.page; refresh(); $('#view').scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (e.target.closest('[data-clear]')) { $('#clearF', root).click(); return; }
    if (e.target.closest('[data-select]')) return;
    const tr = e.target.closest('tr[data-id]');
    if (tr) openDoc(findDoc(tr.dataset.id));
  });
  $('#bulk', root).addEventListener('click', e => {
    const b = e.target.closest('[data-bulk]'); if (!b) return;
    const n = S.sel.size, k = b.dataset.bulk;
    if (k === 'clear') { S.sel.clear(); refresh(); return; }
    if (k === 'xml') toast({ title: `${n} XMLs compactados`, msg: `lote_${D.sigla.toLowerCase().replace('-', '')}_${toISO(TODAY)}.zip` });
    if (k === 'pdf') toast({ title: `${n} ${D.aux} enviados para impressão`, msg: 'Impressora padrão · Expedição 01' });
    if (k === 'mail') toast({ title: 'E-mails enfileirados', msg: `${n} documentos serão enviados aos respectivos destinatários` });
  });

  App.onDataChange = () => refresh();
  refresh();
};

/* ================= Detalhes (drawer) ================= */
function docInfo(d) {
  switch (d.type) {
    case 'nfe': {
      const aliq = d.aliqIcms || icmsAliqFromSP(d.parte.uf, d.itens?.[0]?.orig || '0', false);
      return [['Natureza da operação (natOp)', d.natureza.nome, 2], ['CFOP', d.cfop], ['Série', d.serie], ['Destino (idDest)', d.idDest === '1' ? '1 · Interna' : '2 · Interestadual'], ['Alíquota ICMS', aliq + '%'], ['Valor ICMS', fmtBRL(d.vICMS || d.valor * aliq / 100)], ['Modalidade frete', `modFrete ${d.modFrete || '0'}`], ['Valor total (vNF)', fmtBRL(d.valor)]];
    }
    case 'nfse': return [['Serviço (cTribNac)', `${d.servico.cod} · ${d.servico.desc}`, 2], ['Código NBS', d.servico.nbs || '106012000'], ['Município (IBGE)', `${d.municipio} (${d.cLocPrestacao || EMPRESA.ibge})`], ['Alíquota ISS', d.aliq + '%'], ['Tributação', d.tribISSQN === '3' ? 'Exportação' : 'Tributável'], ['Valor do serviço', fmtBRL(d.valor)], ['ISS', fmtBRL(d.valor * d.aliq / 100)]];
    case 'cte': return [['Rota (IBGE)', `${d.origem[0]}/${d.origem[1]} (${ibgeOf(d.origem)}) → ${d.destino[0]}/${d.destino[1]} (${ibgeOf(d.destino)})`, 2], ['Remetente', d.remetente.nome, 2], ['Destinatário', d.destinatario.nome, 2], ['Produto predominante', d.produto], ['CFOP', d.cfop], ['Modal / tipo', `${d.modal || '01'} · tpCTe ${d.tpCTe || '0'}`], ['CST / Alíq. ICMS', `${d.cst || '00'} · ${d.aliqIcms || icmsAliqFromSP(d.destino[1], '0', true)}%`], ['Peso bruto', fmtNum(d.peso) + ' kg'], ['Valor da carga', fmtBRL(d.valorCarga)], ['Prestação (vTPrest)', fmtBRL(d.valor)]];
    case 'mdfe': {
      const ufPer = d.ufPer || ufPercursoOf(d.origem[1], d.destino[1]);
      return [['UFs interm. (UFPer)', ufPer.length ? ufPer.join(' › ') : 'Direto (sem UF intermediária)', 2], ['Carregamento', `${d.origem[0]}/${d.origem[1]} (${ibgeOf(d.origem)})`], ['Descarregamento', `${d.destino[0]}/${d.destino[1]} (${ibgeOf(d.destino)})`], ['Veículo (rodo)', `${d.veiculo.placa} · Tara ${fmtNum(d.veiculo.tara || 18500)} kg · ${TIPOS_ROD[d.veiculo.tpRod] || 'Cavalo Mecânico'}`, 2], ['Condutor', `${d.motorista.nome} · CPF ${d.motorista.cpf}`, 2], ['tpEmit / tpTransp', `${d.tpEmit || '1'} · ${d.tpTransp || '1'}`], ['CT-e / NF-e', `${d.qtdCte} / ${d.qtdNfe}`], ['Peso total (qCarga)', fmtNum(d.peso) + ' kg'], ['Valor da carga', fmtBRL(d.valor)]];
    }
    case 'ciot': return [['Contratado (TAC)', `${d.parte.nome} · ${d.tipoTac}`, 2], ['RNTRC do TAC (8 díg.)', d.motorista.rntrc], ['Veículo / Eixos', `${d.veiculo.placa} · ${d.eixos || d.veiculo.eixos || 5} eixos`], ['Rota (IBGE)', `${d.origem[0]}/${d.origem[1]} (${ibgeOf(d.origem)}) → ${d.destino[0]}/${d.destino[1]} (${ibgeOf(d.destino)})`, 2], ['NCM 4 díg. / Distância', `${d.ncmCarga || '1201'} · ${fmtNum(d.distanciaKm || 860)} km`], ['Frete contratado', fmtBRL(d.valor)], ['Adiantamento', fmtBRL(d.adiantamento)], ['Vale-Pedágio Obrig.', fmtBRL(d.pedagio)], ['Pagamento (IPEF)', d.pagamento]];
  }
  return [];
}
function docParties(d) {
  const emit = { label: d.type === 'ciot' ? 'Contratante' : 'Emitente', nome: EMPRESA.razao, sub: `CNPJ ${EMPRESA.cnpj} · ${EMPRESA.cidade}/${EMPRESA.uf}` };
  if (d.type === 'mdfe') return [emit, { label: 'Condutor', nome: d.motorista.nome, sub: `CPF ${d.motorista.cpf} · CNH ${d.motorista.cnh}` }];
  if (d.type === 'ciot') return [emit, { label: 'Contratado (TAC)', nome: d.parte.nome, sub: `CPF ${d.parte.doc} · RNTRC ${d.motorista.rntrc}` }];
  return [emit, { label: DOCS[d.type].parte, nome: d.parte.nome, sub: `CNPJ ${d.parte.doc} · ${d.parte.cidade}/${d.parte.uf}` }];
}
function xmlOf(d) {
  const t = (n, v, a = '') => `<span class="x-t">&lt;${n}</span>${a ? ` <span class="x-a">${a}</span>` : ''}<span class="x-t">&gt;</span><span class="x-v">${esc(v)}</span><span class="x-t">&lt;/${n}&gt;</span>`;
  const o = (n, a = '') => `<span class="x-t">&lt;${n}</span>${a ? ` <span class="x-a">${a}</span>` : ''}<span class="x-t">&gt;</span>`;
  const c = n => `<span class="x-t">&lt;/${n}&gt;</span>`;
  const dhEmi = d.emissao.toISOString().slice(0, 19) + '-03:00';
  const tpAmb = App.ambiente === 'producao' ? '1' : '2';
  const L = ['<span class="x-c">&lt;?xml version="1.0" encoding="UTF-8"?&gt;</span>'];

  if (d.type === 'nfe') {
    const aliq = d.aliqIcms || icmsAliqFromSP(d.parte.uf, d.itens?.[0]?.orig || '0', false);
    const vICMS = d.vICMS || +(d.valor * aliq / 100).toFixed(2);
    L.push(o('nfeProc', 'versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe"'));
    L.push('  ' + o('NFe') + ' ' + o('infNFe', `versao="4.00" Id="NFe${d.chave}"`));
    L.push('    ' + o('ide'));
    L.push('      ' + t('cUF', UF_CUF[EMPRESA.uf] || '35') + ' ' + t('natOp', d.natureza.nome));
    L.push('      ' + t('mod', '55') + ' ' + t('serie', d.serie) + ' ' + t('nNF', d.numero));
    L.push('      ' + t('dhEmi', dhEmi) + ' ' + t('tpNF', '1') + ' ' + t('idDest', d.idDest || '2'));
    L.push('      ' + t('cMunFG', EMPRESA.ibge) + ' ' + t('finNFe', '1') + ' ' + t('indFinal', d.indFinal || '0') + ' ' + t('indPres', d.indPres || '9') + ' ' + t('tpAmb', tpAmb));
    L.push('    ' + c('ide'));
    L.push('    ' + o('emit') + ' ' + t('CNPJ', EMPRESA.cnpjDigits) + ' ' + t('xNome', EMPRESA.razao) + ' ' + t('IE', EMPRESA.ie.replace(/\D/g, '')) + ' ' + t('CRT', EMPRESA.crtCod) + ' ' + c('emit'));
    L.push('    ' + o('dest') + ' ' + t('CNPJ', d.parte.doc.replace(/\D/g, '')) + ' ' + t('xNome', d.parte.nome) + ' ' + t('indIEDest', '1') + ' ' + c('dest'));
    d.itens.forEach((it, i) => {
      L.push('    ' + o('det', `nItem="${i + 1}"`));
      L.push('      ' + o('prod'));
      L.push('        ' + t('cProd', it.cod) + ' ' + t('cEAN', it.ean || 'SEM GTIN') + ' ' + t('xProd', it.desc));
      L.push('        ' + t('NCM', it.ncm.replace(/\D/g, '')) + ' ' + t('CFOP', it.cfop || d.cfop) + ' ' + t('uCom', it.un));
      L.push('        ' + t('qCom', it.qtd.toFixed(4)) + ' ' + t('vUnCom', it.preco.toFixed(2)) + ' ' + t('vProd', it.total.toFixed(2)));
      L.push('      ' + c('prod'));
      L.push('      ' + o('imposto') + o('ICMS') + o('ICMS' + (it.cstIcms || '00')) + t('orig', it.orig || '0') + t('CST', it.cstIcms || '00') + t('pICMS', aliq.toFixed(2)) + c('ICMS' + (it.cstIcms || '00')) + c('ICMS') + c('imposto'));
      L.push('    ' + c('det'));
    });
    L.push('    ' + o('total') + o('ICMSTot') + t('vBC', d.valor.toFixed(2)) + ' ' + t('vICMS', vICMS.toFixed(2)) + ' ' + t('vProd', d.valor.toFixed(2)) + ' ' + t('vNF', d.valor.toFixed(2)) + c('ICMSTot') + c('total'));
    L.push('    ' + o('transp') + t('modFrete', d.modFrete || '0') + c('transp'));
    L.push('    ' + o('pag') + o('detPag') + t('tPag', d.tPag || '15') + ' ' + t('vPag', d.valor.toFixed(2)) + c('detPag') + c('pag'));
    L.push('  ' + c('infNFe') + ' ' + c('NFe'));
    L.push('  ' + o('Signature', 'xmlns="http://www.w3.org/2000/09/xmldsig#"') + '<span class="x-c">…</span>' + c('Signature'));
    if (d.protocolo) L.push('  ' + o('protNFe', 'versao="4.00"') + o('infProt') + t('chNFe', d.chave) + ' ' + t('nProt', d.protocolo) + ' ' + t('cStat', '100') + ' ' + t('xMotivo', 'Autorizado o uso da NF-e') + c('infProt') + c('protNFe'));
    L.push(c('nfeProc'));
  } else if (d.type === 'nfse') {
    L.push(o('NFSe', 'versao="1.00" xmlns="http://www.sped.fazenda.gov.br/nfse"'));
    L.push('  ' + o('infNFSe', `Id="NFS${d.chave}"`));
    L.push('    ' + t('nNFSe', d.numero) + ' ' + t('xLocEmi', EMPRESA.cidade));
    L.push('    ' + o('DPS', 'versao="1.00"') + o('infDPS', `Id="DPS${d.cLocPrestacao || EMPRESA.ibge}${EMPRESA.cnpjDigits}"`));
    L.push('      ' + t('tpAmb', tpAmb) + ' ' + t('dhEmi', dhEmi) + ' ' + t('serie', d.serie) + ' ' + t('nDPS', d.numero) + ' ' + t('dCompet', toISO(d.emissao)));
    L.push('      ' + o('prest') + t('CNPJ', EMPRESA.cnpjDigits) + ' ' + t('IM', EMPRESA.im.replace(/\D/g, '')) + c('prest'));
    L.push('      ' + o('toma') + t('CNPJ', d.parte.doc.replace(/\D/g, '')) + ' ' + t('xNome', d.parte.nome) + c('toma'));
    L.push('      ' + o('serv'));
    L.push('        ' + o('locPrest') + t('cLocPrestacao', d.cLocPrestacao || EMPRESA.ibge) + c('locPrest'));
    L.push('        ' + o('cServ') + t('cTribNac', d.servico.cTribNac || '110401') + ' ' + t('xDescServ', d.servico.desc) + ' ' + t('cNBS', d.servico.nbs || '106012000') + c('cServ'));
    L.push('      ' + c('serv'));
    L.push('      ' + o('valores') + o('vServPrest') + t('vServ', d.valor.toFixed(2)) + c('vServPrest') + o('trib') + o('tribMun') + t('tribISSQN', d.tribISSQN || '1') + ' ' + t('tpRetISSQN', d.tpRetISSQN || '1') + ' ' + t('pAliq', Number(d.aliq).toFixed(2)) + c('tribMun') + c('trib') + c('valores'));
    L.push('    ' + c('infDPS') + c('DPS'));
    L.push('  ' + c('infNFSe'));
    L.push('  ' + o('Signature', 'xmlns="http://www.w3.org/2000/09/xmldsig#"') + '<span class="x-c">…</span>' + c('Signature'));
    L.push(c('NFSe'));
  } else if (d.type === 'cte') {
    const aliq = d.aliqIcms || icmsAliqFromSP(d.destino[1], '0', true);
    const vICMS = +(d.valor * aliq / 100).toFixed(2);
    L.push(o('cteProc', 'versao="4.00" xmlns="http://www.portalfiscal.inf.br/cte"'));
    L.push('  ' + o('CTe') + ' ' + o('infCte', `versao="4.00" Id="CTe${d.chave}"`));
    L.push('    ' + o('ide'));
    L.push('      ' + t('cUF', UF_CUF[EMPRESA.uf] || '35') + ' ' + t('CFOP', d.cfop) + ' ' + t('mod', '57') + ' ' + t('serie', d.serie) + ' ' + t('nCT', d.numero));
    L.push('      ' + t('dhEmi', dhEmi) + ' ' + t('tpCTe', d.tpCTe || '0') + ' ' + t('modal', d.modal || '01') + ' ' + t('tpServ', d.tpServ || '0') + ' ' + t('tpAmb', tpAmb));
    L.push('      ' + t('cMunIni', ibgeOf(d.origem)) + ' ' + t('xMunIni', d.origem[0]) + ' ' + t('UFIni', d.origem[1]));
    L.push('      ' + t('cMunFim', ibgeOf(d.destino)) + ' ' + t('xMunFim', d.destino[0]) + ' ' + t('UFFim', d.destino[1]));
    L.push('      ' + o('toma3') + t('toma', d.toma || '0') + c('toma3'));
    L.push('    ' + c('ide'));
    L.push('    ' + o('emit') + t('CNPJ', EMPRESA.cnpjDigits) + ' ' + t('IE', EMPRESA.ie.replace(/\D/g, '')) + ' ' + t('xNome', EMPRESA.razao) + c('emit'));
    L.push('    ' + o('rem') + t('CNPJ', d.remetente.doc.replace(/\D/g, '')) + ' ' + t('xNome', d.remetente.nome) + c('rem'));
    L.push('    ' + o('dest') + t('CNPJ', d.destinatario.doc.replace(/\D/g, '')) + ' ' + t('xNome', d.destinatario.nome) + c('dest'));
    L.push('    ' + o('vPrest') + t('vTPrest', d.valor.toFixed(2)) + ' ' + t('vRec', (d.vRec || d.valor).toFixed(2)) + c('vPrest'));
    L.push('    ' + o('imp') + o('ICMS') + o('ICMS00') + t('CST', d.cst || '00') + ' ' + t('vBC', d.valor.toFixed(2)) + ' ' + t('pICMS', aliq.toFixed(2)) + ' ' + t('vICMS', vICMS.toFixed(2)) + c('ICMS00') + c('ICMS') + c('imp'));
    L.push('    ' + o('infCTeNorm') + o('infCarga') + t('vCarga', d.valorCarga.toFixed(2)) + ' ' + t('proPred', d.produto) + ' ' + o('infQ') + t('cUnid', d.cUnid || '01') + t('qCarga', d.peso.toFixed(4)) + c('infQ') + c('infCarga'));
    L.push('      ' + o('infModal', 'versaoModal="4.00"') + o('rodo') + t('RNTRC', EMPRESA.rntrc) + c('rodo') + c('infModal') + c('infCTeNorm'));
    L.push('  ' + c('infCte') + ' ' + c('CTe'));
    L.push('  ' + o('Signature', 'xmlns="http://www.w3.org/2000/09/xmldsig#"') + '<span class="x-c">…</span>' + c('Signature'));
    if (d.protocolo) L.push('  ' + o('protCTe', 'versao="4.00"') + o('infProt') + t('chCTe', d.chave) + ' ' + t('nProt', d.protocolo) + ' ' + t('cStat', '100') + ' ' + t('xMotivo', 'Autorizado o uso do CT-e') + c('infProt') + c('protCTe'));
    L.push(c('cteProc'));
  } else if (d.type === 'mdfe') {
    const ufPer = d.ufPer || ufPercursoOf(d.origem[1], d.destino[1]);
    const seg = d.seguradora || SEGURADORAS[0];
    L.push(o('mdfeProc', 'versao="3.00" xmlns="http://www.portalfiscal.inf.br/mdfe"'));
    L.push('  ' + o('MDFe') + ' ' + o('infMDFe', `versao="3.00" Id="MDFe${d.chave}"`));
    L.push('    ' + o('ide'));
    L.push('      ' + t('cUF', UF_CUF[EMPRESA.uf] || '35') + ' ' + t('tpEmit', d.tpEmit || '1') + ' ' + t('tpTransp', d.tpTransp || '1') + ' ' + t('mod', '58') + ' ' + t('serie', d.serie) + ' ' + t('nMDF', d.numero));
    L.push('      ' + t('modal', '1') + ' ' + t('dhEmi', dhEmi) + ' ' + t('UFIni', d.origem[1]) + ' ' + t('UFFim', d.destino[1]) + ' ' + t('tpAmb', tpAmb));
    L.push('      ' + o('infMunCarrega') + t('cMunCarrega', ibgeOf(d.origem)) + ' ' + t('xMunCarrega', d.origem[0]) + c('infMunCarrega'));
    if (ufPer.length) ufPer.forEach(u => L.push('      ' + o('infPercurso') + t('UFPer', u) + c('infPercurso')));
    else L.push('      <span class="x-c">&lt;!-- UFs limítrofes: sem tag infPercurso/UFPer (Rej. 663) --&gt;</span>');
    L.push('    ' + c('ide'));
    L.push('    ' + o('emit') + t('CNPJ', EMPRESA.cnpjDigits) + ' ' + t('IE', EMPRESA.ie.replace(/\D/g, '')) + ' ' + t('xNome', EMPRESA.razao) + c('emit'));
    L.push('    ' + o('infModal', 'versaoModal="3.00"') + o('rodo') + o('infANTT') + t('RNTRC', EMPRESA.rntrc) + c('infANTT'));
    L.push('      ' + o('veicTracao') + t('placa', d.veiculo.placa.replace('-', '')) + ' ' + t('tara', d.veiculo.tara || 18500) + ' ' + t('tpRod', d.veiculo.tpRod || '03') + ' ' + t('tpCar', d.veiculo.tpCar || '03') + ' ' + o('condutor') + t('xNome', d.motorista.nome) + ' ' + t('CPF', d.motorista.cpf.replace(/\D/g, '')) + c('condutor') + c('veicTracao'));
    L.push('    ' + c('rodo') + c('infModal'));
    L.push('    ' + o('seg') + o('infResp') + t('respSeg', d.respSeg || '1') + ' ' + t('CNPJ', EMPRESA.cnpjDigits) + c('infResp') + o('infSeg') + t('xSeg', seg.nome) + ' ' + t('CNPJ', seg.cnpj.replace(/\D/g, '')) + c('infSeg') + t('nApol', d.apolice || '1180045527') + ' ' + t('nAver', d.averbacao || '0001284466190') + c('seg'));
    L.push('    ' + o('prodPred') + t('tpCarga', d.tpCarga || '01') + ' ' + t('xProd', d.produto) + c('prodPred'));
    L.push('    ' + o('tot') + t('qCTe', d.qtdCte) + ' ' + t('qNFe', d.qtdNfe) + ' ' + t('vCarga', d.valor.toFixed(2)) + ' ' + t('cUnid', '01') + ' ' + t('qCarga', d.peso.toFixed(4)) + c('tot'));
    L.push('  ' + c('infMDFe') + ' ' + c('MDFe'));
    L.push('  ' + o('Signature', 'xmlns="http://www.w3.org/2000/09/xmldsig#"') + '<span class="x-c">…</span>' + c('Signature'));
    if (d.protocolo) L.push('  ' + o('protMDFe', 'versao="3.00"') + o('infProt') + t('chMDFe', d.chave) + ' ' + t('nProt', d.protocolo) + ' ' + t('cStat', '100') + ' ' + t('xMotivo', 'Autorizado o uso do MDF-e') + c('infProt') + c('protMDFe'));
    L.push(c('mdfeProc'));
  } else {
    L.push(o('operacaoTransporte', 'versao="2.0" xmlns="http://pef.antt.gov.br/ciot"'));
    L.push('  ' + t('codigoIdentificador', d.codigo) + ' ' + t('codigoVerificador', d.verif) + ' ' + t('tipoViagem', d.tipoTac));
    L.push('  ' + o('contratante') + t('CNPJ', EMPRESA.cnpjDigits) + ' ' + t('RNTRC', EMPRESA.rntrc) + c('contratante'));
    L.push('  ' + o('contratado') + t('CPF', d.motorista.cpf.replace(/\D/g, '')) + ' ' + t('xNome', d.motorista.nome) + ' ' + t('RNTRC', d.motorista.rntrc) + c('contratado'));
    L.push('  ' + o('veiculo') + t('placa', d.veiculo.placa.replace('-', '')) + ' ' + t('quantidadeEixos', d.eixos || d.veiculo.eixos || 5) + c('veiculo'));
    L.push('  ' + o('carga') + t('NCM4', d.ncmCarga || '1201') + ' ' + t('tipoCargaANTT', d.tipoCargaAntt || 'Granel sólido') + ' ' + t('pesoKg', d.peso || 32000) + c('carga'));
    L.push('  ' + t('origemIBGE', ibgeOf(d.origem)) + ' ' + t('destinoIBGE', ibgeOf(d.destino)) + ' ' + t('distanciaKm', d.distanciaKm || 860));
    L.push('  ' + o('valores') + t('valorFrete', d.valor.toFixed(2)) + ' ' + t('adiantamento', d.adiantamento.toFixed(2)) + ' ' + t('valePedagioObrigatorio', d.pedagio.toFixed(2)) + c('valores'));
    L.push('  ' + t('formaPagamento', d.pagamento) + ' ' + t('protocoloANTT', d.protocolo || '—'));
    L.push(c('operacaoTransporte'));
  }
  return L.map((l, i) => `<span class="ln">${i + 1}</span>${l}`).join('\n');
}

function openDoc(d) {
  if (!d) return;
  const D = DOCS[d.type];
  let tab = 'resumo';
  const el = Drawer.open();
  el.style.setProperty('--accent', D.color);
  const tabContent = () => {
    if (tab === 'resumo') {
      const parties = docParties(d);
      return `<div class="parties">${parties.map(p => `<div class="party"><small>${p.label}</small><div class="party-row">${avatar(p.nome)}<div><strong>${esc(p.nome)}</strong><span>${esc(p.sub)}</span></div></div></div>`).join('')}</div>
        <div class="info-grid">${docInfo(d).map(([l, v, s]) => `<div class="info ${s === 2 ? 'span2' : ''}"><small>${l}</small><strong>${esc(v)}</strong></div>`).join('')}</div>
        ${d.type === 'nfe' ? `<div class="sec-title">Produtos</div><div class="items-mini">${d.itens.map(it => `<div class="im-row"><span class="im-ic">${icon('package', 15)}</span><div><strong>${esc(it.desc)}</strong><small>NCM ${it.ncm} · ${fmtNum(it.qtd)} ${it.un} × ${fmtBRL(it.preco)}</small></div><b>${fmtBRL(it.total)}</b></div>`).join('')}<div class="im-total"><span>Valor total da nota</span><strong>${fmtBRL(d.valor)}</strong></div></div>` : ''}`;
    }
    if (tab === 'timeline') return `<div class="timeline">${d.timeline.map(ev => `<div class="tl tone-${ev.tone} ${ev.pending ? 'pending' : ''}"><span class="tl-dot">${icon(ev.icon, 14)}</span><div class="tl-body"><div class="tl-top"><strong>${esc(ev.title)}</strong><time>${fmtDT(ev.t)}</time></div><span>${esc(ev.desc)}</span></div></div>`).join('')}</div>`;
    if (tab === 'eventos') return d.events.length ? `<div class="events">${d.events.map((ev, i) => `<div class="event"><span class="ev-ic tone-${ev.tone}">${icon(ev.icon, 16)}</span><div><strong>${esc(ev.tipo)}</strong><span>${esc(ev.desc)}</span><small>Seq. ${i + 1} · ${fmtDT(ev.t)}${ev.protocolo ? ' · Prot. ' + ev.protocolo : ''}</small></div></div>`).join('')}</div>`
      : `<div class="empty sm"><div class="empty-art">${icon('history', 24)}</div><strong>Nenhum evento registrado</strong><span>Cancelamentos, cartas de correção e encerramentos aparecerão aqui.</span></div>`;
    if (tab === 'xml') return `<div class="xml-box"><div class="xml-head"><span>${icon('code', 15)} ${d.type === 'ciot' ? 'comprovante' : d.chave.slice(0, 12) + '…'}-proc.xml</span><button class="btn ghost sm" data-act="copyxml">${icon('copy', 14)}Copiar</button></div><pre>${xmlOf(d)}</pre></div>`;
  };
  const draw = () => {
    el.innerHTML = `
    <div class="dr-head">
      <div class="dr-title"><div class="doc-badge sm">${icon(D.icon, 20)}</div><div><div class="eyebrow">${D.nome}</div><h3>${docTitle(d)}</h3></div></div>
      <button class="icon-btn" data-drawer-close>${icon('x', 18)}</button>
    </div>
    <div class="dr-scroll">
      <div class="dr-status">${chip(d.type, d.status)}<span class="muted">${icon('clock', 14)}Emitido em ${fmtDT(d.emissao)}</span></div>
      ${d.status === 'rejeitada' ? `<div class="callout danger">${icon('alert', 18)}<div><strong>Documento rejeitado</strong><span>${esc(d.motivo)}</span></div><button class="btn sm danger-soft" data-act="retransmit">Corrigir</button></div>` : ''}
      ${d.status === 'processando' ? `<div class="callout info">${icon('clock', 18)}<div><strong>Aguardando retorno do órgão</strong><span>O lote foi recebido por ${D.orgao} e está em processamento.</span></div><button class="btn sm soft" data-act="consult">Consultar</button></div>` : ''}
      ${(d.type === 'mdfe' || d.type === 'ciot') && d.status === 'autorizada' ? `<div class="callout warning">${icon('flag', 18)}<div><strong>${d.type === 'mdfe' ? 'Manifesto em trânsito' : 'Operação em andamento'}</strong><span>Encerre ${d.type === 'mdfe' ? 'o MDF-e' : 'o CIOT'} após a conclusão da entrega.</span></div><button class="btn sm soft" data-act="encerrar">Encerrar</button></div>` : ''}
      <div class="key-card"><div><small>${d.type === 'ciot' ? 'Código CIOT' : 'Chave de acesso'}</small><code>${fmtChave(d)}</code>${d.protocolo ? `<span class="muted">Protocolo ${d.protocolo}</span>` : ''}</div><button class="icon-btn bordered" data-act="copy" data-tip="Copiar">${icon('copy', 16)}</button></div>
      <div class="tabs line" data-dtabs>${[['resumo', 'Resumo'], ['timeline', 'Linha do tempo'], ['eventos', `Eventos${d.events.length ? ` <span class="count">${d.events.length}</span>` : ''}`], ['xml', 'XML']].map(([k, l]) => `<button class="${tab === k ? 'active' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
      <div class="dr-body">${tabContent()}</div>
    </div>
    <div class="dr-foot">
      <button class="btn ghost" data-act="xml">${icon('download', 16)}XML</button>
      <button class="btn ghost" data-act="print">${icon('printer', 16)}${D.aux}</button>
      <button class="btn primary accent" data-act="more">Mais ações${icon('chevUp', 15)}</button>
    </div>`;
  };
  el.addEventListener('click', e => {
    const t = e.target.closest('[data-t]');
    if (t) { tab = t.dataset.t; draw(); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const k = a.dataset.act;
    if (k === 'copy') copyText(d.type === 'ciot' ? docNumber(d) : d.chave, d.type === 'ciot' ? 'Código CIOT copiado' : 'Chave de acesso copiada');
    if (k === 'copyxml') toast({ title: 'XML copiado', tone: 'info', duration: 2200 });
    if (k === 'xml') Actions.xml(d);
    if (k === 'print') Actions.print(d);
    if (k === 'retransmit') Actions.retransmit(d);
    if (k === 'consult') Actions.consult(d);
    if (k === 'encerrar') Actions.encerrar(d);
    if (k === 'more') UI.menu(a, docActions(d).filter(x => x.label !== 'Visualizar detalhes'), { up: true, width: 240 });
  });
  Drawer.doc = d; Drawer.redraw = draw;
  draw();
}

/* ================= Ações ================= */
function docActions(d) {
  const D = DOCS[d.type], s = d.status;
  const base = [
    { label: 'Visualizar detalhes', icon: 'eye', onClick: () => openDoc(d) },
    { label: 'Baixar XML', icon: 'code', onClick: () => Actions.xml(d) },
    { label: `Imprimir ${D.aux}`, icon: 'printer', onClick: () => Actions.print(d) },
    { label: 'Enviar por e-mail', icon: 'mail', onClick: () => Actions.email(d) }
  ];
  const ex = [];
  if (s === 'autorizada' || s === 'contingencia') {
    if (d.type === 'nfe' || d.type === 'cte') ex.push({ label: 'Carta de correção (CC-e)', icon: 'edit', onClick: () => Actions.cce(d) });
    if (d.type === 'mdfe') { ex.push({ label: 'Incluir condutor', icon: 'user', onClick: () => Actions.condutor(d) }); ex.push({ label: 'Encerrar manifesto', icon: 'flag', onClick: () => Actions.encerrar(d) }); }
    if (d.type === 'ciot') ex.push({ label: 'Encerrar operação', icon: 'flag', onClick: () => Actions.encerrar(d) });
    ex.push({ label: `Cancelar ${D.sigla}`, icon: 'ban', danger: true, onClick: () => Actions.cancel(d) });
  }
  if (s === 'rejeitada') ex.push({ label: 'Corrigir e retransmitir', icon: 'refresh', onClick: () => Actions.retransmit(d) });
  if (s === 'processando') ex.push({ label: 'Consultar recibo', icon: 'refresh', onClick: () => Actions.consult(d) });
  ex.push({ label: 'Duplicar documento', icon: 'copy', onClick: () => Actions.duplicate(d) });
  return [...base, { divider: true }, ...ex];
}
const fileBase = d => d.type === 'ciot' ? 'CIOT-' + d.codigo : d.chave;

function addEvent(d, ev) {
  d.events.push({ ...ev, t: new Date(), protocolo: '1352' + digits(11) });
  buildTimeline(d);
}
function afterChange(d) {
  App.onDataChange && App.onDataChange();
  renderSidebar();
  if (Drawer.doc === d && Drawer.redraw) Drawer.redraw();
}
function textareaField(id, label, ph, max = 255) {
  return `<div class="field"><label>${label} <em>*</em></label><div class="textarea"><textarea id="${id}" rows="4" maxlength="${max}" placeholder="${ph}" spellcheck="false"></textarea></div><div class="field-foot"><span class="err-msg" id="${id}Err"></span><span class="counter" id="${id}Cnt">0/${max}</span></div></div>`;
}
function bindCounter(m, id, max = 255) {
  const ta = $('#' + id, m);
  ta.addEventListener('input', () => { $('#' + id + 'Cnt', m).textContent = `${ta.value.length}/${max}`; $('#' + id + 'Err', m).textContent = ''; ta.parentElement.classList.remove('invalid'); });
  setTimeout(() => ta.focus(), 250);
}
function processAction(ref, btn, ms, fn) {
  btnLoading(btn, true, 'Transmitindo evento…');
  $$('.modal-foot .btn', ref.el).forEach(b => b.disabled = true);
  setTimeout(() => { fn(); ref.close(); }, ms);
  return false;
}

const Actions = {
  xml(d) { toast({ title: 'XML baixado', msg: `${fileBase(d).slice(0, 30)}…-proc.xml` }); },
  email(d) {
    const to = d.parte?.email || 'financeiro@cliente.com.br';
    let emails = [to];
    const chips = () => emails.map((m, i) => `<span class="mchip">${esc(m)}<button type="button" data-rm="${i}">${icon('x', 12)}</button></span>`).join('');
    Modal.open({
      title: 'Enviar documento por e-mail', subtitle: `${docTitle(d)} · XML + ${DOCS[d.type].aux} em PDF`, icon: 'mail', size: 'md',
      body: `<div class="field"><label>Destinatários</label><div class="mail-input" id="mi">${chips()}<input id="mIn" placeholder="Digite um e-mail e pressione Enter" autocomplete="off" spellcheck="false"></div><div class="field-foot"><span class="err-msg" id="mErr"></span></div></div>
        <div class="field"><label>Mensagem</label><div class="textarea"><textarea rows="3" spellcheck="false">Prezado cliente, segue em anexo o documento fiscal referente à operação realizada. Atenciosamente, ${EMPRESA.fantasia}.</textarea></div></div>
        <div class="attach">${icon('code', 16)}<span>${fileBase(d).slice(0, 18)}…-proc.xml</span><em>12 KB</em></div><div class="attach">${icon('fileText', 16)}<span>${DOCS[d.type].aux}_${docNumber(d)}.pdf</span><em>86 KB</em></div>`,
      onMount(m) {
        const inp = $('#mIn', m), box = $('#mi', m);
        const redraw = () => { $$('.mchip', box).forEach(x => x.remove()); inp.insertAdjacentHTML('beforebegin', chips()); };
        inp.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault(); const v = inp.value.trim();
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('#mErr', m).innerHTML = `${icon('alert', 13)}Informe um e-mail válido`; return; }
            emails.push(v); inp.value = ''; $('#mErr', m).textContent = ''; redraw();
          }
        });
        box.addEventListener('click', e => { const r = e.target.closest('[data-rm]'); if (r) { emails.splice(+r.dataset.rm, 1); redraw(); } else inp.focus(); });
      },
      actions: [{ label: 'Cancelar' }, { label: 'Enviar', kind: 'primary', icon: 'send', onClick: (ref, btn) => {
        if (!emails.length) { $('#mErr', ref.el).innerHTML = `${icon('alert', 13)}Adicione ao menos um destinatário`; return false; }
        btnLoading(btn, true, 'Enviando…');
        setTimeout(() => { ref.close(); toast({ title: 'E-mail enviado', msg: `Para ${emails.join(', ')}` }); }, 900);
        return false;
      } }]
    });
  },
  cancel(d) {
    const D = DOCS[d.type];
    const prazo = { nfe: 'em até 24 horas após a autorização', cte: 'em até 168 horas (7 dias), desde que não iniciado o transporte', mdfe: 'em até 24 horas, desde que não haja trânsito iniciado', nfse: 'conforme o prazo definido pelo município', ciot: 'antes do início da viagem' }[d.type];
    Modal.open({
      title: `Cancelar ${docTitle(d)}`, subtitle: 'O evento será transmitido e não poderá ser desfeito.', icon: 'ban', tone: 'danger', size: 'md',
      body: `<div class="callout warning">${icon('clock', 18)}<div><strong>Prazo legal</strong><span>O cancelamento de ${D.sigla} é permitido ${prazo}.</span></div></div>
        <div class="summary-line">${typeChip(d.type)}<span>${esc(partyName(d))}</span><strong>${fmtBRL(d.valor)}</strong></div>
        ${textareaField('just', 'Justificativa do cancelamento', 'Descreva o motivo do cancelamento (mínimo de 15 caracteres)')}`,
      onMount: m => bindCounter(m, 'just'),
      actions: [{ label: 'Voltar' }, { label: 'Confirmar cancelamento', kind: 'danger', icon: 'ban', onClick: (ref, btn) => {
        const ta = $('#just', ref.el), v = ta.value.trim();
        if (v.length < 15) { $('#justErr', ref.el).innerHTML = `${icon('alert', 13)}A justificativa precisa ter no mínimo 15 caracteres (${v.length}/15)`; ta.parentElement.classList.add('invalid'); return false; }
        return processAction(ref, btn, 1400, () => {
          d.status = 'cancelada';
          addEvent(d, { tipo: 'Cancelamento homologado', desc: 'Justificativa: ' + v, icon: 'ban', tone: 'muted' });
          afterChange(d);
          toast({ title: `${D.sigla} cancelado com sucesso`, msg: `${docTitle(d)} · evento homologado por ${D.orgao}` });
        });
      } }]
    });
  },
  cce(d) {
    const seq = d.events.filter(e => e.tipo.startsWith('Carta')).length + 1;
    Modal.open({
      title: 'Carta de correção eletrônica', subtitle: `${docTitle(d)} · sequência nº ${seq}`, icon: 'edit', tone: 'info', size: 'md',
      body: `<div class="callout info">${icon('info', 18)}<div><strong>O que pode ser corrigido</strong><span>Não é permitido alterar valores, impostos, dados cadastrais que mudem o remetente/destinatário ou a data de emissão.</span></div></div>
        ${textareaField('cce', 'Texto da correção', 'Ex.: Onde se lê “Rua Comendador 120”, leia-se “Rua Comendador 1200”.', 1000)}`,
      onMount: m => bindCounter(m, 'cce', 1000),
      actions: [{ label: 'Cancelar' }, { label: 'Transmitir CC-e', kind: 'primary', icon: 'send', onClick: (ref, btn) => {
        const ta = $('#cce', ref.el), v = ta.value.trim();
        if (v.length < 15) { $('#cceErr', ref.el).innerHTML = `${icon('alert', 13)}Descreva a correção com no mínimo 15 caracteres`; ta.parentElement.classList.add('invalid'); return false; }
        return processAction(ref, btn, 1200, () => {
          addEvent(d, { tipo: `Carta de correção (CC-e) nº ${seq}`, desc: v, icon: 'edit', tone: 'info' });
          afterChange(d);
          toast({ title: 'Carta de correção registrada', msg: `${docTitle(d)} · sequência ${seq}` });
        });
      } }]
    });
  },
  encerrar(d) {
    const D = DOCS[d.type];
    let uf = d.destino[1], cid = d.destino.join('/'), dt = toISO(TODAY);
    Modal.open({
      title: d.type === 'mdfe' ? 'Encerrar manifesto' : 'Encerrar operação de transporte', subtitle: docTitle(d), icon: 'flag', tone: 'success', size: 'md',
      body: `<div class="route-mini">${icon('mapPin', 16)}<span>${d.origem.join('/')}</span><i></i>${icon('flag', 16)}<span>${d.destino.join('/')}</span></div>
        <div class="fgrid"><div class="field span-6"><label>Município de encerramento</label><div id="encCid"></div></div><div class="field span-6"><label>Data do encerramento</label><div id="encDt"></div></div></div>
        ${d.type === 'ciot' ? `<div class="callout success">${icon('wallet', 18)}<div><strong>Saldo do frete</strong><span>Ao encerrar, o saldo de ${fmtBRL(d.valor - d.adiantamento)} será liberado via ${d.pagamento}.</span></div></div>` : ''}`,
      onMount(m) {
        $('#encCid', m).innerHTML = UI.select({ value: cid, searchable: true, icon: 'mapPin', options: CIDADES.map(c => ({ value: c.join('/'), label: c[0], hint: UF_NOMES[c[1]] })), onChange: v => { cid = v; uf = v.split('/')[1]; } });
        $('#encDt', m).innerHTML = UI.date({ value: dt, onChange: v => dt = v });
      },
      actions: [{ label: 'Cancelar' }, { label: 'Encerrar', kind: 'primary', icon: 'flag', onClick: (ref, btn) => processAction(ref, btn, 1300, () => {
        d.status = 'encerrado';
        addEvent(d, { tipo: 'Encerramento registrado', desc: `Encerrado em ${cid} em ${fmtShort(dt)}`, icon: 'flag', tone: 'neutral' });
        afterChange(d);
        toast({ title: `${D.sigla} encerrado`, msg: `${docTitle(d)} · ${cid}` });
      }) }]
    });
  },
  condutor(d) {
    let mot = '';
    Modal.open({
      title: 'Incluir condutor', subtitle: `${docTitle(d)} · veículo ${d.veiculo.placa}`, icon: 'user', size: 'md',
      body: `<div class="field"><label>Condutor adicional <em>*</em></label><div id="condSel"></div><div class="field-foot"><span class="err-msg" id="condErr"></span></div></div>`,
      onMount(m) { $('#condSel', m).innerHTML = UI.select({ value: '', placeholder: 'Selecione o motorista', searchable: true, icon: 'user', options: MOTORISTAS.filter(x => x !== d.motorista).map((x, i) => ({ value: x.nome, label: x.nome, hint: 'CPF ' + x.cpf })), onChange: v => { mot = v; $('#condErr', m).textContent = ''; } }); },
      actions: [{ label: 'Cancelar' }, { label: 'Incluir condutor', kind: 'primary', icon: 'send', onClick: (ref, btn) => {
        if (!mot) { $('#condErr', ref.el).innerHTML = `${icon('alert', 13)}Selecione o condutor`; $('#condSel .select', ref.el).classList.add('invalid'); return false; }
        return processAction(ref, btn, 1100, () => { addEvent(d, { tipo: 'Inclusão de condutor', desc: mot, icon: 'user', tone: 'info' }); afterChange(d); toast({ title: 'Condutor incluído', msg: `${mot} · ${docTitle(d)}` }); });
      } }]
    });
  },
  retransmit(d) {
    runTransmission(d.type, {
      title: `Retransmitindo ${docTitle(d)}`,
      onSuccess(ref) {
        d.status = 'autorizada'; d.protocolo = '1352' + digits(11); d.motivo = null;
        finalizeDoc(d); afterChange(d);
        txSuccess(ref, d, `Dados corrigidos e ${DOCS[d.type].sigla} autorizado`);
      }
    });
  },
  consult(d) {
    toast({ title: 'Consultando recibo…', tone: 'info', duration: 1400 });
    setTimeout(() => { d.status = 'autorizada'; d.protocolo = '1352' + digits(11); finalizeDoc(d); afterChange(d); toast({ title: 'Lote processado', msg: `${docTitle(d)} autorizado · Prot. ${d.protocolo}` }); }, 1300);
  },
  duplicate(d) {
    W.prefillFrom = d;
    location.hash = '#/emitir/' + d.type;
    toast({ title: 'Documento duplicado', msg: 'Revise os dados antes de transmitir', tone: 'info' });
  },
  print(d) { openPreview(d); }
};

/* ================= Transmissão animada ================= */
function runTransmission(type, { title, onSuccess }) {
  const D = DOCS[type];
  const ver = { nfe: '4.00', cte: '4.00', mdfe: '3.00', nfse: '1.00', ciot: 'ANTT 2.0' }[type];
  const steps = type === 'cte' ? [
    ['Validando XML no schema oficial', 'code', `Leiaute ${ver} · regras CT-e`],
    ['Assinando digitalmente', 'key', `Certificado ${CERT.tipo} · válido até ${fmtDate(CERT.validade)}`],
    [`Transmissão síncrona para ${D.orgao}`, 'send', 'Conexão segura TLS 1.2 estabelecida'],
    ['Autorização de uso recebida', 'shield', 'Protocolo retornado de forma síncrona']
  ] : [
    ['Validando XML no schema oficial', 'code', `Leiaute ${ver} · regras de validação`],
    ['Assinando digitalmente', 'key', `Certificado ${CERT.tipo} · válido até ${fmtDate(CERT.validade)}`],
    [`Transmitindo para ${D.orgao}`, 'send', 'Conexão segura TLS 1.2 estabelecida'],
    ['Processando lote', 'server', 'Aguardando retorno do órgão autorizador'],
    [type === 'ciot' ? 'CIOT gerado' : 'Autorização de uso', 'shield', 'Protocolo recebido']
  ];
  const body = `<div class="tx">
    <div class="tx-visual"><div class="tx-node">${icon('building', 22)}<span>${EMPRESA.fantasia}</span></div><div class="tx-wire"><i></i><i></i><i></i></div><div class="tx-node org">${icon('server', 22)}<span>${D.orgao}</span></div></div>
    <h3 class="tx-title">${esc(title || 'Transmitindo ' + D.sigla)}</h3><p class="tx-sub">Não feche esta janela durante a comunicação com o órgão autorizador.</p>
    <div class="tx-steps">${steps.map((s, i) => `<div class="tx-step" data-s="${i}"><span class="tx-dot">${icon(s[1], 15)}</span><div><strong>${s[0]}</strong><small>${s[2]}</small></div><span class="tx-state"><span class="spin"></span>${icon('check', 15)}</span></div>`).join('')}</div>
    <div class="tx-bar"><i></i></div></div>`;
  const ref = Modal.open({ hideHeader: true, dismissible: false, size: 'md', body, accent: D.color });
  const m = ref.el; let i = 0;
  const tick = () => {
    $$('.tx-step', m).forEach((e, j) => { e.classList.toggle('done', j < i); e.classList.toggle('run', j === i); });
    $('.tx-bar i', m).style.width = (i / steps.length * 100) + '%';
    if (i < steps.length) { i++; setTimeout(tick, 620 + Math.random() * 420); }
    else setTimeout(() => onSuccess(ref), 380);
  };
  tick();
  return ref;
}
function txSuccess(ref, d, headline, extra = []) {
  const D = DOCS[d.type];
  ref.dismissible = true;
  $('.modal-body', ref.el).innerHTML = `<div class="tx-success">
    <div class="success-badge"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" fill="none"/><path fill="none" d="M15 27l7 7 15-15"/></svg></div>
    <h3>${esc(headline)}</h3><p>${docTitle(d)}${d.type !== 'ciot' ? ` · Série ${d.serie}` : ''} · Protocolo ${d.protocolo}</p>
    <div class="key-card"><div><small>${d.type === 'ciot' ? 'Código CIOT' : 'Chave de acesso'}</small><code>${fmtChave(d)}</code></div><button class="icon-btn bordered" data-s="copy">${icon('copy', 16)}</button></div>
    <div class="success-actions">${extra.map((x, i) => `<button class="btn ${x.kind || 'ghost'}" data-x="${i}">${icon(x.icon, 16)}${x.label}</button>`).join('')}
      <button class="btn ghost" data-s="print">${icon('printer', 16)}${D.aux}</button>
      <button class="btn primary accent" data-s="view">${icon('eye', 16)}Ver documento</button></div>
    <button class="link-btn" data-s="close">Fechar</button></div>`;
  $('.modal-body', ref.el).onclick = e => {
    const s = e.target.closest('[data-s]'), x = e.target.closest('[data-x]');
    if (x) { ref.close(); extra[+x.dataset.x].onClick(); return; }
    if (!s) return;
    const k = s.dataset.s;
    if (k === 'copy') copyText(d.type === 'ciot' ? docNumber(d) : d.chave, 'Chave copiada');
    if (k === 'print') openPreview(d);
    if (k === 'close') ref.close();
    if (k === 'view') { ref.close(); if (location.hash !== '#/docs/' + d.type) location.hash = '#/docs/' + d.type; setTimeout(() => openDoc(d), 120); }
  };
}

/* ================= Pré-visualização do documento auxiliar ================= */
const AUX_DESC = { nfe: 'Documento Auxiliar da Nota Fiscal Eletrônica', nfse: 'Documento Auxiliar da NFS-e', cte: 'Documento Auxiliar do Conhecimento de Transporte Eletrônico', mdfe: 'Documento Auxiliar do Manifesto Eletrônico de Documentos Fiscais', ciot: 'Comprovante de Operação de Transporte' };
function barcode(str) {
  let h = '';
  for (const ch of String(str).slice(0, 44)) { const n = +ch || 0; h += `<i style="width:${1 + n % 3}px"></i><b style="width:${1 + (n >> 1) % 2}px"></b>`; }
  return h;
}
function openPreview(d) {
  const D = DOCS[d.type], hom = App.ambiente === 'homologacao';
  const box = (l, v, s = 3) => `<div class="pp-f" style="grid-column:span ${s}"><small>${l}</small><span>${esc(v)}</span></div>`;
  const sec = (t, fields) => `<div class="pp-sec"><div class="pp-st">${t}</div><div class="pp-grid">${fields}</div></div>`;
  let content = '';
  if (d.type === 'nfe') {
    const aliq = d.aliqIcms || icmsAliqFromSP(d.parte.uf, d.itens?.[0]?.orig || '0', false);
    const vICMS = d.vICMS || (d.valor * aliq / 100);
    content = sec('Destinatário / Remetente', box('Nome / Razão social', d.parte.nome, 6) + box('CNPJ', d.parte.doc, 3) + box('Data de emissão', fmtDate(d.emissao), 3) + box('Endereço', d.parte.end, 6) + box('Município / IBGE', `${d.parte.cidade} (${ibgeOf(d.parte.cidade + '/' + d.parte.uf)})`, 3) + box('UF', d.parte.uf, 1) + box('IE', d.parte.ie, 2))
      + sec('Cálculo do imposto', box('Base ICMS', fmtBRL(d.valor), 3) + box(`Valor ICMS (${aliq}%)`, fmtBRL(vICMS), 3) + box('Valor dos produtos', fmtBRL(d.valor), 3) + box('Valor total da nota', fmtBRL(d.valor), 3))
      + `<div class="pp-sec"><div class="pp-st">Dados dos produtos / serviços</div><table class="pp-tbl"><thead><tr><th>Código</th><th>Descrição</th><th>NCM</th><th>CST</th><th>CFOP</th><th>Un</th><th class="r">Qtd</th><th class="r">V. unit.</th><th class="r">V. total</th></tr></thead><tbody>${d.itens.map(it => `<tr><td>${it.cod}</td><td>${esc(it.desc)}</td><td>${it.ncm}</td><td>${it.orig || '0'}${it.cstIcms || '00'}</td><td>${it.cfop || d.cfop}</td><td>${it.un}</td><td class="r">${fmtNum(it.qtd)}</td><td class="r">${moneyStr(it.preco)}</td><td class="r">${moneyStr(it.total)}</td></tr>`).join('')}</tbody></table></div>`;
  } else if (d.type === 'nfse') {
    content = sec('Tomador do serviço', box('Nome / Razão social', d.parte.nome, 6) + box('CNPJ', d.parte.doc, 3) + box('Município', `${d.parte.cidade}/${d.parte.uf}`, 3))
      + sec('Discriminação do serviço (Padrão Nacional)', box('Código cTribNac', `${d.servico.cod} · ${d.servico.desc}`, 8) + box('Código NBS', d.servico.nbs || '106012000', 4) + box('Local prestação (IBGE)', `${d.municipio} (${d.cLocPrestacao || EMPRESA.ibge})`, 4) + box('Alíquota ISS', d.aliq + '%', 2) + box('Valor do serviço', fmtBRL(d.valor), 3) + box('ISS', fmtBRL(d.valor * d.aliq / 100), 3));
  } else if (d.type === 'cte') {
    const aliq = d.aliqIcms || icmsAliqFromSP(d.destino[1], '0', true);
    content = sec('Prestação (CT-e 4.00)', box('Início (IBGE)', `${d.origem[0]}/${d.origem[1]} (${ibgeOf(d.origem)})`, 4) + box('Término (IBGE)', `${d.destino[0]}/${d.destino[1]} (${ibgeOf(d.destino)})`, 4) + box('CFOP / RNTRC', `${d.cfop} · RNTRC ${EMPRESA.rntrc}`, 4))
      + sec('Partes', box('Remetente', d.remetente.nome, 6) + box('Destinatário', d.destinatario.nome, 6) + box('Tomador', d.parte.nome, 6) + box('CNPJ tomador', d.parte.doc, 6))
      + sec('Carga e valores', box('Produto predominante', d.produto, 3) + box('Peso bruto', fmtNum(d.peso) + ' kg', 2) + box('Valor da carga', fmtBRL(d.valorCarga), 2) + box(`ICMS (${aliq}%)`, fmtBRL(d.valor * aliq / 100), 2) + box('vTPrest / vRec', fmtBRL(d.valor), 3));
  } else if (d.type === 'mdfe') {
    const ufPer = d.ufPer || ufPercursoOf(d.origem[1], d.destino[1]);
    content = sec('Modal rodoviário', box('Placa / Tara', `${d.veiculo.placa} · ${fmtNum(d.veiculo.tara || 18500)} kg`, 3) + box('tpRod / tpCar', `${TIPOS_ROD[d.veiculo.tpRod] || 'Cavalo'} · ${TIPOS_CAR[d.veiculo.tpCar] || 'Granel'}`, 3) + box('Condutor', d.motorista.nome, 4) + box('CPF', d.motorista.cpf, 2))
      + sec('Percurso e carga', box('UF carregamento', `${d.origem[1]} (${ibgeOf(d.origem)})`, 3) + box('UF descarregamento', `${d.destino[1]} (${ibgeOf(d.destino)})`, 3) + box('UFPer (intermediárias)', ufPer.length ? ufPer.join(' › ') : 'Direto (vizinhas)', 6) + box('Qtd. CT-e', d.qtdCte, 2) + box('Qtd. NF-e', d.qtdNfe, 2) + box('Peso total (qCarga)', fmtNum(d.peso) + ' kg', 3) + box('Valor total da carga', fmtBRL(d.valor), 3) + box('tpCarga', d.tpCarga || '01', 2));
  } else {
    content = sec('Contratado (ANTT)', box('Transportador autônomo', d.parte.nome, 5) + box('CPF', d.parte.doc, 3) + box('RNTRC (8 díg.)', d.motorista.rntrc, 2) + box('Eixos', d.eixos || d.veiculo.eixos || 5, 2) + box('Veículo', `${d.veiculo.placa} · ${d.veiculo.tipo}`, 6) + box('NCM 4 díg. / Distância', `${d.ncmCarga || '1201'} · ${fmtNum(d.distanciaKm || 860)} km`, 6))
      + sec('Operação e pagamento (IPEF)', box('Origem (IBGE)', `${d.origem[0]}/${d.origem[1]} (${ibgeOf(d.origem)})`, 3) + box('Destino (IBGE)', `${d.destino[0]}/${d.destino[1]} (${ibgeOf(d.destino)})`, 3) + box('Pagamento', d.pagamento, 3) + box('Tipo viagem', d.tipoTac, 3) + box('Frete contratado', fmtBRL(d.valor), 3) + box('Adiantamento', fmtBRL(d.adiantamento), 3) + box('Saldo', fmtBRL(d.valor - d.adiantamento), 3) + box('Vale-Pedágio Obrig.', fmtBRL(d.pedagio), 3));
  }
  const body = `<div class="paper-wrap"><div class="paper">
    ${hom ? '<div class="wm">SEM VALOR FISCAL</div>' : ''}${d.status === 'cancelada' ? '<div class="wm red">CANCELADO</div>' : ''}
    <div class="pp-head">
      <div class="pp-box pp-emit"><div class="pp-logo">${icon('layers', 22)}</div><div><strong>${EMPRESA.razao}</strong><span>${EMPRESA.end}</span><span>${EMPRESA.cidade}/${EMPRESA.uf} · CNPJ ${EMPRESA.cnpj}</span><span>IE ${EMPRESA.ie}</span></div></div>
      <div class="pp-box pp-title"><strong>${D.aux}</strong><span>${AUX_DESC[d.type]}</span><b>Nº ${docNumber(d)}</b><span>${d.type === 'ciot' ? D.modelo : `Série ${d.serie} · Folha 1/1`}</span></div>
      <div class="pp-box pp-key"><div class="barcode">${barcode(d.chave)}</div><small>${d.type === 'ciot' ? 'CÓDIGO CIOT' : 'CHAVE DE ACESSO'}</small><code>${fmtChave(d)}</code><small>PROTOCOLO</small><span>${d.protocolo || '—'} · ${fmtDT(d.emissao)}</span></div>
    </div>${content}
    <div class="pp-foot">Consulte a autenticidade em ${d.type === 'nfse' ? 'www.nfse.gov.br' : d.type === 'ciot' ? 'www.antt.gov.br' : 'www.' + d.type + '.fazenda.gov.br/portal'} · Emitido por Nexo Fiscal</div>
  </div></div>`;
  Modal.open({
    title: `${D.aux} · ${docTitle(d)}`, subtitle: 'Pré-visualização do documento auxiliar', icon: 'printer', size: 'xl', body, accent: D.color,
    actions: [{ label: 'Fechar' }, { label: 'Baixar PDF', icon: 'download', onClick: () => { toast({ title: 'PDF gerado', msg: `${D.aux}_${docNumber(d)}.pdf` }); return false; } }, { label: 'Enviar para impressora', kind: 'primary', icon: 'printer', onClick: () => toast({ title: 'Enviado para impressão', msg: 'Impressora padrão · Expedição 01' }) }]
  });
}
