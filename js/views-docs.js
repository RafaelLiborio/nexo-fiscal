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

/* ================= Detalhes (modal centralizado) ================= */
const ActiveDocModal = { doc: null, redraw: null, ref: null };

function openDoc(d) {
  if (!d) return;
  if (ActiveDocModal.ref && !ActiveDocModal.ref.closed) ActiveDocModal.ref.close();
  const D = DOCS[d.type];
  let tab = 'resumo';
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
  let modalEl = null;
  const draw = () => {
    if (!modalEl) return;
    modalEl.innerHTML = `
    <div class="dr-head">
      <div class="dr-title"><div class="doc-badge sm">${icon(D.icon, 20)}</div><div><div class="eyebrow">${D.nome}</div><h3>${docTitle(d)}</h3></div></div>
      <button type="button" class="icon-btn" data-close aria-label="Fechar">${icon('x', 18)}</button>
    </div>
    <div class="dr-scroll">
      <div class="dr-status">${chip(d.type, d.status)}<span class="muted">${icon('clock', 14)}Emitido em ${fmtDT(d.emissao)}</span></div>
      ${d.status === 'rejeitada' ? `<div class="callout danger">${icon('alert', 18)}<div><strong>Documento rejeitado</strong><span>${esc(d.motivo)}</span></div><button type="button" class="btn sm danger-soft" data-act="retransmit">Corrigir</button></div>` : ''}
      ${d.status === 'processando' ? `<div class="callout info">${icon('clock', 18)}<div><strong>Aguardando retorno do órgão</strong><span>O lote foi recebido por ${D.orgao} e está em processamento.</span></div><button type="button" class="btn sm soft" data-act="consult">Consultar</button></div>` : ''}
      ${(d.type === 'mdfe' || d.type === 'ciot') && d.status === 'autorizada' ? `<div class="callout warning">${icon('flag', 18)}<div><strong>${d.type === 'mdfe' ? 'Manifesto em trânsito' : 'Operação em andamento'}</strong><span>Encerre ${d.type === 'mdfe' ? 'o MDF-e' : 'o CIOT'} após a conclusão da entrega.</span></div><button type="button" class="btn sm soft" data-act="encerrar">Encerrar</button></div>` : ''}
      <div class="key-card"><div><small>${d.type === 'ciot' ? 'Código CIOT' : 'Chave de acesso'}</small><code>${fmtChave(d)}</code>${d.protocolo ? `<span class="muted">Protocolo ${d.protocolo}</span>` : ''}</div><button type="button" class="icon-btn bordered" data-act="copy" data-tip="Copiar">${icon('copy', 16)}</button></div>
      <div class="tabs line" data-dtabs>${[['resumo', 'Resumo'], ['timeline', 'Linha do tempo'], ['eventos', `Eventos${d.events.length ? ` <span class="count">${d.events.length}</span>` : ''}`], ['xml', 'XML']].map(([k, l]) => `<button type="button" class="${tab === k ? 'active' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
      <div class="dr-body">${tabContent()}</div>
    </div>
    <div class="dr-foot">
      <button type="button" class="btn ghost" data-act="xml">${icon('download', 16)}XML</button>
      <button type="button" class="btn ghost" data-act="print">${icon('printer', 16)}${D.aux}</button>
      <button type="button" class="btn primary accent" data-act="more">Mais ações${icon('chevUp', 15)}</button>
    </div>`;
  };
  const ref = Modal.open({
    hideHeader: true,
    size: 'lg doc-modal',
    accent: D.color,
    onMount(m) {
      modalEl = m;
      m.addEventListener('click', e => {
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
      draw();
    },
    onClose() {
      if (ActiveDocModal.ref === ref) {
        ActiveDocModal.doc = null;
        ActiveDocModal.redraw = null;
        ActiveDocModal.ref = null;
      }
    }
  });
  ActiveDocModal.doc = d;
  ActiveDocModal.redraw = draw;
  ActiveDocModal.ref = ref;
}

/* ================= Ações ================= */
function docActions(d) {
  const D = DOCS[d.type], s = d.status;
  const base = [
    { label: 'Visualizar detalhes', icon: 'eye', onClick: () => openDoc(d) },
    { label: 'Baixar XML', icon: 'code', onClick: () => Actions.xml(d) },
    { label: `Imprimir ${D.aux} (Térmica)`, icon: 'printer', onClick: () => Actions.print(d, 'thermal') },
    { label: `Imprimir ${D.aux} (Folha A4)`, icon: 'fileText', onClick: () => Actions.print(d, 'a4') },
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
  if (ActiveDocModal.doc === d && ActiveDocModal.redraw) ActiveDocModal.redraw();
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
  print(d, view = 'thermal') { openPreview(d, view); }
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

/* ================= Pré-visualização oficial A4 dos documentos auxiliares ================= */
const AUX_DESC = {
  nfe: 'Documento Auxiliar da Nota Fiscal Eletrônica',
  nfse: 'Documento Auxiliar da NFS-e · Padrão Nacional',
  cte: 'Documento Auxiliar do Conhecimento de Transporte Eletrônico',
  mdfe: 'Documento Auxiliar do Manifesto Eletrônico de Documentos Fiscais',
  ciot: 'Comprovante de Operação de Transporte · Resolução ANTT 5.862/2019'
};

function barcode(str) {
  let h = '';
  const src = String(str || '').padEnd(44, '0').slice(0, 44);
  for (const ch of src) {
    const n = +ch || 0;
    h += `<i style="flex:${1 + (n % 3)}"></i><b style="flex:${1 + ((n >> 1) % 2)}"></b>`;
  }
  return h;
}

// QR Code SVG determinístico (com os 3 quadrados localizadores oficiais)
function qrSvg(seed, size = 70) {
  const N = 21;
  let h = 2166136261;
  for (const c of String(seed || 'nexo')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const next = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) % 2; };
  const g = Array.from({ length: N }, () => Array(N).fill(0));
  const res = Array.from({ length: N }, () => Array(N).fill(0));
  const finder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const rr = r0 + r, cc = c0 + c;
      if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
      res[rr][cc] = 1;
      const inB = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      const border = r === 0 || r === 6 || c === 0 || c === 6;
      const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      g[rr][cc] = (inB && (border || center)) ? 1 : 0;
    }
  };
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
  let rects = '';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const on = res[r][c] ? g[r][c] : ((r === 6 || c === 6) ? (r + c) % 2 === 0 : next());
    if (on) rects += `<rect x="${c + 1}" y="${r + 1}" width="1" height="1"/>`;
  }
  return `<svg class="a4-qr" width="${size}" height="${size}" viewBox="0 0 ${N + 2} ${N + 2}" shape-rendering="crispEdges" aria-hidden="true"><rect width="${N + 2}" height="${N + 2}" fill="#fff"/><g fill="#0f172a">${rects}</g></svg>`;
}

const a4c = (label, val, cls = '', span = '') =>
  `<div class="a4-cell ${cls}" ${span ? `style="grid-column:span ${span}"` : ''}>${label ? `<span class="a4-lbl">${label}</span>` : ''}<div class="a4-val">${val}</div></div>`;
const a4bar = txt => `<div class="a4-sec-bar">${txt}</div>`;
const a4logo = () => `<div class="a4-logo"><svg viewBox="0 0 28 28" width="24" height="24" fill="none"><path d="M14 2.5L24.5 8.5V19.5L14 25.5L3.5 19.5V8.5L14 2.5Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M9 17.5V10.5L19 17.5V10.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`;
const a4num = n => String(n).padStart(9, '0').replace(/(\d{3})(\d{3})(\d{3})/, '$1.$2.$3');
const a4ser = s => String(s || 1).padStart(3, '0');
const a4money = v => moneyStr(v || 0);
const a4party = (title, p) => {
  const x = p || { nome: '', end: '', bairro: '', cidade: '', uf: '', cep: '', doc: '', ie: '', pais: 'Brasil', fone: '' };
  return `<div class="a4-pblock">
    <div class="a4-pline"><span class="a4-plbl">${title}:</span><strong>${esc(x.nome)}</strong></div>
    <div class="a4-pline"><span class="a4-plbl">ENDEREÇO:</span><span>${esc(x.end)}${x.bairro ? ' · ' + esc(x.bairro) : ''}</span></div>
    <div class="a4-pgrid">
      <div><span class="a4-plbl">MUNICÍPIO:</span><span>${x.cidade ? `${esc(x.cidade)} - ${x.uf}` : ''}</span></div>
      <div><span class="a4-plbl">CEP:</span><span>${esc(x.cep || '')}</span></div>
      <div><span class="a4-plbl">CNPJ/CPF:</span><span class="mono">${esc(x.doc || '')}</span></div>
      <div><span class="a4-plbl">INSC. ESTADUAL:</span><span class="mono">${esc(x.ie || '')}</span></div>
      <div><span class="a4-plbl">PAÍS:</span><span>${x.nome ? esc(x.pais || 'Brasil') : ''}</span></div>
      <div><span class="a4-plbl">FONE:</span><span>${esc(x.fone || '')}</span></div>
    </div>
  </div>`;
};

/* ---------- 1. DANFE (NF-e Modelo 55 · MOC 7.0) ---------- */
function renderDanfe(d) {
  const p = d.parte;
  const vProd = d.vProd ?? d.itens.reduce((s, it) => s + it.total, 0);
  const vFrete = d.frete || 0, vSeg = d.seguro || 0, vDesc = d.desconto || 0;
  const aliq = d.aliqIcms || icmsAliqFromSP(p.uf, d.itens?.[0]?.orig || '0', false);
  const vICMS = d.vICMS ?? +(d.valor * aliq / 100).toFixed(2);
  const modF = (MOD_FRETE_LIST.find(m => m.value === String(d.modFrete || '0')) || MOD_FRETE_LIST[0]).label.split(' · ')[0] + ' - ' + (String(d.modFrete || '0') === '0' ? 'Emitente (CIF)' : String(d.modFrete) === '1' ? 'Destinatário (FOB)' : String(d.modFrete) === '9' ? 'Sem frete' : 'Terceiros/Próprio');
  const tPagLabel = (TPAG_LIST.find(t => t.value === String(d.tPag || '15')) || TPAG_LIST[0]).label;
  const venc = d.vencimento ? fmtShort(d.vencimento) : fmtDate(new Date(+d.emissao + 28 * DAY));
  const v = d.veiculo;

  return `
  <div class="a4-canhoto">
    <div class="a4-can-main">
      <div class="a4-can-top">RECEBEMOS DE <strong>${EMPRESA.razao.toUpperCase()}</strong> OS PRODUTOS E/OU SERVIÇOS CONSTANTES DA NOTA FISCAL ELETRÔNICA INDICADA AO LADO. EMISSÃO: <strong>${fmtDate(d.emissao)}</strong> · VALOR TOTAL: <strong>${fmtBRL(d.valor)}</strong> · DESTINATÁRIO: <strong>${esc(p.nome)}</strong></div>
      <div class="a4-can-bot">
        <div class="a4-cell"><span class="a4-lbl">DATA DE RECEBIMENTO</span><div class="a4-val">&nbsp;</div></div>
        <div class="a4-cell grow"><span class="a4-lbl">IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR</span><div class="a4-val">&nbsp;</div></div>
      </div>
    </div>
    <div class="a4-can-stub"><strong>NF-e</strong><span>Nº ${a4num(d.numero)}</span><span>Série ${a4ser(d.serie)}</span></div>
  </div>
  <div class="a4-cut"><span>✂</span></div>

  <div class="a4-frame">
    <div class="a4-row" style="grid-template-columns:1.15fr .58fr 1.35fr">
      <div class="a4-cell a4-emit">
        ${a4logo()}
        <div>
          <strong class="a4-emp">${EMPRESA.razao}</strong>
          <span>${EMPRESA.end}</span>
          <span>CEP ${EMPRESA.cep} · ${EMPRESA.cidade} - ${EMPRESA.uf}</span>
          <span>Fone: ${EMPRESA.fone}</span>
          <span>${EMPRESA.email}</span>
        </div>
      </div>
      <div class="a4-cell a4-danfe-mid">
        <strong>DANFE</strong>
        <small>Documento Auxiliar da Nota<br>Fiscal Eletrônica</small>
        <div class="a4-es"><div>0 - ENTRADA<br>1 - SAÍDA</div><b>1</b></div>
        <div class="a4-nfno"><strong>Nº ${a4num(d.numero)}</strong><span>Série ${a4ser(d.serie)}</span><span>Folha 1/1</span></div>
      </div>
      <div class="a4-cell a4-keybox">
        <div class="a4-bc">${barcode(d.chave)}</div>
        <span class="a4-lbl">CHAVE DE ACESSO</span>
        <div class="a4-key mono">${fmtChave(d)}</div>
        <div class="a4-portal">Consulta de autenticidade no portal nacional da NF-e<br><strong>www.nfe.fazenda.gov.br/portal</strong> ou no site da Sefaz Autorizadora</div>
      </div>
    </div>

    <div class="a4-row" style="grid-template-columns:1.73fr 1.35fr">
      ${a4c('NATUREZA DA OPERAÇÃO', esc(d.natureza.nome))}
      ${a4c('PROTOCOLO DE AUTORIZAÇÃO DE USO', d.protocolo ? `<strong>${d.protocolo}</strong> - ${fmtDate(d.emissao)} ${fmtTime(d.emissao)}:00` : 'Sem autorização da SEFAZ', 'c')}
    </div>
    <div class="a4-row" style="grid-template-columns:1fr 1fr 1fr">
      ${a4c('INSCRIÇÃO ESTADUAL', `<span class="mono">${EMPRESA.ie}</span>`)}
      ${a4c('INSCRIÇÃO ESTADUAL DO SUBST. TRIBUT.', '')}
      ${a4c('CNPJ / CPF', `<span class="mono">${EMPRESA.cnpj}</span>`)}
    </div>

    ${a4bar('DESTINATÁRIO / REMETENTE')}
    <div class="a4-row" style="grid-template-columns:2.4fr 1.1fr .8fr">
      ${a4c('NOME / RAZÃO SOCIAL', esc(p.nome))}
      ${a4c('CNPJ / CPF', `<span class="mono">${p.doc}</span>`)}
      ${a4c('DATA DA EMISSÃO', fmtDate(d.emissao), 'c')}
    </div>
    <div class="a4-row" style="grid-template-columns:2.1fr 1.0fr .65fr .8fr">
      ${a4c('ENDEREÇO', esc(p.end))}
      ${a4c('BAIRRO / DISTRITO', esc(p.bairro || 'Centro'))}
      ${a4c('CEP', `<span class="mono">${esc(p.cep || '')}</span>`, 'c')}
      ${a4c('DATA DA SAÍDA', fmtDate(d.emissao), 'c')}
    </div>
    <div class="a4-row" style="grid-template-columns:1.75fr .9fr .35fr .95fr .8fr">
      ${a4c('MUNICÍPIO / IBGE', `${esc(p.cidade)} (${p.ibge || ibgeOf(p.cidade + '/' + p.uf)})`)}
      ${a4c('FONE / FAX', esc(p.fone || ''))}
      ${a4c('UF', p.uf, 'c')}
      ${a4c('INSCRIÇÃO ESTADUAL', `<span class="mono">${esc(p.ie || '')}</span>`)}
      ${a4c('HORA DA SAÍDA', `${fmtTime(d.emissao)}:00`, 'c')}
    </div>

    ${a4bar('FATURA / DUPLICATAS')}
    <div class="a4-row" style="grid-template-columns:1fr 1fr 1fr 1.4fr">
      ${a4c('NÚMERO', `001 / ${a4num(d.numero)}`)}
      ${a4c('VENCIMENTO', venc, 'c')}
      ${a4c('VALOR', a4money(d.valor), 'r')}
      ${a4c('FORMA DE PAGAMENTO (tPag)', esc(tPagLabel))}
    </div>

    ${a4bar('CÁLCULO DO IMPOSTO')}
    <div class="a4-row" style="grid-template-columns:repeat(6, 1fr)">
      ${a4c('BASE DE CÁLC. DO ICMS', a4money(d.valor), 'r')}
      ${a4c('VALOR DO ICMS', a4money(vICMS), 'r')}
      ${a4c('BASE DE CÁLC. ICMS S.T.', '0,00', 'r')}
      ${a4c('VALOR DO ICMS SUBST.', '0,00', 'r')}
      ${a4c('V. IMP. IMPORTAÇÃO', '0,00', 'r')}
      ${a4c('V. TOTAL DOS PRODUTOS', a4money(vProd), 'r bld')}
    </div>
    <div class="a4-row" style="grid-template-columns:repeat(6, 1fr)">
      ${a4c('VALOR DO FRETE', a4money(vFrete), 'r')}
      ${a4c('VALOR DO SEGURO', a4money(vSeg), 'r')}
      ${a4c('DESCONTO', a4money(vDesc), 'r')}
      ${a4c('OUTRAS DESPESAS', '0,00', 'r')}
      ${a4c('VALOR TOTAL DO IPI', '0,00', 'r')}
      ${a4c('VALOR TOTAL DA NOTA', `<strong>${a4money(d.valor)}</strong>`, 'r hl')}
    </div>

    ${a4bar('TRANSPORTADOR / VOLUMES TRANSPORTADOS')}
    <div class="a4-row" style="grid-template-columns:1.8fr 1fr .75fr .65fr .32fr .95fr">
      ${a4c('NOME / RAZÃO SOCIAL', v ? EMPRESA.razao : 'O MESMO')}
      ${a4c('FRETE POR CONTA', esc(modF))}
      ${a4c('CÓDIGO ANTT', `<span class="mono">${EMPRESA.rntrc}</span>`, 'c')}
      ${a4c('PLACA VEÍC.', v ? v.placa : '—', 'c')}
      ${a4c('UF', v ? v.uf : EMPRESA.uf, 'c')}
      ${a4c('CNPJ / CPF', `<span class="mono">${EMPRESA.cnpj}</span>`)}
    </div>
    <div class="a4-row" style="grid-template-columns:2.1fr 1.2fr .32fr .95fr">
      ${a4c('ENDEREÇO', EMPRESA.end)}
      ${a4c('MUNICÍPIO', EMPRESA.cidade)}
      ${a4c('UF', EMPRESA.uf, 'c')}
      ${a4c('INSCRIÇÃO ESTADUAL', `<span class="mono">${EMPRESA.ie}</span>`)}
    </div>
    <div class="a4-row" style="grid-template-columns:.6fr .9fr .8fr .8fr .85fr .85fr">
      ${a4c('QUANTIDADE', d.volumes || d.itens.length, 'c')}
      ${a4c('ESPÉCIE', esc(d.especie || 'VOLUMES'))}
      ${a4c('MARCA', '—')}
      ${a4c('NUMERAÇÃO', '—')}
      ${a4c('PESO BRUTO (KG)', fmtNum(d.pesoBruto || 0), 'r')}
      ${a4c('PESO LÍQUIDO (KG)', fmtNum(d.pesoLiquido || 0), 'r')}
    </div>

    ${a4bar('DADOS DOS PRODUTOS / SERVIÇOS')}
    <table class="a4-tbl">
      <thead>
        <tr>
          <th style="width:58px">CÓD.</th>
          <th>DESCRIÇÃO DO PRODUTO / SERVIÇO</th>
          <th style="width:56px">NCM/SH</th>
          <th style="width:36px">O/CST</th>
          <th style="width:36px">CFOP</th>
          <th style="width:28px">UN</th>
          <th class="r" style="width:46px">QTD.</th>
          <th class="r" style="width:62px">V. UNIT.</th>
          <th class="r" style="width:68px">V. TOTAL</th>
          <th class="r" style="width:64px">BC ICMS</th>
          <th class="r" style="width:58px">V. ICMS</th>
          <th class="r" style="width:36px">%ICMS</th>
        </tr>
      </thead>
      <tbody>
        ${d.itens.map(it => {
          const ic = it.total * aliq / 100;
          return `<tr>
            <td class="mono">${it.cod}</td>
            <td>${esc(it.desc)}</td>
            <td class="mono c">${it.ncm.replace(/\D/g, '')}</td>
            <td class="mono c">${it.orig || '0'}${it.cstIcms || '00'}</td>
            <td class="mono c">${it.cfop || d.cfop}</td>
            <td class="c">${it.un}</td>
            <td class="r">${fmtNum(it.qtd)}</td>
            <td class="r">${a4money(it.preco)}</td>
            <td class="r">${a4money(it.total)}</td>
            <td class="r">${a4money(it.total)}</td>
            <td class="r">${a4money(ic)}</td>
            <td class="r">${aliq}</td>
          </tr>`;
        }).join('')}
        ${d.itens.length < 4 ? `<tr class="a4-filler"><td colspan="12">&nbsp;</td></tr>` : ''}
      </tbody>
    </table>

    ${a4bar('DADOS ADICIONAIS')}
    <div class="a4-row a4-tall" style="grid-template-columns:1.65fr 1fr">
      ${a4c('INFORMAÇÕES COMPLEMENTARES', `<div class="a4-notes">${esc(d.infCpl || `Documento emitido por ${EMPRESA.razao} · CRT ${EMPRESA.crtCod} - Regime Normal.`)}${d.idDest === '2' ? ' · Operação interestadual.' : ''}</div>`)}
      ${a4c('RESERVADO AO FISCO', '')}
    </div>
  </div>
  <div class="a4-meta-foot"><span>DATA E HORA DA IMPRESSÃO: ${fmtDate(TODAY)} ${fmtTime(TODAY)}:00</span><span>Nexo Fiscal · Padrão MOC 7.0 SEFAZ</span></div>`;
}

/* ---------- 2. DACTE (CT-e Modelo 57 · MOC 4.00 — layout completo oficial) ---------- */
function renderDacte(d) {
  const tpCTe = { '0': 'Normal', '1': 'Complemento', '3': 'Substituição' }[d.tpCTe || '0'] || 'Normal';
  const tpServ = { '0': 'Normal', '1': 'Subcontratação', '2': 'Redespacho', '3': 'Redesp. Interm.' }[d.tpServ || '0'] || 'Normal';
  const tomaLbl = { '0': 'Remetente', '1': 'Expedidor', '2': 'Recebedor', '3': 'Destinatário', '4': 'Outros' }[d.toma || '3'] || 'Destinatário';
  const tomaObj = d.toma === '0' ? d.remetente : d.destinatario;
  const modalLbl = { '01': 'RODOVIÁRIO', '02': 'AÉREO', '03': 'AQUAVIÁRIO', '04': 'FERROVIÁRIO' }[d.modal || '01'] || 'RODOVIÁRIO';
  const cstLbl = (CST_ICMS_CTE.find(c => c.value === String(d.cst || '00')) || CST_ICMS_CTE[0]).label;
  const aliq = d.aliqIcms || icmsAliqFromSP(d.destino[1], '0', true);
  const vICMS = +(d.valor * aliq / 100).toFixed(2);
  const fretePeso = d.fretePeso ?? +(d.valor * 0.88).toFixed(2);
  const pedagio = d.pedagio ?? +(d.valor * 0.07).toFixed(2);
  const gris = d.gris ?? +(d.valor * 0.02).toFixed(2);
  const adVal = d.adValorem ?? Math.max(0, +(d.valor - fretePeso - pedagio - gris).toFixed(2));
  const chaves = (d.chavesNfe && d.chavesNfe.length) ? d.chavesNfe : [(() => {
    const b43 = (UF_CUF[d.remetente.uf] || '35') + '2612' + d.remetente.doc.replace(/\D/g, '') + '550010000482001' + '12345678';
    return b43.slice(0, 43) + String(mod11(b43.slice(0, 43)));
  })()];

  return `
  <div class="a4-frame">
    <div class="a4-row" style="grid-template-columns:1.06fr 1.14fr">
      <!-- Bloco esquerdo -->
      <div class="a4-col">
        <div class="a4-cell a4-emit">
          ${a4logo()}
          <div>
            <strong class="a4-emp">${EMPRESA.razao.toUpperCase()}</strong>
            <span>${EMPRESA.end}</span>
            <span>CEP ${EMPRESA.cep} · ${EMPRESA.cidade} - ${EMPRESA.uf}</span>
            <span>Fone: ${EMPRESA.fone}</span>
            <span>${EMPRESA.email}</span>
            <span>CNPJ: <strong class="mono">${EMPRESA.cnpj}</strong> &nbsp; IE: <strong class="mono">${EMPRESA.ie}</strong></span>
          </div>
        </div>
        <div class="a4-row a4-sub" style="grid-template-columns:1fr 1.05fr 1fr 1.1fr">
          ${a4c('TIPO DO CT-e', tpCTe, 'c')}
          ${a4c('TIPO DO SERVIÇO', tpServ, 'c')}
          ${a4c('TOMADOR DO SERVIÇO', tomaLbl, 'c')}
          ${a4c('IND. CT-e GLOBALIZADO', 'Não', 'c')}
        </div>
        ${a4c('CFOP - NATUREZA DA OPERAÇÃO', `${d.cfop} - PRESTAÇÃO DE SERVIÇO DE TRANSPORTE ${d.origem[1] === d.destino[1] ? 'ESTADUAL' : 'INTERESTADUAL'}`)}
      </div>

      <!-- Bloco direito -->
      <div class="a4-col">
        <div class="a4-row a4-sub" style="grid-template-columns:1.45fr .7fr">
          <div class="a4-cell c">
            <strong style="font-size:14px;letter-spacing:.04em">DACTE</strong>
            <div style="font-size:7.5px;color:#334155">Documento Auxiliar do Conhecimento de Transporte Eletrônico</div>
          </div>
          ${a4c('MODAL', `<strong>${modalLbl}</strong>`, 'c')}
        </div>
        <div class="a4-row a4-sub" style="grid-template-columns:.5fr .45fr .85fr .35fr 1.1fr .9fr">
          ${a4c('MODELO', '57', 'c')}
          ${a4c('SÉRIE', a4ser(d.serie), 'c')}
          ${a4c('NÚMERO', `<strong>${a4num(d.numero)}</strong>`, 'c')}
          ${a4c('FL', '1/1', 'c')}
          ${a4c('DATA E HORA EMISSÃO', `${fmtDate(d.emissao)} ${fmtTime(d.emissao)}:00`, 'c')}
          ${a4c('INSC. SUFRAMA DEST.', '', 'c')}
        </div>
        <div class="a4-cell a4-keyqr">
          <div class="a4-kq-l">
            <div class="a4-bc">${barcode(d.chave)}</div>
            <span class="a4-lbl">Chave de acesso</span>
            <div class="a4-key mono">${fmtChave(d)}</div>
            <div class="a4-portal">Consulta de autenticidade no portal nacional do CT-e, no site da Sefaz Autorizadora, ou em <strong>http://www.cte.fazenda.gov.br/portal</strong></div>
          </div>
          ${qrSvg(d.chave, 62)}
        </div>
        ${a4c('PROTOCOLO DE AUTORIZAÇÃO DE USO', d.protocolo ? `<strong>${d.protocolo}</strong> · ${fmtDate(d.emissao)} ${fmtTime(d.emissao)}:00` : 'CT-e sem Autorização de Uso da SEFAZ', 'c')}
      </div>
    </div>

    <div class="a4-row" style="grid-template-columns:1fr 1fr">
      ${a4c('ORIGEM DA PRESTAÇÃO', `${esc(d.origem[0])} - ${d.origem[1]} - ${ibgeOf(d.origem)}`)}
      ${a4c('DESTINO DA PRESTAÇÃO', `${esc(d.destino[0])} - ${d.destino[1]} - ${ibgeOf(d.destino)}`)}
    </div>

    <div class="a4-row" style="grid-template-columns:1fr 1fr">
      <div class="a4-cell">${a4party('REMETENTE', d.remetente)}</div>
      <div class="a4-cell">${a4party('DESTINATÁRIO', d.destinatario)}</div>
    </div>
    <div class="a4-row" style="grid-template-columns:1fr 1fr">
      <div class="a4-cell">${a4party('EXPEDIDOR', null)}</div>
      <div class="a4-cell">${a4party('RECEBEDOR', null)}</div>
    </div>
    <div class="a4-cell">${a4party('TOMADOR DO SERVIÇO', tomaObj)}</div>

    <div class="a4-row" style="grid-template-columns:1.6fr 1fr .8fr">
      ${a4c('PRODUTO PREDOMINANTE', esc(d.produto).toUpperCase())}
      ${a4c('OUTRAS CARACTERÍSTICAS DA CARGA', esc(d.especie || 'A GRANEL'))}
      ${a4c('VALOR TOTAL DA MERCADORIA', a4money(d.valorCarga), 'r')}
    </div>
    <div class="a4-row" style="grid-template-columns:repeat(4, 1fr)">
      ${a4c('TP MED. · PESO BRUTO', `${fmtNum(d.peso)} / KG`, 'r')}
      ${a4c('TP MED. · PESO AFERIDO', `${fmtNum(d.peso)} / KG`, 'r')}
      ${a4c('TP MED. · VOLUMES', `${d.nfes || 1} / UN`, 'r')}
      ${a4c('TP MED. · CUBAGEM', '—', 'r')}
    </div>

    ${a4bar('COMPONENTES DO VALOR DA PRESTAÇÃO DE SERVIÇO')}
    <div class="a4-row" style="grid-template-columns:1fr 1fr 1fr .95fr">
      <div class="a4-cell a4-comp">
        <div><span>NOME</span><span>VALOR</span></div>
        <div class="v"><span>Frete Peso</span><span>${a4money(fretePeso)}</span></div>
        <div class="v"><span>Pedágio</span><span>${a4money(pedagio)}</span></div>
      </div>
      <div class="a4-cell a4-comp">
        <div><span>NOME</span><span>VALOR</span></div>
        <div class="v"><span>GRIS</span><span>${a4money(gris)}</span></div>
        <div class="v"><span>Ad Valorem</span><span>${a4money(adVal)}</span></div>
      </div>
      <div class="a4-cell a4-comp">
        <div><span>NOME</span><span>VALOR</span></div>
        <div class="v"><span>&nbsp;</span><span>&nbsp;</span></div>
        <div class="v"><span>&nbsp;</span><span>&nbsp;</span></div>
      </div>
      <div class="a4-col">
        ${a4c('VALOR TOTAL DO SERVIÇO', `<strong>${a4money(d.valor)}</strong>`, 'r hl')}
        ${a4c('VALOR A RECEBER', `<strong>${a4money(d.vRec || d.valor)}</strong>`, 'r hl')}
      </div>
    </div>

    ${a4bar('INFORMAÇÕES RELATIVAS AO IMPOSTO')}
    <div class="a4-row" style="grid-template-columns:2fr .8fr .65fr .8fr .65fr .7fr">
      ${a4c('SITUAÇÃO TRIBUTÁRIA', esc(cstLbl))}
      ${a4c('BASE DE CÁLCULO', a4money(d.valor), 'r')}
      ${a4c('AL. ICMS (%)', aliq.toFixed(2).replace('.', ','), 'r')}
      ${a4c('VALOR ICMS', a4money(vICMS), 'r')}
      ${a4c('% RED. BC. CALC', '0,00', 'r')}
      ${a4c('ICMS ST', '0,00', 'r')}
    </div>

    ${a4bar('DOCUMENTOS ORIGINÁRIOS')}
    <table class="a4-tbl">
      <thead><tr><th style="width:54px">TP DOC.</th><th style="width:128px">CNPJ/CPF EMITENTE</th><th>CHAVE DE ACESSO / SÉRIE · Nº DOCUMENTO</th></tr></thead>
      <tbody>
        ${chaves.map(ch => `<tr><td class="c">NF-e</td><td class="mono">${d.remetente.doc}</td><td class="mono">${ch.replace(/(\d{4})(?=\d)/g, '$1 ')}</td></tr>`).join('')}
        ${chaves.length < 2 ? `<tr class="a4-filler sm"><td colspan="3">&nbsp;</td></tr>` : ''}
      </tbody>
    </table>

    ${a4bar('OBSERVAÇÕES')}
    ${a4c('', `<div class="a4-notes sm">${esc(d.obs || 'Conhecimento emitido sob a versão 4.00 do CT-e (transmissão síncrona SEFAZ-SP).')}</div>`)}

    ${a4bar('DADOS ESPECÍFICOS DO MODAL RODOVIÁRIO')}
    <div class="a4-row" style="grid-template-columns:.85fr 2.15fr">
      ${a4c('RNTRC DA EMPRESA', `<strong class="mono">${EMPRESA.rntrc}</strong>`, 'c')}
      ${a4c('', '<div style="font-size:8px;padding-top:4px;text-align:center;font-weight:600">ESSE CONHECIMENTO DE TRANSPORTE ATENDE À LEGISLAÇÃO DE TRANSPORTE RODOVIÁRIO EM VIGOR</div>', 'c')}
    </div>

    <div class="a4-row a4-tall sm" style="grid-template-columns:1.5fr 1fr">
      ${a4c('USO EXCLUSIVO DO EMISSOR DO CT-e', '')}
      ${a4c('RESERVADO AO FISCO', '')}
    </div>
  </div>

  <div class="a4-meta-foot"><span>DATA E HORA DA IMPRESSÃO: ${fmtDate(TODAY)} ${fmtTime(TODAY)}:00</span><span>Nexo Fiscal · Padrão MOC 4.00 SEFAZ</span></div>
  <div class="a4-cut"><span>✂</span></div>
  <div class="a4-canhoto bot">
    <div class="a4-can-main">
      <div class="a4-can-top c">DECLARO QUE RECEBI OS VOLUMES DESTE CONHECIMENTO EM PERFEITO ESTADO PELO QUE DOU POR CUMPRIDO O PRESENTE CONTRATO DE TRANSPORTE</div>
      <div class="a4-row" style="grid-template-columns:1.2fr 1.1fr .9fr">
        <div class="a4-col">
          ${a4c('NOME', '&nbsp;')}
          ${a4c('RG', '&nbsp;')}
        </div>
        ${a4c('', '<div class="a4-sig">ASSINATURA / CARIMBO</div>')}
        <div class="a4-col">
          ${a4c('CHEGADA DATA / HORA', '&nbsp;')}
          ${a4c('SAÍDA DATA / HORA', '&nbsp;')}
        </div>
      </div>
    </div>
    <div class="a4-can-stub"><strong>CT-e</strong><span>Nº ${a4num(d.numero)}</span><span>Série ${a4ser(d.serie)}</span></div>
  </div>`;
}

/* ---------- 3. DAMDFE (MDF-e Modelo 58 · MOC 3.00b) ---------- */
function renderDamdfe(d) {
  const ufPer = d.ufPer || ufPercursoOf(d.origem[1], d.destino[1]);
  const seg = d.seguradora || SEGURADORAS[0];
  const tpEmitLbl = d.tpEmit === '2' ? '2 - Carga Própria' : '1 - Prestador de Serviço';
  const tpCargaLbl = (TIPOS_CARGA_MDFE.find(x => x.value === String(d.tpCarga || '01')) || TIPOS_CARGA_MDFE[0]).label;
  const chaves = (d.chavesDoc && d.chavesDoc.length) ? d.chavesDoc : [];

  return `
  <div class="a4-frame">
    <div class="a4-row" style="grid-template-columns:1.35fr 1fr .42fr">
      <div class="a4-cell a4-emit">
        ${a4logo()}
        <div>
          <strong class="a4-emp">${EMPRESA.razao}</strong>
          <span>${EMPRESA.end} · CEP ${EMPRESA.cep}</span>
          <span>${EMPRESA.cidade} - ${EMPRESA.uf} · Fone: ${EMPRESA.fone}</span>
          <span>CNPJ: <strong class="mono">${EMPRESA.cnpj}</strong> · IE: <strong class="mono">${EMPRESA.ie}</strong></span>
        </div>
      </div>
      <div class="a4-cell c" style="display:flex;flex-direction:column;justify-content:center">
        <strong style="font-size:16px;letter-spacing:.04em">DAMDFE</strong>
        <small style="font-size:8px;color:#334155">Documento Auxiliar de Manifesto Eletrônico<br>de Documentos Fiscais</small>
      </div>
      <div class="a4-cell c" style="display:grid;place-items:center">${qrSvg(d.chave, 68)}</div>
    </div>

    <div class="a4-row" style="grid-template-columns:.45fr .45fr .85fr .35fr 1.1fr .55fr .55fr">
      ${a4c('MODELO', '58', 'c')}
      ${a4c('SÉRIE', a4ser(d.serie), 'c')}
      ${a4c('NÚMERO', `<strong>${a4num(d.numero)}</strong>`, 'c')}
      ${a4c('FL', '1/1', 'c')}
      ${a4c('DATA E HORA DE EMISSÃO', `${fmtDate(d.emissao)} ${fmtTime(d.emissao)}:00`, 'c')}
      ${a4c('UF CARREG.', `<strong>${d.origem[1]}</strong>`, 'c')}
      ${a4c('UF DESCARREG.', `<strong>${d.destino[1]}</strong>`, 'c')}
    </div>

    ${a4bar('CONTROLE DO FISCO · CHAVE DE ACESSO')}
    <div class="a4-row" style="grid-template-columns:1.5fr 1fr">
      <div class="a4-cell">
        <div class="a4-bc">${barcode(d.chave)}</div>
        <div class="a4-key mono">${fmtChave(d)}</div>
      </div>
      ${a4c('PROTOCOLO DE AUTORIZAÇÃO DE USO', d.protocolo ? `<strong class="mono">${d.protocolo}</strong><br><small>${fmtDate(d.emissao)} às ${fmtTime(d.emissao)}:00</small>` : 'Sem autorização', 'c')}
    </div>

    ${a4bar('MODAL RODOVIÁRIO DE CARGA')}
    <div class="a4-row" style="grid-template-columns:repeat(6, 1fr)">
      ${a4c('QTD. CT-e', `<strong>${d.qtdCte}</strong>`, 'c')}
      ${a4c('QTD. NF-e', `<strong>${d.qtdNfe}</strong>`, 'c')}
      ${a4c('PESO TOTAL (KG)', `<strong>${fmtNum(d.peso)}</strong>`, 'r')}
      ${a4c('VALOR DA CARGA', `<strong>${a4money(d.valor)}</strong>`, 'r')}
      ${a4c('TIPO EMITENTE', tpEmitLbl, 'c')}
      ${a4c('TIPO CARGA', tpCargaLbl, 'c')}
    </div>

    <div class="a4-row" style="grid-template-columns:1.15fr 1fr">
      <div class="a4-col">
        ${a4bar('VEÍCULO DE TRAÇÃO')}
        <table class="a4-tbl">
          <thead><tr><th>PLACA</th><th>RNTRC (8 DÍG.)</th><th>TARA (KG)</th><th>RODADO</th><th>CARROCERIA</th><th>UF</th></tr></thead>
          <tbody><tr><td class="mono c"><strong>${d.veiculo.placa}</strong></td><td class="mono c">${EMPRESA.rntrc}</td><td class="r">${fmtNum(d.veiculo.tara || 18500)}</td><td class="c">${TIPOS_ROD[d.veiculo.tpRod] || 'Cavalo'}</td><td class="c">${TIPOS_CAR[d.veiculo.tpCar] || 'Granel'}</td><td class="c">${d.veiculo.uf || 'SP'}</td></tr></tbody>
        </table>
      </div>
      <div class="a4-col">
        ${a4bar('CONDUTOR(ES)')}
        <table class="a4-tbl">
          <thead><tr><th style="width:110px">CPF</th><th>NOME DO CONDUTOR</th></tr></thead>
          <tbody><tr><td class="mono c">${d.motorista.cpf}</td><td>${esc(d.motorista.nome)}</td></tr></tbody>
        </table>
      </div>
    </div>

    ${a4bar('PERCURSO E MUNICÍPIOS')}
    <div class="a4-row" style="grid-template-columns:1fr 1fr 1fr">
      ${a4c('MUNICÍPIO DE CARREGAMENTO (IBGE)', `${esc(d.origem[0])} - ${d.origem[1]} (${ibgeOf(d.origem)})`)}
      ${a4c('MUNICÍPIO DE DESCARREGAMENTO (IBGE)', `${esc(d.destino[0])} - ${d.destino[1]} (${ibgeOf(d.destino)})`)}
      ${a4c('UFs INTERMEDIÁRIAS (UFPer)', ufPer.length ? `<strong>${ufPer.join(' › ')}</strong>` : 'Direto (UFs limítrofes — sem UFPer)')}
    </div>

    ${a4bar('INFORMAÇÕES DE SEGURO DA CARGA E CIOT')}
    <div class="a4-row" style="grid-template-columns:.8fr 1.25fr .95fr .75fr .75fr .85fr">
      ${a4c('RESP. SEGURO', d.respSeg === '2' ? '2 - Contratante' : '1 - Emitente')}
      ${a4c('SEGURADORA', esc(seg.nome))}
      ${a4c('CNPJ SEGURADORA', `<span class="mono">${seg.cnpj}</span>`)}
      ${a4c('Nº APÓLICE', `<span class="mono">${d.apolice || '—'}</span>`)}
      ${a4c('Nº AVERBAÇÃO', `<span class="mono">${d.averbacao || '—'}</span>`)}
      ${a4c('CIOT (infCIOT)', `<span class="mono">${d.ciotCod || '—'}</span>`)}
    </div>

    ${a4bar('DOCUMENTOS FISCAIS VINCULADOS')}
    <table class="a4-tbl">
      <thead><tr><th style="width:68px">TIPO</th><th>CHAVE DE ACESSO</th></tr></thead>
      <tbody>
        ${chaves.length ? chaves.map(ch => `<tr><td class="c">${d.tpEmit === '2' ? 'NF-e' : 'CT-e'}</td><td class="mono">${ch.replace(/(\d{4})(?=\d)/g, '$1 ')}</td></tr>`).join('')
          : `<tr><td class="c">${d.tpEmit === '2' ? 'NF-e' : 'CT-e'}</td><td class="muted">${d.qtdCte} CT-e / ${d.qtdNfe} NF-e vinculados no arquivo XML</td></tr>`}
      </tbody>
    </table>

    <div class="a4-row a4-tall sm" style="grid-template-columns:1.5fr 1fr">
      ${a4c('OBSERVAÇÕES', `<div class="a4-notes sm">Produto predominante: ${esc(d.produto)} · Consulte a autenticidade em <strong>dfe-portal.svrs.rs.gov.br/mdfe</strong></div>`)}
      ${a4c('RESERVADO AO FISCO', '')}
    </div>
  </div>
  <div class="a4-meta-foot"><span>DATA E HORA DA IMPRESSÃO: ${fmtDate(TODAY)} ${fmtTime(TODAY)}:00</span><span>Nexo Fiscal · Padrão MOC 3.00b SEFAZ</span></div>`;
}

/* ---------- 4. DANFSe (NFS-e Padrão Nacional v1.00) ---------- */
function renderDanfse(d) {
  const p = d.parte;
  const ded = d.deducoes || 0;
  const base = Math.max(0, d.valor - ded);
  const iss = +(base * d.aliq / 100).toFixed(2);
  const issRet = (d.tpRetISSQN === '2' || d.tpRetISSQN === '3') ? iss : 0;
  const irrf = d.irrf || 0, pis = d.pis || 0, cofins = d.cofins || 0, csll = d.csll || 0, inss = d.inss || 0;
  const retFed = irrf + pis + cofins + csll + inss;
  const liq = Math.max(0, d.valor - issRet - retFed);
  const tribLbl = { '1': '1 · Operação tributável', '2': '2 · Imunidade', '3': '3 · Exportação de serviço', '4': '4 · Não incidência' }[d.tribISSQN || '1'];
  const retLbl = { '1': '1 · Não retido', '2': '2 · Retido pelo tomador', '3': '3 · Retido pelo intermediário' }[d.tpRetISSQN || '1'];

  return `
  <div class="a4-frame">
    <div class="a4-row" style="grid-template-columns:.55fr 1.6fr .42fr">
      <div class="a4-cell c" style="display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px">
        ${a4logo()}
        <strong style="font-size:11px">NFS-e</strong>
        <span style="font-size:7px;color:#475569">PADRÃO NACIONAL</span>
      </div>
      <div class="a4-cell c" style="display:flex;flex-direction:column;justify-content:center">
        <strong style="font-size:13px;letter-spacing:.03em">DANFSe v1.0 · Documento Auxiliar da NFS-e</strong>
        <span style="font-size:8px;color:#334155">Ambiente de Dados Nacional (ADN) · Secretaria Especial da Receita Federal</span>
        <span style="font-size:7.5px;color:#475569;margin-top:3px">CHAVE DE ACESSO (50 DÍGITOS)</span>
        <div class="a4-key mono" style="font-size:8.5px">${fmtChave(d)}</div>
      </div>
      <div class="a4-cell c" style="display:grid;place-items:center">${qrSvg(d.chave, 68)}</div>
    </div>

    <div class="a4-row" style="grid-template-columns:repeat(5, 1fr)">
      ${a4c('NÚMERO DA NFS-e', `<strong>${fmtNum(d.numero)}</strong>`, 'c')}
      ${a4c('COMPETÊNCIA (dCompet)', fmtDate(d.emissao), 'c')}
      ${a4c('DATA/HORA EMISSÃO', `${fmtDate(d.emissao)} ${fmtTime(d.emissao)}`, 'c')}
      ${a4c('NÚMERO DA DPS', fmtNum(d.numero), 'c')}
      ${a4c('SÉRIE DA DPS', String(d.serie || 1), 'c')}
    </div>

    ${a4bar('EMITENTE DA NFS-e (PRESTADOR DO SERVIÇO)')}
    <div class="a4-row" style="grid-template-columns:1.1fr .9fr 1.6fr">
      ${a4c('CNPJ / CPF / NIF', `<span class="mono">${EMPRESA.cnpj}</span>`)}
      ${a4c('INSCRIÇÃO MUNICIPAL', `<span class="mono">${EMPRESA.im}</span>`)}
      ${a4c('NOME / NOME EMPRESARIAL', `<strong>${EMPRESA.razao}</strong>`)}
    </div>
    <div class="a4-row" style="grid-template-columns:1.6fr 1fr .55fr .95fr">
      ${a4c('ENDEREÇO', EMPRESA.end)}
      ${a4c('MUNICÍPIO (IBGE)', `${EMPRESA.cidade} - ${EMPRESA.uf} (${EMPRESA.ibge})`)}
      ${a4c('CEP', `<span class="mono">${EMPRESA.cep}</span>`, 'c')}
      ${a4c('E-MAIL / FONE', `${EMPRESA.fone}`)}
    </div>

    ${a4bar('TOMADOR DO SERVIÇO')}
    <div class="a4-row" style="grid-template-columns:1.1fr 2.5fr">
      ${a4c('CNPJ / CPF / NIF', `<span class="mono">${p.doc}</span>`)}
      ${a4c('NOME / NOME EMPRESARIAL', `<strong>${esc(p.nome)}</strong>`)}
    </div>
    <div class="a4-row" style="grid-template-columns:1.6fr 1fr .55fr .95fr">
      ${a4c('ENDEREÇO', esc(p.end))}
      ${a4c('MUNICÍPIO (IBGE)', `${esc(p.cidade)} - ${p.uf} (${p.ibge || ibgeOf(p.cidade + '/' + p.uf)})`)}
      ${a4c('CEP', `<span class="mono">${esc(p.cep || '')}</span>`, 'c')}
      ${a4c('E-MAIL', esc(p.email || ''))}
    </div>

    ${a4bar('SERVIÇO PRESTADO')}
    <div class="a4-row" style="grid-template-columns:1.4fr .8fr 1fr .55fr">
      ${a4c('CÓDIGO DE TRIBUTAÇÃO NACIONAL (cTribNac)', `<strong class="mono">${d.servico.cod}</strong> (${d.servico.cTribNac})`)}
      ${a4c('CÓDIGO NBS', `<span class="mono">${d.servico.nbs || '106012000'}</span>`, 'c')}
      ${a4c('LOCAL DA PRESTAÇÃO (IBGE)', `${d.municipio} (${d.cLocPrestacao || EMPRESA.ibge})`)}
      ${a4c('PAÍS', 'Brasil', 'c')}
    </div>
    ${a4c('DESCRIÇÃO DO SERVIÇO (xDescServ)', `<div class="a4-notes sm">${esc(d.descricao || d.servico.desc)}</div>`)}

    ${a4bar('TRIBUTAÇÃO MUNICIPAL (ISSQN)')}
    <div class="a4-row" style="grid-template-columns:1.3fr 1fr .8fr .7fr .8fr">
      ${a4c('TRIBUTAÇÃO DO ISSQN', tribLbl)}
      ${a4c('RETENÇÃO DO ISSQN', retLbl)}
      ${a4c('BASE DE CÁLCULO', a4money(base), 'r')}
      ${a4c('ALÍQUOTA (%)', `${Number(d.aliq).toFixed(2).replace('.', ',')}%`, 'r')}
      ${a4c('ISSQN APURADO', a4money(iss), 'r')}
    </div>

    ${a4bar('TRIBUTAÇÃO FEDERAL (RETENÇÕES)')}
    <div class="a4-row" style="grid-template-columns:repeat(5, 1fr)">
      ${a4c('IRRF', a4money(irrf), 'r')}
      ${a4c('CP / INSS', a4money(inss), 'r')}
      ${a4c('CSLL', a4money(csll), 'r')}
      ${a4c('PIS', a4money(pis), 'r')}
      ${a4c('COFINS', a4money(cofins), 'r')}
    </div>

    ${a4bar('VALOR TOTAL DA NFS-e')}
    <div class="a4-row" style="grid-template-columns:repeat(5, 1fr)">
      ${a4c('VALOR DO SERVIÇO', a4money(d.valor), 'r')}
      ${a4c('DEDUÇÕES / REDUÇÕES', a4money(ded), 'r')}
      ${a4c('ISSQN RETIDO', a4money(issRet), 'r')}
      ${a4c('RETENÇÕES FEDERAIS', a4money(retFed), 'r')}
      ${a4c('VALOR LÍQUIDO DA NFS-e', `<strong>${a4money(liq)}</strong>`, 'r hl')}
    </div>

    ${a4bar('INFORMAÇÕES COMPLEMENTARES')}
    ${a4c('', `<div class="a4-notes sm">Autenticidade verificável no Portal Nacional da NFS-e em <strong>https://www.nfse.gov.br/ConsultaPublica</strong> · Regime tributário do emitente: ${EMPRESA.crt}.</div>`)}
  </div>
  <div class="a4-meta-foot"><span>DATA E HORA DA IMPRESSÃO: ${fmtDate(TODAY)} ${fmtTime(TODAY)}:00</span><span>Nexo Fiscal · Padrão Nacional NFS-e v1.00</span></div>`;
}

/* ---------- 5. EXTRATO CIOT (Resolução ANTT nº 5.862/2019) ---------- */
function renderExtratoCiot(d) {
  const eixos = d.eixos || d.veiculo.eixos || 5;
  const km = d.distanciaKm || 860;
  const piso = pisoMinimoAntt({ distanciaKm: km, eixos, tipoCargaAntt: d.tipoCargaAntt || 'Granel sólido' });
  const saldo = Math.max(0, d.valor - d.adiantamento);

  return `
  <div class="a4-frame">
    <div class="a4-row" style="grid-template-columns:1.25fr 1.1fr .42fr">
      <div class="a4-cell a4-emit">
        ${a4logo()}
        <div>
          <strong class="a4-emp">${EMPRESA.razao}</strong>
          <span>CONTRATANTE · CNPJ <strong class="mono">${EMPRESA.cnpj}</strong></span>
          <span>RNTRC <strong class="mono">${EMPRESA.rntrc}</strong> · ${EMPRESA.cidade} - ${EMPRESA.uf}</span>
          <span>${EMPRESA.end}</span>
        </div>
      </div>
      <div class="a4-cell c" style="display:flex;flex-direction:column;justify-content:center;gap:2px">
        <strong style="font-size:13.5px;letter-spacing:.03em">COMPROVANTE CIOT</strong>
        <small style="font-size:7.5px;color:#334155">Código Identificador da Operação de Transporte<br>Resolução ANTT nº 5.862/2019 · PEF / IPEF</small>
        <div class="a4-key mono" style="font-size:11px;margin-top:3px">${docNumber(d)}</div>
        <span style="font-size:7.5px;color:#475569">Protocolo ANTT: <strong class="mono">${d.protocolo || '—'}</strong></span>
      </div>
      <div class="a4-cell c" style="display:grid;place-items:center">${qrSvg(d.codigo + d.verif, 68)}</div>
    </div>

    ${a4bar('CONTRATADO (TRANSPORTADOR AUTÔNOMO DE CARGAS - TAC)')}
    <div class="a4-row" style="grid-template-columns:1.6fr .9fr .7fr .7fr .8fr">
      ${a4c('NOME COMPLETO', `<strong>${esc(d.parte.nome)}</strong>`)}
      ${a4c('CPF', `<span class="mono">${d.parte.doc}</span>`, 'c')}
      ${a4c('RNTRC (8 DÍG.)', `<strong class="mono">${d.motorista.rntrc}</strong>`, 'c')}
      ${a4c('CNH', `<span class="mono">${d.motorista.cnh}</span>`, 'c')}
      ${a4c('TIPO VIAGEM', esc(d.tipoTac), 'c')}
    </div>

    ${a4bar('VEÍCULO E CONJUNTO TRANSPORTADOR')}
    <div class="a4-row" style="grid-template-columns:.8fr 1.6fr .6fr .7fr .5fr">
      ${a4c('PLACA', `<strong class="mono">${d.veiculo.placa}</strong>`, 'c')}
      ${a4c('TIPO DO VEÍCULO', esc(d.veiculo.tipo))}
      ${a4c('EIXOS', `<strong>${eixos}</strong>`, 'c')}
      ${a4c('CAPACIDADE', esc(d.veiculo.cap), 'c')}
      ${a4c('UF', d.veiculo.uf || 'SP', 'c')}
    </div>

    ${a4bar('DADOS DA OPERAÇÃO E CONFERÊNCIA DO PISO MÍNIMO ANTT')}
    <div class="a4-row" style="grid-template-columns:1.3fr 1.3fr .65fr .7fr .7fr">
      ${a4c('ORIGEM (IBGE)', `${esc(d.origem[0])} - ${d.origem[1]} (${ibgeOf(d.origem)})`)}
      ${a4c('DESTINO (IBGE)', `${esc(d.destino[0])} - ${d.destino[1]} (${ibgeOf(d.destino)})`)}
      ${a4c('DISTÂNCIA', `${fmtNum(km)} km`, 'r')}
      ${a4c('INÍCIO', fmtDate(d.emissao), 'c')}
      ${a4c('TÉRMINO PREV.', fmtDate(new Date(+d.emissao + 3 * DAY)), 'c')}
    </div>
    <div class="a4-row" style="grid-template-columns:.7fr 1.2fr .8fr 1fr">
      ${a4c('NCM (4 DÍG.)', `<span class="mono">${d.ncmCarga || '1201'}</span>`, 'c')}
      ${a4c('CATEGORIA PISO MÍNIMO', esc(d.tipoCargaAntt || 'Granel sólido'))}
      ${a4c('PESO DA CARGA', `${fmtNum(d.peso || 32000)} kg`, 'r')}
      ${a4c('PISO MÍNIMO EST. ANTT', `<strong>${a4money(piso)}</strong>`, 'r')}
    </div>

    ${a4bar('COMPOSIÇÃO FINANCEIRA E PAGAMENTO (IPEF)')}
    <div class="a4-row" style="grid-template-columns:repeat(5, 1fr)">
      ${a4c('FRETE CONTRATADO', a4money(d.valor), 'r')}
      ${a4c('ADIANTAMENTO', a4money(d.adiantamento), 'r')}
      ${a4c('SALDO A PAGAR', a4money(saldo), 'r')}
      ${a4c('VALE-PEDÁGIO OBRIG.*', a4money(d.pedagio), 'r')}
      ${a4c('TOTAL DESEMBOLSO', `<strong>${a4money(d.valor + d.pedagio)}</strong>`, 'r hl')}
    </div>
    <div class="a4-row" style="grid-template-columns:1.2fr 1.8fr">
      ${a4c('MEIO DE PAGAMENTO (IPEF)', `<strong>${esc(d.pagamento)}</strong>`)}
      ${a4c('CONTA / CHAVE DESTINO', `Pagamento registrado via Instituição de Pagamento Eletrônico de Frete · CPF ${d.parte.doc}`)}
    </div>

    ${a4bar('DECLARAÇÃO REGULATÓRIA')}
    ${a4c('', '<div class="a4-notes sm">* Nos termos da <strong>Lei nº 10.209/2001</strong>, o Vale-Pedágio Obrigatório não integra o valor do frete contratado. Este comprovante atende à Resolução ANTT nº 5.862/2019 e ao pagamento eletrônico de frete (PEF), vedado o pagamento em espécie ou carta-frete.</div>')}

    <div class="a4-row a4-tall" style="grid-template-columns:1fr 1fr">
      ${a4c('ASSINATURA DO CONTRATANTE', `<div class="a4-sig line">${EMPRESA.razao}</div>`)}
      ${a4c('ASSINATURA DO TRANSPORTADOR (TAC)', `<div class="a4-sig line">${esc(d.parte.nome)} · CPF ${d.parte.doc}</div>`)}
    </div>
  </div>
  <div class="a4-meta-foot"><span>DATA E HORA DA IMPRESSÃO: ${fmtDate(TODAY)} ${fmtTime(TODAY)}:00</span><span>Nexo Fiscal · Padrão ANTT / IPEF</span></div>`;
}

/* ================= Impressora Térmica Fiscal (Receipt Printer) ================= */
const RP_MODES = [
  { id: 'via1', label: '1ª Via', tag: '1ª VIA · CLIENTE / TOMADOR' },
  { id: 'via2', label: '2ª Via', tag: '2ª VIA · CONTABILIDADE / ARQ.' },
  { id: 'simp', label: 'Simplif.', tag: 'RESUMIDO · CONFERÊNCIA' },
  { id: 'comp', label: 'Completa', tag: 'COMPLETA · DADOS FISCAIS' }
];

function rpBarcodeSvg(seed, width = 236, height = 34) {
  const src = String(seed || '35261200000000000000').replace(/\D/g, '').padEnd(44, '7').slice(0, 44);
  const bars = [];
  let x = 0;
  for (let i = 0; i < src.length; i++) {
    const n = +src[i] || 0;
    const bw = 1 + (n % 3);
    const sw = 1 + ((n >> 1) % 2);
    bars.push(`<rect x="${x}" y="0" width="${bw}" height="${height}"/>`);
    x += bw + sw;
  }
  return `<svg class="rp-barcode" viewBox="0 0 ${Math.max(x, 10)} ${height}" width="100%" height="${height}" preserveAspectRatio="none" aria-hidden="true"><g fill="#23221f">${bars.join('')}</g></svg>`;
}

const rpRow = (l, v, cls = '') => `<div class="rp-row ${cls}"><span>${l}</span><b>${v}</b></div>`;
const rpSep = () => `<div class="rp-sep"></div>`;

function rpDisplayTotal(d) {
  if (d.type === 'nfse') {
    const irrf = d.irrf ?? +(d.valor * 0.015).toFixed(2);
    const pis = d.pis ?? +(d.valor * 0.0065).toFixed(2);
    const cofins = d.cofins ?? +(d.valor * 0.03).toFixed(2);
    const csll = d.csll ?? +(d.valor * 0.01).toFixed(2);
    const inss = d.inss ?? 0;
    return Math.max(0, d.valor - (irrf + pis + cofins + csll + inss));
  }
  if (d.type === 'ciot') return d.valor + (d.pedagio || 0);
  return d.valor;
}

function renderThermalReceipt(d, mode = 'comp') {
  const D = DOCS[d.type];
  const M = RP_MODES.find(x => x.id === mode) || RP_MODES[3];
  const isSimp = mode === 'simp';
  const isHom = App.ambiente === 'homologacao';
  const isCanc = d.status === 'cancelada';

  const banner = isCanc
    ? `<div class="rp-banner is-canc">DOCUMENTO CANCELADO</div>`
    : isHom
      ? `<div class="rp-banner">SEM VALOR FISCAL · HOMOLOGAÇÃO</div>`
      : '';

  let body = '';
  let footerNote = `Consulta: ${D.orgao}`;
  let qrSeed = '';

  if (d.type === 'nfe') {
    const aliq = d.aliqIcms || icmsAliqFromSP(d.parte.uf, d.itens?.[0]?.orig || '0', false);
    const vProd = d.itens.reduce((s, it) => s + it.total, 0);
    const vIcms = d.vICMS || +(vProd * aliq / 100).toFixed(2);
    const vFrete = d.frete || 0, vSeg = d.seguro || 0, vDesc = d.desconto || 0;
    body = `
      <div class="rp-block">
        <div class="rp-k">DESTINATÁRIO</div>
        <div><strong>${esc(d.parte.nome)}</strong></div>
        <div>${esc(d.parte.doc)} · ${esc(d.parte.cidade)}/${d.parte.uf}</div>
      </div>
      <div class="rp-block">
        <div class="rp-k">NATUREZA DA OPERAÇÃO</div>
        <div>${esc(d.natureza.nome)}</div>
      </div>
      ${rpRow('CFOP / DESTINO', `${d.cfop} · idDest ${d.idDest || '2'}`)}
      ${rpSep()}
      <div class="rp-k">ITENS DA NOTA (${d.itens.length})</div>
      ${d.itens.map(it => `
        <div class="rp-item">
          <div class="rp-row"><span>${fmtNum(it.qtd)} ${it.un} ${esc(it.desc)}</span><b>${moneyStr(it.total)}</b></div>
          ${!isSimp ? `<div class="rp-sub">NCM ${it.ncm.replace(/\D/g, '')} · CFOP ${it.cfop || d.cfop} · CST ${it.orig || '0'}${it.cstIcms || '00'}</div>` : ''}
        </div>`).join('')}
      ${rpSep()}
      ${rpRow('Subtotal produtos', moneyStr(vProd))}
      ${vFrete ? rpRow('Frete', moneyStr(vFrete)) : ''}
      ${vSeg ? rpRow('Seguro', moneyStr(vSeg)) : ''}
      ${vDesc ? rpRow('Desconto', '-' + moneyStr(vDesc)) : ''}
      ${rpRow(`ICMS (${aliq}%)`, moneyStr(vIcms))}
      ${rpRow('TOTAL NF-e', fmtBRL(d.valor), 'rp-total')}`;
    footerNote = 'www.nfe.fazenda.gov.br/portal';
    qrSeed = d.chave;
  } else if (d.type === 'nfse') {
    const iss = +(d.valor * d.aliq / 100).toFixed(2);
    const irrf = d.irrf ?? +(d.valor * 0.015).toFixed(2);
    const pis = d.pis ?? +(d.valor * 0.0065).toFixed(2);
    const cofins = d.cofins ?? +(d.valor * 0.03).toFixed(2);
    const csll = d.csll ?? +(d.valor * 0.01).toFixed(2);
    const inss = d.inss ?? 0;
    const ret = +(irrf + pis + cofins + csll + inss).toFixed(2);
    const liq = Math.max(0, d.valor - ret);
    body = `
      <div class="rp-block">
        <div class="rp-k">TOMADOR DO SERVIÇO</div>
        <div><strong>${esc(d.parte.nome)}</strong></div>
        <div>${esc(d.parte.doc)} · ${esc(d.parte.cidade)}/${d.parte.uf}</div>
      </div>
      ${rpSep()}
      <div class="rp-block">
        <div class="rp-k">SERVIÇO (${d.servico.cTribNac || '160201'})</div>
        <div>${esc(d.servico.desc)}</div>
        ${!isSimp ? `<div class="rp-sub">NBS ${d.servico.nbs || '106012000'} · IBGE ${d.cLocPrestacao || EMPRESA.ibge}</div>` : ''}
      </div>
      ${rpSep()}
      ${rpRow('Valor do serviço', moneyStr(d.valor))}
      ${rpRow(`ISSQN (${d.aliq}%)`, moneyStr(iss))}
      ${!isSimp ? rpRow('IRRF retido', moneyStr(irrf)) : ''}
      ${!isSimp ? rpRow('PIS / COFINS / CSLL', moneyStr(pis + cofins + csll)) : ''}
      ${(!isSimp && inss) ? rpRow('INSS / CP retido', moneyStr(inss)) : ''}
      ${rpRow('Total retenções', '-' + moneyStr(ret))}
      ${rpRow('VALOR LÍQUIDO', fmtBRL(liq), 'rp-total')}`;
    footerNote = 'www.nfse.gov.br/ConsultaPublica';
    qrSeed = d.chave;
  } else if (d.type === 'cte') {
    const aliq = d.aliqIcms || icmsAliqFromSP(d.destino[1], '0', true);
    const vIcms = +(d.valor * aliq / 100).toFixed(2);
    const comp = d.componentes || [
      ['Frete peso / valor', +(d.valor * 0.82).toFixed(2)],
      ['Pedágio / GRIS / taxas', +(d.valor * 0.18).toFixed(2)]
    ];
    body = `
      <div class="rp-block">
        <div class="rp-k">ROTA (IBGE)</div>
        <div><strong>${esc(d.origem[0])}/${d.origem[1]} → ${esc(d.destino[0])}/${d.destino[1]}</strong></div>
        <div class="rp-sub">${ibgeOf(d.origem)} → ${ibgeOf(d.destino)} · CFOP ${d.cfop}</div>
      </div>
      <div class="rp-block">
        <div class="rp-k">PARTES</div>
        <div>REM: ${esc(d.remetente.nome)}</div>
        <div>DST: ${esc(d.destinatario.nome)}</div>
        <div>TOM: ${esc(d.parte.nome)}</div>
      </div>
      ${rpSep()}
      <div class="rp-block">
        <div class="rp-k">PRODUTO PREDOMINANTE</div>
        <div>${esc(d.produto)}</div>
      </div>
      ${rpRow('PESO / V. CARGA', `${fmtNum(d.peso)} kg · ${fmtCompact(d.valorCarga)}`)}
      ${!isSimp ? rpSep() + comp.map(([n, v]) => rpRow(esc(n), moneyStr(v))).join('') : ''}
      ${rpSep()}
      ${rpRow(`ICMS frete (${aliq}%)`, moneyStr(vIcms))}
      ${rpRow('RNTRC', EMPRESA.rntrc)}
      ${rpRow('TOTAL PRESTAÇÃO', fmtBRL(d.valor), 'rp-total')}`;
    footerNote = 'www.cte.fazenda.gov.br/portal';
    qrSeed = d.chave;
  } else if (d.type === 'mdfe') {
    const ufPer = d.ufPer || ufPercursoOf(d.origem[1], d.destino[1]);
    const seg = d.seguradora || SEGURADORAS[0];
    body = `
      <div class="rp-block">
        <div class="rp-k">PERCURSO RODOVIÁRIO</div>
        <div><strong>${esc(d.origem[0])}/${d.origem[1]} → ${esc(d.destino[0])}/${d.destino[1]}</strong></div>
        <div class="rp-sub">UFPer: ${ufPer.length ? ufPer.join(' › ') : 'Direto (sem interm.)'}</div>
      </div>
      <div class="rp-block">
        <div class="rp-k">VEÍCULO & CONDUTOR</div>
        <div><strong>${esc(d.veiculo.placa)}</strong> · ${esc(d.veiculo.tipo)}</div>
        <div>${esc(d.motorista.nome)} · CPF ${esc(d.motorista.cpf)}</div>
        ${!isSimp ? `<div class="rp-sub">Tara ${fmtNum(d.veiculo.tara || 18500)} kg · RNTRC ${EMPRESA.rntrc}</div>` : ''}
      </div>
      ${!isSimp ? `${rpSep()}
      <div class="rp-block">
        <div class="rp-k">SEGURO DA CARGA</div>
        <div>${esc(seg.nome)}</div>
        <div class="rp-sub">Apól. ${esc(d.apolice || '1180045527')} · Aver. ${esc(d.averbacao || '0001284466190')}</div>
      </div>` : ''}
      ${rpSep()}
      ${rpRow('CT-e / NF-e vinc.', `${d.qtdCte} / ${d.qtdNfe}`)}
      ${rpRow('Peso total carga', `${fmtNum(d.peso)} kg`)}
      ${rpRow('VALOR DA CARGA', fmtBRL(d.valor), 'rp-total')}`;
    footerNote = 'dfe-portal.svrs.rs.gov.br/mdfe';
    qrSeed = d.chave;
  } else {
    const km = d.distanciaKm || 860;
    const eixos = d.eixos || d.veiculo?.eixos || 5;
    const saldo = Math.max(0, d.valor - (d.adiantamento || 0));
    const piso = +(km * eixos * 1.24 + (310 + eixos * 42)).toFixed(2);
    body = `
      <div class="rp-block">
        <div class="rp-k">CONTRATADO (TAC)</div>
        <div><strong>${esc(d.parte.nome)}</strong></div>
        <div>CPF ${esc(d.parte.doc)} · RNTRC ${esc(d.motorista.rntrc)}</div>
      </div>
      <div class="rp-block">
        <div class="rp-k">VEÍCULO / TIPO</div>
        <div><strong>${esc(d.veiculo.placa)}</strong> · ${eixos} eixos · ${esc(d.tipoTac)}</div>
      </div>
      <div class="rp-block">
        <div class="rp-k">ROTA & CARGA</div>
        <div>${esc(d.origem[0])}/${d.origem[1]} → ${esc(d.destino[0])}/${d.destino[1]} (${fmtNum(km)} km)</div>
        ${!isSimp ? `<div class="rp-sub">NCM ${d.ncmCarga || '1201'} · Piso mín. ANTT ${fmtBRL(piso)}</div>` : ''}
      </div>
      ${rpSep()}
      ${rpRow('Frete contratado', moneyStr(d.valor))}
      ${rpRow('Adiantamento', moneyStr(d.adiantamento || 0))}
      ${rpRow('Saldo a pagar', moneyStr(saldo))}
      ${rpRow('Vale-Pedágio Obrig.', moneyStr(d.pedagio || 0))}
      ${rpRow('IPEF / Pgto.', esc(d.pagamento))}
      ${rpRow('TOTAL DESEMBOLSO', fmtBRL(d.valor + (d.pedagio || 0)), 'rp-total')}`;
    footerNote = 'Res. ANTT 5.862/2019 · Lei 10.209';
    qrSeed = '';
  }

  const keyStr = d.type === 'ciot' ? docNumber(d) : fmtChave(d);
  const keyLabel = d.type === 'ciot' ? 'CÓDIGO CIOT' : d.type === 'nfse' ? 'CHAVE NACIONAL (50 DÍG.)' : 'CHAVE DE ACESSO (44 DÍG.)';

  return `
    ${banner}
    <div class="rp-head">
      <div class="rp-logo-name">${esc(EMPRESA.fantasia)}</div>
      <div class="rp-head-sub">${esc(EMPRESA.razao)}</div>
      <div class="rp-head-sub">CNPJ ${EMPRESA.cnpj} · IE ${EMPRESA.ie}</div>
      <div class="rp-head-sub">${esc(EMPRESA.cidade)}/${EMPRESA.uf}</div>
    </div>
    ${rpSep()}
    <div class="rp-row rp-doc-id"><span><strong>${D.aux} · ${docTitle(d)}</strong></span><b>SÉRIE ${d.serie || '1'}</b></div>
    <div class="rp-row rp-sub"><span>${fmtDate(d.emissao)} às ${fmtTime(d.emissao)}</span><b>${STATUS[d.status].label.toUpperCase()}</b></div>
    <div class="rp-mode-tag">${esc(M.tag)}</div>
    ${rpSep()}
    ${body}
    ${rpSep()}
    <div class="rp-key">
      <div class="rp-k">${keyLabel}</div>
      <div class="rp-key-val">${esc(keyStr)}</div>
      ${d.protocolo ? `<div class="rp-sub">Protocolo: ${esc(d.protocolo)}</div>` : ''}
    </div>
    <div class="rp-codes">
      ${qrSeed ? `<div class="rp-qr-wrap">${qrSvg(qrSeed, 54)}</div>` : ''}
      <div class="rp-bc-wrap">${rpBarcodeSvg(d.type === 'ciot' ? d.codigo : d.chave)}</div>
    </div>
    <div class="rp-foot">
      <div>${esc(footerNote)}</div>
      <div>Emitido por Nexo Fiscal · ${D.orgao}</div>
    </div>`;
}

function renderA4Preview(d) {
  const hom = App.ambiente === 'homologacao';
  const renderers = { nfe: renderDanfe, nfse: renderDanfse, cte: renderDacte, mdfe: renderDamdfe, ciot: renderExtratoCiot };
  return `<div class="paper-wrap"><div class="paper doc-a4">
    ${d.status === 'cancelada' ? '<div class="wm red">CANCELADO</div>' : hom ? '<div class="wm">SEM VALOR FISCAL</div>' : ''}
    ${renderers[d.type](d)}
  </div></div>`;
}

function openPreview(d, initialView = 'thermal') {
  const D = DOCS[d.type];
  let view = initialView === 'a4' ? 'a4' : 'thermal';
  let mode = 'comp';
  let state = 'ready'; // ready | printing | printed | torn
  let hasPrintedOnce = false;
  let timers = [];
  let cleanupDrag = null;
  let totalDisp = rpDisplayTotal(d);
  const clearAllTimers = () => { timers.forEach(t => clearTimeout(t)); timers = []; };

  const thermalStage = `
    <div class="rp-stage" data-rp-stage>
      <div class="rp-machine" data-rp-machine>
        <div class="rp-lcd">
          <div class="rp-lcd-l">
            <small data-rp-lcd-sub>${esc(D.aux)} · ${esc(D.sigla)}</small>
            <strong data-rp-lcd-total>${fmtBRL(totalDisp)}</strong>
          </div>
          <div class="rp-lcd-r">
            <span data-rp-status>Pronto</span>
            <i class="rp-led" data-rp-led aria-hidden="true"></i>
          </div>
        </div>

        <div class="rp-keys" role="radiogroup" aria-label="Modo de emissão">
          ${RP_MODES.map(m => `<button type="button" role="radio" aria-checked="${m.id === mode}" class="rp-keycap ${m.id === mode ? 'is-on' : ''}" data-rp-mode="${m.id}">${m.label}</button>`).join('')}
        </div>

        <button type="button" class="rp-btn" data-rp-action>Imprimir ${esc(D.aux)}</button>

        <div class="rp-slot" aria-hidden="true">
          <div class="rp-stub" data-rp-stub></div>
        </div>
      </div>

      <div class="rp-paper-zone">
        <div class="rp-slot-shadow" data-rp-shadow aria-hidden="true"></div>
        <div class="rp-paper-window" data-rp-window>
          <div class="rp-paper" data-rp-paper>
            ${renderThermalReceipt(d, mode)}
          </div>
        </div>
      </div>

      <p class="rp-hint" data-rp-hint>Aguardando impressão…</p>
    </div>`;

  const body = `
    <div class="pv-switch-bar">
      <div class="seg" role="tablist" aria-label="Formato de impressão" data-pv-switch>
        <button type="button" role="tab" aria-selected="${view === 'thermal'}" class="${view === 'thermal' ? 'active' : ''}" data-pv="thermal">${icon('printer', 14)}Térmica (80mm)</button>
        <button type="button" role="tab" aria-selected="${view === 'a4'}" class="${view === 'a4' ? 'active' : ''}" data-pv="a4">${icon('fileText', 14)}Folha A4 (${esc(D.aux)})</button>
      </div>
    </div>
    <div class="pv-pane" data-pv-pane="thermal" ${view === 'a4' ? 'hidden' : ''}>${thermalStage}</div>
    <div class="pv-pane" data-pv-pane="a4" ${view === 'thermal' ? 'hidden' : ''}>${renderA4Preview(d)}</div>`;

  const subtitleFor = v => v === 'a4'
    ? `Padrão oficial ${D.modelo} · Pré-visualização de impressão A4`
    : `Impressora térmica fiscal · ${D.modelo}`;

  Modal.open({
    title: `${D.aux} · ${docTitle(d)}`,
    subtitle: subtitleFor(view),
    icon: 'printer',
    size: view === 'a4' ? 'xl pv-modal is-a4' : 'rp-modal pv-modal',
    body,
    accent: D.color,
    actions: [
      { label: 'Fechar' },
      { label: 'Baixar PDF', icon: 'download', onClick: () => { toast({ title: 'PDF gerado', msg: `${D.aux}_${docNumber(d)}${view === 'a4' ? '_A4' : '_termica'}.pdf` }); return false; } },
      { label: 'Enviar para impressora', kind: 'primary', icon: 'printer', onClick: () => { toast({ title: 'Enviado para impressão', msg: view === 'a4' ? `${D.aux} A4 · Impressora padrão · Expedição 01` : 'Impressora térmica 80mm · Expedição 01' }); return false; } }
    ],
    onMount(m) {
      const pvBtns = $$('[data-pv-switch] [data-pv]', m);
      const paneThermal = $('[data-pv-pane="thermal"]', m);
      const paneA4 = $('[data-pv-pane="a4"]', m);
      const subtitleEl = $('.modal-titles p', m);
      const modalBody = $('.modal-body', m);

      const machine = $('[data-rp-machine]', m);
      const statusEl = $('[data-rp-status]', m);
      const ledEl = $('[data-rp-led]', m);
      const subEl = $('[data-rp-lcd-sub]', m);
      const btnEl = $('[data-rp-action]', m);
      const keys = $$('[data-rp-mode]', m);
      const stubEl = $('[data-rp-stub]', m);
      const shadowEl = $('[data-rp-shadow]', m);
      const winEl = $('[data-rp-window]', m);
      const paperEl = $('[data-rp-paper]', m);
      const hintEl = $('[data-rp-hint]', m);

      const syncUI = () => {
        const modeInfo = RP_MODES.find(x => x.id === mode) || RP_MODES[3];
        subEl.textContent = `${D.aux} · ${modeInfo.label}`;
        machine.dataset.state = state;
        paperEl.dataset.state = state;
        stubEl.classList.toggle('show', state === 'torn');
        shadowEl.classList.toggle('show', state === 'printing' || state === 'printed');
        keys.forEach(k => {
          const on = k.dataset.rpMode === mode;
          k.classList.toggle('is-on', on);
          k.setAttribute('aria-checked', String(on));
          k.disabled = state !== 'ready';
        });
        if (state === 'ready') {
          statusEl.textContent = 'Pronto';
          ledEl.className = 'rp-led';
          btnEl.textContent = `Imprimir ${D.aux}`;
          btnEl.disabled = false;
          hintEl.textContent = 'Escolha a via acima e clique em imprimir.';
        } else if (state === 'printing') {
          statusEl.textContent = 'Imprimindo';
          ledEl.className = 'rp-led is-busy';
          btnEl.textContent = 'Imprimindo…';
          btnEl.disabled = true;
          hintEl.textContent = 'Alimentando papel térmico linha a linha…';
        } else if (state === 'printed') {
          statusEl.textContent = 'Puxe p/ destacar';
          ledEl.className = 'rp-led';
          btnEl.textContent = 'Destacar via';
          btnEl.disabled = false;
          hintEl.textContent = 'Arraste o comprovante para baixo ou clique em “Destacar via”.';
        } else {
          statusEl.textContent = 'Destacado';
          ledEl.className = 'rp-led';
          btnEl.textContent = 'Nova impressão';
          btnEl.disabled = false;
          hintEl.textContent = 'Comprovante destacado! Clique em “Nova impressão” para trocar a via.';
        }
      };

      const startPrint = () => {
        if (state === 'printing') return;
        clearAllTimers();
        state = 'printing';
        paperEl.innerHTML = renderThermalReceipt(d, mode);
        paperEl.classList.remove('is-torn', 'is-resetting', 'is-dragging');
        paperEl.style.transition = 'none';
        paperEl.style.transform = 'translate3d(0, -100%, 0)';
        paperEl.style.opacity = '1';
        winEl.classList.remove('is-open');
        // Medir altura real após render
        void paperEl.offsetHeight;
        syncUI();

        const steps = 22;
        const stepMs = 115;
        for (let i = 1; i <= steps; i++) {
          timers.push(setTimeout(() => {
            const p = i / steps;
            const y = (-100 + p * 100).toFixed(2);
            paperEl.style.transition = `transform ${stepMs - 15}ms cubic-bezier(.22,1,.36,1)`;
            paperEl.style.transform = `translate3d(0, ${y}%, 0)`;
            machine.classList.remove('is-jiggle');
            void machine.offsetWidth;
            machine.classList.add('is-jiggle');
            if (i === steps) {
              timers.push(setTimeout(() => {
                machine.classList.remove('is-jiggle');
                state = 'printed';
                paperEl.style.transition = '';
                paperEl.style.transform = 'translate3d(0, 0, 0)';
                syncUI();
              }, 140));
            }
          }, i * stepMs));
        }
      };

      const tearOff = () => {
        if (state !== 'printed') return;
        clearAllTimers();
        state = 'torn';
        winEl.classList.add('is-open');
        paperEl.classList.remove('is-dragging');
        paperEl.classList.add('is-torn');
        paperEl.style.transition = 'transform .42s cubic-bezier(.16,1,.3,1)';
        paperEl.style.transform = 'translate3d(0, 34px, 0) rotate(-2.1deg)';
        syncUI();
      };

      const resetPrinter = () => {
        clearAllTimers();
        state = 'ready';
        paperEl.classList.add('is-resetting');
        paperEl.classList.remove('is-torn', 'is-dragging');
        paperEl.style.transition = 'transform .26s ease, opacity .24s ease';
        paperEl.style.transform = 'translate3d(0, 48px, 0) rotate(-3deg)';
        paperEl.style.opacity = '0';
        stubEl.classList.remove('show');
        syncUI();
        timers.push(setTimeout(() => {
          winEl.classList.remove('is-open');
          paperEl.style.transition = 'none';
          paperEl.style.transform = 'translate3d(0, -100%, 0)';
          paperEl.style.opacity = '1';
          paperEl.classList.remove('is-resetting');
        }, 260));
      };

      keys.forEach(k => k.onclick = () => {
        if (state !== 'ready') return;
        mode = k.dataset.rpMode;
        syncUI();
      });

      btnEl.onclick = () => {
        if (state === 'ready') startPrint();
        else if (state === 'printed') tearOff();
        else if (state === 'torn') resetPrinter();
      };

      // Arrastar papel térmico para destacar
      let dragging = false, startX = 0, startY = 0;
      const onDown = e => {
        if (state !== 'printed') return;
        dragging = true;
        startX = e.clientX;
        startY = e.clientY;
        paperEl.classList.add('is-dragging');
        paperEl.style.transition = 'none';
        try { paperEl.setPointerCapture(e.pointerId); } catch {}
      };
      const onMove = e => {
        if (!dragging || state !== 'printed') return;
        const dx = e.clientX - startX;
        const dy = Math.max(0, e.clientY - startY);
        if (dy >= 72) {
          dragging = false;
          tearOff();
          return;
        }
        const ex = dx * 0.14;
        const ey = dy * 0.36;
        const rot = Math.max(-5, Math.min(5, -dx * 0.04));
        paperEl.style.transform = `translate3d(${ex.toFixed(1)}px, ${ey.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      };
      const onUp = () => {
        if (!dragging) return;
        dragging = false;
        paperEl.classList.remove('is-dragging');
        if (state === 'printed') {
          paperEl.style.transition = 'transform .32s cubic-bezier(.16,1,.3,1)';
          paperEl.style.transform = 'translate3d(0, 0, 0)';
        }
      };
      paperEl.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      cleanupDrag = () => {
        paperEl.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      const switchView = next => {
        if (next === view) return;
        if (view === 'thermal' && state === 'printing') {
          clearAllTimers();
          machine.classList.remove('is-jiggle');
          state = 'printed';
          paperEl.style.transition = '';
          paperEl.style.transform = 'translate3d(0, 0, 0)';
          syncUI();
        }
        view = next;
        pvBtns.forEach(b => {
          const on = b.dataset.pv === view;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        });
        paneThermal.hidden = view !== 'thermal';
        paneA4.hidden = view !== 'a4';
        m.classList.toggle('xl', view === 'a4');
        m.classList.toggle('is-a4', view === 'a4');
        m.classList.toggle('rp-modal', view === 'thermal');
        if (subtitleEl) subtitleEl.textContent = subtitleFor(view);
        if (modalBody) modalBody.scrollTop = 0;
        if (view === 'thermal' && !hasPrintedOnce) {
          hasPrintedOnce = true;
          timers.push(setTimeout(startPrint, 180));
        }
      };

      pvBtns.forEach(b => b.onclick = () => switchView(b.dataset.pv));

      syncUI();
      if (view === 'thermal') {
        hasPrintedOnce = true;
        timers.push(setTimeout(startPrint, 240));
      }
    },
    onClose() {
      clearAllTimers();
      if (cleanupDrag) cleanupDrag();
    }
  });
}
