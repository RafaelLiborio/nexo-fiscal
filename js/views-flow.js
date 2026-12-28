/* ==========================================================
   Nexo Fiscal · Fluxo fiscal interativo
   Demonstração visual do encadeamento NF-e → CT-e → CIOT → MDF-e e NFS-e
   ========================================================== */
const FLOW_SCENARIOS = {
  carga: {
    id: 'carga',
    label: 'Carga com TAC (completo)',
    title: 'Operação completa de transporte interestadual',
    desc: 'Acompanha a venda da mercadoria desde o faturamento até o encerramento do manifesto e a liberação do frete ao transportador autônomo.',
    meta: ['Campinas/SP → Rio Verde/GO', '44 t · Soja em grãos', 'TAC-Agregado · Rodotrem'],
    steps: [
      {
        id: 'nfe', type: 'nfe', step: 1, lane: 'main',
        short: 'Faturamento',
        papel: 'Origina a operação comercial e gera a chave de acesso da mercadoria.',
        momento: 'Antes do embarque da carga',
        links: ['Fornece chave de 44 dígitos para o CT-e', 'Informa NCM, peso bruto e valor da mercadoria']
      },
      {
        id: 'cte', type: 'cte', step: 2, lane: 'main',
        short: 'Transporte',
        papel: 'Documenta a prestação do serviço de frete entre remetente e destinatário.',
        momento: 'Após receber as chaves das NF-e',
        links: ['Vincula uma ou mais NF-e transportadas', 'Define tomador, rota, frete peso e ICMS do frete']
      },
      {
        id: 'ciot', type: 'ciot', step: 3, lane: 'main',
        short: 'Contratação TAC',
        papel: 'Registra a contratação do transportador autônomo na ANTT e formaliza adiantamento e saldo.',
        momento: 'Antes da saída do veículo (obrigatório para TAC)',
        links: ['Referenciado no MDF-e (infCIOT)', 'RNTRC 8 dígitos, Piso Mínimo e Vale-Pedágio separado (Lei 10.209)']
      },
      {
        id: 'mdfe', type: 'mdfe', step: 4, lane: 'main',
        short: 'Manifesto de carga',
        papel: 'Agrupa todos os CT-e e NF-e no veículo e condutor durante o trajeto rodoviário.',
        momento: 'Na saída do veículo — encerrar após entrega',
        links: ['Reúne chaves de CT-e, tara, tpRod, tpCar e condutor', 'UFPer lista somente UFs intermediárias (Rej. 663)']
      },
      {
        id: 'nfse', type: 'nfse', step: 5, lane: 'side',
        short: 'Serviço acessório',
        papel: 'Cobra serviços municipais complementares (armazenagem, carga, descarga ou estadia).',
        momento: 'Em paralelo ou ao concluir o serviço no terminal',
        links: ['Padrão Nacional DPS v1.00: cTribNac (6 díg.) e NBS (9 díg.)', 'Independente do fluxo estadual SEFAZ']
      }
    ]
  },
  propria: {
    id: 'propria',
    label: 'Frota própria',
    title: 'Transferência ou venda com frota própria',
    desc: 'Quando o transporte é realizado pelo próprio emitente da mercadoria, não há emissão de CT-e nem contratação de TAC (CIOT).',
    meta: ['Campinas/SP → Cascavel/PR', '27 t · Carga geral', 'Frota própria · Carreta sider'],
    steps: [
      {
        id: 'nfe', type: 'nfe', step: 1, lane: 'main',
        short: 'Emissão da mercadoria',
        papel: 'Emite a NF-e de venda ou transferência entre filiais indicando transporte próprio (CIF).',
        momento: 'Antes da saída do pátio',
        links: ['Registra placa do veículo próprio', 'Base documental para o MDF-e']
      },
      {
        id: 'mdfe', type: 'mdfe', step: 2, lane: 'main',
        short: 'Manifesto rodoviário',
        papel: 'Obrigatório no transporte interestadual de carga própria vinculando a(s) NF-e.',
        momento: 'Antes do início do trânsito',
        links: ['Vincula diretamente as chaves das NF-e', 'Exige encerramento ao chegar no destino']
      },
      {
        id: 'end', type: 'mdfe', step: 3, lane: 'main', isAction: true,
        badge: 'Encerramento',
        short: 'Baixa do manifesto',
        papel: 'Registra oficialmente a chegada da carga no município de destino, liberando a placa.',
        momento: 'Logo após o descarregamento',
        links: ['Evita rejeição 611 nas próximas emissões', 'Histórico auditável na linha do tempo']
      }
    ]
  },
  servicos: {
    id: 'servicos',
    label: 'Serviços logísticos',
    title: 'Operação de armazenagem e movimentação',
    desc: 'Fluxo focado em prestação de serviços sujeitos ao ISS no Padrão Nacional de NFS-e.',
    meta: ['Paranaguá/PR · Terminal', 'Armazenagem e descarga', 'ISS 5% · Padrão Nacional'],
    steps: [
      {
        id: 'nfse', type: 'nfse', step: 1, lane: 'main',
        short: 'Faturamento de serviço',
        papel: 'Formaliza a prestação de armazenagem, estiva ou consultoria logística no Ambiente Nacional.',
        momento: 'Na conclusão da medição ou fechamento mensal',
        links: ['Enquadramento na lista LC 116/2003', 'Cálculo automático de ISS e retenções']
      },
      {
        id: 'nfe', type: 'nfe', step: 2, lane: 'main',
        short: 'Retorno de mercadoria',
        papel: 'Quando há devolução simbólica ou física de lote armazenado, emite-se NF-e de retorno.',
        momento: 'Ao liberar a carga do armazém',
        links: ['CFOP 5906/6906 ou remessa de saída', 'Referencia a nota de entrada em armazenagem']
      },
      {
        id: 'cte', type: 'cte', step: 3, lane: 'main',
        short: 'Coleta / entrega',
        papel: 'Caso o terminal também execute o trecho rodoviário intermunicipal, gera o CT-e correspondente.',
        momento: 'No despacho do lote ao cliente final',
        links: ['Vincula a NF-e de saída/retorno', 'Finaliza a cadeia documental integrada']
      }
    ]
  }
};

let _flowTimers = [];
let _flowRun = 0;
function clearFlowTimers() {
  _flowRun++;
  _flowTimers.forEach(t => clearTimeout(t));
  _flowTimers = [];
  if (Views._flow) Views._flow.running = false;
}

Views.flow = function (root, keepSim) {
  if (!keepSim) clearFlowTimers();
  const st = Views._flow || (Views._flow = { scenario: 'carga', selected: 'nfe', simState: {}, running: false, logs: [] });
  const sc = FLOW_SCENARIOS[st.scenario] || FLOW_SCENARIOS.carga;
  if (!sc.steps.some(x => x.id === st.selected)) st.selected = sc.steps[0].id;

  const sampleDocs = {
    nfe: DB.nfe.find(d => d.status === 'autorizada') || DB.nfe[0],
    nfse: DB.nfse.find(d => d.status === 'autorizada') || DB.nfse[0],
    cte: DB.cte.find(d => d.status === 'autorizada') || DB.cte[0],
    mdfe: DB.mdfe.find(d => d.status === 'autorizada') || DB.mdfe[0],
    ciot: DB.ciot.find(d => d.status === 'autorizada') || DB.ciot[0]
  };

  App.onDataChange = () => Views.flow(root);

  const mainSteps = sc.steps.filter(s => s.lane !== 'side');
  const sideSteps = sc.steps.filter(s => s.lane === 'side');

  const nodeState = id => st.simState[id] || 'idle';
  const nodeStateLabel = (node, s) => {
    if (s === 'run') return 'Transmitindo…';
    if (s === 'done') return node.isAction ? 'Encerrado' : node.type === 'ciot' ? 'Ativo' : 'Autorizado';
    return node.isAction ? 'Aguardando chegada' : 'Pronto para fluxo';
  };

  const renderNode = node => {
    const D = DOCS[node.type];
    const doc = sampleDocs[node.type];
    const ns = nodeState(node.id);
    const active = st.selected === node.id;
    return `<button type="button" class="flow-node ${active ? 'selected' : ''} st-${ns}" data-node="${node.id}" style="--accent:${D.color}">
      <div class="fn-top">
        <span class="fn-ic">${icon(node.isAction ? 'flag' : D.icon, 20)}</span>
        <div class="fn-step">Etapa ${node.step}</div>
        <span class="fn-state st-${ns}">${ns === 'run' ? '<span class="spin sm"></span>' : ns === 'done' ? icon('checkCircle', 14) : icon('clock', 13)}${nodeStateLabel(node, ns)}</span>
      </div>
      <div class="fn-title">
        <strong>${node.badge || D.sigla}</strong>
        <small>${esc(node.short)}</small>
      </div>
      <div class="fn-org">${icon('server', 12)}${D.orgao}</div>
      <div class="fn-doc">
        <span>${node.isAction ? 'Protocolo baixa' : docNumber(doc)}</span>
        <strong>${node.isAction ? 'Em destino' : fmtBRL(doc.valor)}</strong>
      </div>
    </button>`;
  };

  const doneCount = sc.steps.filter(s => nodeState(s.id) === 'done').length;
  const pct = Math.round(doneCount / sc.steps.length * 100);
  const selNode = sc.steps.find(s => s.id === st.selected) || sc.steps[0];
  const selD = DOCS[selNode.type];
  const selDoc = sampleDocs[selNode.type];

  root.innerHTML = `
  <div class="page-head">
    <div>
      <div class="eyebrow">${icon('flow', 14)}Mapa visual de operações</div>
      <h1>Fluxo fiscal integrado</h1>
      <p class="sub">Demonstração interativa de como NF-e, NFS-e, CT-e, MDF-e e CIOT se conectam em uma operação real.</p>
    </div>
    <div class="head-actions">
      ${UI.seg({ field: 'scenario', value: st.scenario, options: Object.values(FLOW_SCENARIOS).map(x => ({ value: x.id, label: x.label })) })}
    </div>
  </div>

  <section class="card flow-hero">
    <div class="fh-info">
      <div class="fh-badges">${sc.meta.map(m => `<span class="pill neutral">${esc(m)}</span>`).join('')}</div>
      <h2>${esc(sc.title)}</h2>
      <p>${esc(sc.desc)}</p>
    </div>
    <div class="fh-actions">
      <button type="button" class="btn ghost" id="btnResetFlow" ${st.running ? 'disabled' : ''}>${icon('rotate', 16)}Reiniciar</button>
      <button type="button" class="btn primary" id="btnSimFlow" ${st.running ? 'disabled' : ''}>${st.running ? '<span class="spin"></span>Simulando…' : `${icon('play', 16)}Simular fluxo`}</button>
    </div>
    <div class="fh-prog">
      <div class="fh-prog-meta"><span>Progresso da cadeia documental</span><strong>${doneCount}/${sc.steps.length} etapas · ${pct}%</strong></div>
      <div class="fh-bar"><i style="width:${pct}%"></i></div>
    </div>
  </section>

  <div class="flow-layout">
    <div class="card flow-canvas-card">
      <div class="card-head">
        <div><h3>Cadeia de documentos</h3><p>Clique em qualquer etapa para inspecionar vínculos, órgão autorizador e ações</p></div>
        <div class="flow-legend"><span><i class="l-idle"></i>Aguardando</span><span><i class="l-run"></i>Transmitindo</span><span><i class="l-done"></i>Concluído</span></div>
      </div>

      <div class="flow-canvas">
        <div class="flow-track">
          ${mainSteps.map((node, i) => {
            const connDone = nodeState(node.id) === 'done';
            const connRun = mainSteps[i + 1] && nodeState(mainSteps[i + 1].id) === 'run';
            return renderNode(node) + (i < mainSteps.length - 1 ? `<div class="flow-conn ${connDone ? 'done' : ''} ${connRun ? 'run' : ''}"><i></i>${icon('chevRight', 16)}</div>` : '');
          }).join('')}
        </div>

        ${sideSteps.length ? `
        <div class="flow-branch">
          <div class="branch-line"><span>Ramo paralelo · Tributação municipal (ISS)</span></div>
          <div class="flow-side">${sideSteps.map(renderNode).join('')}</div>
        </div>` : ''}
      </div>

      <div class="flow-feed">
        <div class="ff-head">${icon('activity', 15)}<strong>Log de demonstração</strong>${st.logs.length ? `<span class="pill info">${st.logs.length} evento(s)</span>` : '<span class="muted">Clique em “Simular fluxo” para acompanhar a transmissão em sequência</span>'}</div>
        ${st.logs.length ? `<div class="ff-list">${st.logs.slice().reverse().map(l => `<div class="ff-item tone-${l.tone}" style="--accent:${l.color}"><span class="ff-dot">${icon(l.icon, 13)}</span><div><strong>${esc(l.title)}</strong><span>${esc(l.desc)}</span></div><time>${l.time}</time></div>`).join('')}</div>` : ''}
      </div>
    </div>

    <aside class="card flow-inspector" style="--accent:${selD.color}">
      <div class="fi-head">
        <div class="doc-badge">${icon(selNode.isAction ? 'flag' : selD.icon, 22)}</div>
        <div><div class="eyebrow">Etapa ${selNode.step} · ${selD.modelo}</div><h3>${selNode.badge || selD.sigla}</h3><small>${selD.nome}</small></div>
      </div>

      <div class="fi-sec">
        <label>Papel no fluxo</label>
        <p>${esc(selNode.papel)}</p>
      </div>

      <div class="fi-grid">
        <div class="info"><small>Órgão autorizador</small><strong>${selD.orgao}</strong></div>
        <div class="info"><small>Momento ideal</small><strong>${esc(selNode.momento)}</strong></div>
      </div>

      <div class="fi-sec">
        <label>Dependências e vínculos</label>
        <ul class="fi-links">${selNode.links.map(lk => `<li>${icon('checkCircle', 14)}<span>${esc(lk)}</span></li>`).join('')}</ul>
      </div>

      <div class="fi-doc">
        <div class="fi-doc-top"><span>Documento de exemplo</span>${chip(selDoc.type, selDoc.status)}</div>
        <strong>${docTitle(selDoc)}</strong>
        <small>${esc(partyName(selDoc))}</small>
        <div class="fi-doc-val">${fmtBRL(selDoc.valor)}</div>
        <div class="fi-actions">
          <button type="button" class="btn soft sm" id="fiView">${icon('eye', 15)}Ver detalhes</button>
          <button type="button" class="btn ghost sm" id="fiAux">${icon('printer', 15)}${selD.aux}</button>
        </div>
      </div>

      <div class="fi-cta">
        <a class="btn primary accent block" href="#/emitir/${selNode.type}">${icon('plus', 16)}Emitir ${selD.sigla} agora</a>
        <a class="btn ghost block" href="#/docs/${selNode.type}">${icon('fileText', 15)}Abrir listagem de ${selD.sigla}</a>
      </div>
    </aside>
  </div>

  <section class="card flow-matrix">
    <div class="card-head"><div><h3>Resumo dos 5 documentos fiscais</h3><p>Referência rápida de órgão, finalidade e documento auxiliar</p></div></div>
    <div class="table-scroll">
      <table class="tbl compact">
        <thead><tr><th>Documento</th><th>Finalidade</th><th>Órgão</th><th>Auxiliar</th><th class="num">Total na base</th><th class="w-act"></th></tr></thead>
        <tbody>
          ${Object.values(DOCS).map(D => `<tr class="matrix-row" data-go="#/docs/${D.key}">
            <td>${typeChip(D.key)}</td>
            <td><div class="cell-2"><span>${D.nome}</span><small>${D.curto}</small></div></td>
            <td><span class="muted">${D.orgao}</span></td>
            <td><span class="pill neutral">${D.aux}</span></td>
            <td class="num"><strong class="money">${fmtNum(DB[D.key].length)}</strong></td>
            <td class="w-act"><a class="btn ghost sm" href="#/emitir/${D.key}" data-stop>${icon('plus', 14)}Emitir</a></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>`;

  /* ---- eventos ---- */
  root.querySelector('[data-seg]').addEventListener('ui-seg', e => {
    clearFlowTimers();
    st.scenario = e.detail.value;
    st.selected = FLOW_SCENARIOS[st.scenario].steps[0].id;
    st.simState = {};
    st.running = false;
    st.logs = [];
    Views.flow(root);
  });

  root.onclick = e => {
    if (e.target.closest('[data-stop]')) return;
    const nd = e.target.closest('[data-node]');
    if (nd) { st.selected = nd.dataset.node; Views.flow(root); return; }
    const mr = e.target.closest('[data-go]');
    if (mr) { location.hash = mr.dataset.go; }
  };

  $('#fiView', root).onclick = () => openDoc(selDoc);
  $('#fiAux', root).onclick = () => openPreview(selDoc);

  $('#btnResetFlow', root).onclick = () => {
    clearFlowTimers();
    st.simState = {};
    st.running = false;
    st.logs = [];
    Views.flow(root);
    toast({ title: 'Fluxo reiniciado', msg: 'Pronto para nova demonstração', tone: 'info', duration: 2200 });
  };

  $('#btnSimFlow', root).onclick = () => {
    if (st.running) return;
    clearFlowTimers();
    const runId = ++_flowRun;
    st.simState = {};
    st.logs = [];
    st.running = true;
    const seq = sc.steps.slice();

    const stepAt = i => {
      if (runId !== _flowRun || App.route.name !== 'flow') return;
      if (i >= seq.length) {
        st.running = false;
        Views.flow(root, true);
        toast({ title: 'Fluxo fiscal concluído', msg: `${seq.length} etapas executadas e integradas com sucesso` });
        return;
      }
      const node = seq[i];
      const D = DOCS[node.type];
      st.selected = node.id;
      st.simState[node.id] = 'run';
      st.logs.push({
        icon: 'send', tone: 'info', color: D.color, time: fmtTime(new Date()),
        title: `Transmitindo ${node.badge || D.sigla}`,
        desc: `Enviando para ${D.orgao} com assinatura digital ${CERT.tipo}`
      });
      Views.flow(root, true);

      const t1 = setTimeout(() => {
        if (runId !== _flowRun || App.route.name !== 'flow') return;
        st.simState[node.id] = 'done';
        st.logs.push({
          icon: 'checkCircle', tone: 'success', color: D.color, time: fmtTime(new Date()),
          title: `${node.badge || D.sigla} ${node.isAction ? 'concluído' : 'autorizado'}`,
          desc: `Protocolo ${digits(15)} registrado e vinculado à operação`
        });
        Views.flow(root, true);
        const t2 = setTimeout(() => stepAt(i + 1), 360);
        _flowTimers.push(t2);
      }, 950);
      _flowTimers.push(t1);
    };

    stepAt(0);
  };
};
