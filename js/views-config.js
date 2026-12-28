/* ==========================================================
   Nexo Fiscal · Configurações fiscais
   ========================================================== */
const SERIES_CFG = [
  { type: 'nfe', serie: '1', prox: () => Math.max(...DB.nfe.map(x => x.numero)) + 1, obs: 'Emissão normal · Matriz Campinas/SP' },
  { type: 'nfse', serie: '1', prox: () => Math.max(...DB.nfse.map(x => x.numero)) + 1, obs: 'Padrão Nacional · série DPS numérica' },
  { type: 'cte', serie: '1', prox: () => Math.max(...DB.cte.map(x => x.numero)) + 1, obs: 'Modal rodoviário · SEFAZ-SP (síncrono)' },
  { type: 'mdfe', serie: '1', prox: () => Math.max(...DB.mdfe.map(x => x.numero)) + 1, obs: 'Unidade de carga · SVRS' },
  { type: 'ciot', serie: '—', prox: () => 'Gerado pela ANTT', obs: 'Código de 12 dígitos + verificador' }
];

Views.config = function (root) {
  const st = Views._cfg || (Views._cfg = {
    tab: 'empresa',
    regime: EMPRESA.crt,
    ipef: 'Repom',
    autoCont: true,
    autoEnc: false,
    autoMail: true,
    autoXml: true,
    webhookUrl: 'https://api.horizontelogistica.com.br/webhooks/fiscal',
    webhookKey: 'nxf_live_98c4a12e7b3d4f0192e5'
  });
  App.onDataChange = null;

  const certDays = Math.ceil((CERT.validade - TODAY) / DAY);
  const certPct = Math.max(0, Math.min(100, certDays / 365 * 100));

  const renderTab = () => {
    if (st.tab === 'empresa') {
      const emp = EMPRESAS[App.empresa] || EMPRESA;
      if (st.tab === 'aparencia') {
      return `<div class="cfg-grid">
        <section class="card span-5">
          <div class="card-head"><div><h3>Modo de exibição</h3><p>Alterne entre tema claro e escuro instantaneamente</p></div></div>
          <div class="cfg-block">
            <div class="env-row flat">
              <div>
                <strong>Tema atual: ${App.theme === 'dark' ? 'Escuro' : 'Claro'}</strong>
                <p class="muted">As cores e o contraste são ajustados em todas as telas.</p>
              </div>
              ${UI.seg({ field: 'cfgTheme', value: App.theme, options: [{ value: 'light', label: 'Claro', icon: 'sun' }, { value: 'dark', label: 'Escuro', icon: 'moon' }] })}
            </div>
          </div>
        </section>

        <section class="card span-7">
          <div class="card-head"><div><h3>Paleta de cores</h3><p>Escolha o visual inspirado no sistema Corbel</p></div></div>
          <div class="pal-picker">
            ${PALETTES.map(p => `
              <button type="button" class="pal-card ${App.palette === p.id ? 'active' : ''}" data-pal="${p.id}">
                <span class="pal-swatch">
                  ${p.swatches.map(c => `<i style="background:${c}"></i>`).join('')}
                </span>
                <span class="pal-meta">
                  <strong>${esc(p.label)}</strong>
                  <small>${esc(p.hint)}</small>
                </span>
                ${App.palette === p.id ? `<span class="pal-chk">${icon('check', 13)}</span>` : ''}
              </button>`).join('')}
          </div>
        </section>
      </div>`;
    }

    return `<div class="cfg-grid">
        <section class="card span-8">
          <div class="card-head"><div><h3>Dados do emitente</h3><p>Informações utilizadas na assinatura e impressão de todos os documentos auxiliares</p></div></div>
          <div class="fgrid">
            <div class="field span-8"><label>Razão social</label><div class="input"><input id="cfgRazao" value="${esc(EMPRESA.razao)}" spellcheck="false"></div></div>
            <div class="field span-4"><label>Nome fantasia</label><div class="input"><input id="cfgFantasia" value="${esc(emp.fantasia || EMPRESA.fantasia)}" spellcheck="false"></div></div>
            <div class="field span-4"><label>CNPJ</label><div class="input"><input value="${esc(emp.cnpj || EMPRESA.cnpj)}" readonly></div></div>
            <div class="field span-4"><label>Inscrição Estadual (IE)</label><div class="input"><input value="${esc(EMPRESA.ie)}" spellcheck="false"></div></div>
            <div class="field span-4"><label>Inscrição Municipal (IM)</label><div class="input"><input id="cfgIm" value="${esc(EMPRESA.im)}" spellcheck="false"></div></div>
            <div class="field span-4"><label>RNTRC (8 dígitos · ANTT)</label><div class="input"><input id="cfgRntrc" value="${esc(EMPRESA.rntrc)}" maxlength="8" spellcheck="false"></div></div>
            <div class="field span-4"><label>Código IBGE do município</label><div class="input"><input value="${esc(emp.ibge || EMPRESA.ibge)}" readonly></div></div>
            <div class="field span-4"><label>Regime tributário (CRT)</label><div id="cfgRegime"></div></div>
            <div class="field span-4"><label>Cidade / UF</label><div class="input has-ic">${icon('mapPin', 16)}<input value="${esc((emp.cidade || EMPRESA.cidade) + '/' + (emp.uf || EMPRESA.uf))}" spellcheck="false"></div></div>
            <div class="field span-12"><label>Endereço completo</label><div class="input"><input value="${esc(EMPRESA.end)}" spellcheck="false"></div></div>
          </div>
          <div class="cfg-actions">
            <button type="button" class="btn primary" id="cfgSaveEmp">${icon('save', 16)}Salvar alterações</button>
          </div>
        </section>

        <section class="card span-4">
          <div class="card-head"><div><h3>Matriz e filiais</h3><p>Selecione a unidade ativa</p></div></div>
          <div class="branch-list">
            ${EMPRESAS.map((e, i) => `<button type="button" class="branch-card ${App.empresa === i ? 'active' : ''}" data-emp="${i}">
              <span class="bc-ic">${icon('building', 18)}</span>
              <div><strong>${esc(e.fantasia)}</strong><small>${esc(e.cnpj)} · ${esc(e.cidade)}/${esc(e.uf)}</small></div>
              ${App.empresa === i ? `<span class="bc-chk">${icon('check', 14)}</span>` : ''}
            </button>`).join('')}
          </div>
        </section>
      </div>`;
    }

    if (st.tab === 'certificado') {
      if (st.tab === 'aparencia') {
      return `<div class="cfg-grid">
        <section class="card span-5">
          <div class="card-head"><div><h3>Modo de exibição</h3><p>Alterne entre tema claro e escuro instantaneamente</p></div></div>
          <div class="cfg-block">
            <div class="env-row flat">
              <div>
                <strong>Tema atual: ${App.theme === 'dark' ? 'Escuro' : 'Claro'}</strong>
                <p class="muted">As cores e o contraste são ajustados em todas as telas.</p>
              </div>
              ${UI.seg({ field: 'cfgTheme', value: App.theme, options: [{ value: 'light', label: 'Claro', icon: 'sun' }, { value: 'dark', label: 'Escuro', icon: 'moon' }] })}
            </div>
          </div>
        </section>

        <section class="card span-7">
          <div class="card-head"><div><h3>Paleta de cores</h3><p>Escolha o visual inspirado no sistema Corbel</p></div></div>
          <div class="pal-picker">
            ${PALETTES.map(p => `
              <button type="button" class="pal-card ${App.palette === p.id ? 'active' : ''}" data-pal="${p.id}">
                <span class="pal-swatch">
                  ${p.swatches.map(c => `<i style="background:${c}"></i>`).join('')}
                </span>
                <span class="pal-meta">
                  <strong>${esc(p.label)}</strong>
                  <small>${esc(p.hint)}</small>
                </span>
                ${App.palette === p.id ? `<span class="pal-chk">${icon('check', 13)}</span>` : ''}
              </button>`).join('')}
          </div>
        </section>
      </div>`;
    }

    return `<div class="cfg-grid">
        <section class="card span-7">
          <div class="card-head">
            <div><h3>Certificado digital A1</h3><p>Arquivo criptográfico para assinatura de NF-e, NFS-e, CT-e e MDF-e</p></div>
            <span class="pill ${certDays < 90 ? 'warning' : 'success'}">${certDays < 90 ? 'Renovar em breve' : 'Ativo e válido'}</span>
          </div>
          <div class="cert-body lg">
            <div class="ring" style="--p:${certPct}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" class="ring-v" style="stroke-dasharray:${(certPct / 100 * 326.7).toFixed(1)} 326.7"/></svg><div><strong>${certDays}</strong><small>dias restantes</small></div></div>
            <div class="cert-info">
              <div><small>Titular</small><span>${esc(CERT.titular)}</span></div>
              <div><small>Autoridade certificadora</small><span>${esc(CERT.emissor)}</span></div>
              <div><small>Vigência</small><span>${fmtDate(CERT.inicio)} até ${fmtDate(CERT.validade)}</span></div>
              <div><small>Número de série</small><span class="mono">${CERT.serie}</span></div>
            </div>
          </div>
          <div class="cfg-actions">
            <button type="button" class="btn soft" id="btnTestCert">${icon('shield', 16)}Testar assinatura digital</button>
            <button type="button" class="btn primary" id="btnUploadCert">${icon('upload', 16)}Substituir certificado (.pfx)</button>
          </div>
        </section>

        <section class="card span-5">
          <div class="card-head"><div><h3>Cadeia de segurança</h3><p>Requisitos verificados automaticamente</p></div></div>
          <div class="checks col">
            <div class="chk">${icon('checkCircle', 18)}<div><strong>ICP-Brasil v5 validada</strong><small>Autoridade raiz reconhecida pela SEFAZ</small></div></div>
            <div class="chk">${icon('checkCircle', 18)}<div><strong>Protocolo TLS 1.2 mútuo</strong><small>Comunicação autenticada com os webservices</small></div></div>
            <div class="chk">${icon('checkCircle', 18)}<div><strong>Armazenamento criptografado</strong><small>Chave privada protegida em cofre AES-256</small></div></div>
          </div>
        </section>
      </div>`;
    }

    if (st.tab === 'ambiente') {
      if (st.tab === 'aparencia') {
      return `<div class="cfg-grid">
        <section class="card span-5">
          <div class="card-head"><div><h3>Modo de exibição</h3><p>Alterne entre tema claro e escuro instantaneamente</p></div></div>
          <div class="cfg-block">
            <div class="env-row flat">
              <div>
                <strong>Tema atual: ${App.theme === 'dark' ? 'Escuro' : 'Claro'}</strong>
                <p class="muted">As cores e o contraste são ajustados em todas as telas.</p>
              </div>
              ${UI.seg({ field: 'cfgTheme', value: App.theme, options: [{ value: 'light', label: 'Claro', icon: 'sun' }, { value: 'dark', label: 'Escuro', icon: 'moon' }] })}
            </div>
          </div>
        </section>

        <section class="card span-7">
          <div class="card-head"><div><h3>Paleta de cores</h3><p>Escolha o visual inspirado no sistema Corbel</p></div></div>
          <div class="pal-picker">
            ${PALETTES.map(p => `
              <button type="button" class="pal-card ${App.palette === p.id ? 'active' : ''}" data-pal="${p.id}">
                <span class="pal-swatch">
                  ${p.swatches.map(c => `<i style="background:${c}"></i>`).join('')}
                </span>
                <span class="pal-meta">
                  <strong>${esc(p.label)}</strong>
                  <small>${esc(p.hint)}</small>
                </span>
                ${App.palette === p.id ? `<span class="pal-chk">${icon('check', 13)}</span>` : ''}
              </button>`).join('')}
          </div>
        </section>
      </div>`;
    }

    return `<div class="cfg-grid">
        <section class="card span-12">
          <div class="card-head">
            <div><h3>Ambiente de transmissão</h3><p>Define se as emissões têm validade jurídica ou são apenas para demonstração e testes</p></div>
            <span class="env-tag lg ${App.ambiente}">${App.ambiente === 'producao' ? 'Produção ativa' : 'Homologação'}</span>
          </div>
          <div class="env-row">
            <div>
              <strong>Modo atual: ${App.ambiente === 'producao' ? 'Produção (com valor fiscal)' : 'Homologação (sem valor fiscal)'}</strong>
              <p class="muted">Alterar para produção afeta todos os 5 documentos emitidos a partir deste painel.</p>
            </div>
            ${UI.seg({ field: 'cfgAmb', value: App.ambiente, options: [{ value: 'homologacao', label: 'Homologação' }, { value: 'producao', label: 'Produção' }] })}
          </div>
        </section>

        <section class="card span-8">
          <div class="card-head"><div><h3>Séries e numeração</h3><p>Sequencial automático por modelo fiscal</p></div></div>
          <div class="table-scroll">
            <table class="tbl compact">
              <thead><tr><th>Documento</th><th>Série padrão</th><th>Próximo número</th><th>Observação</th></tr></thead>
              <tbody>
                ${SERIES_CFG.map(s => `<tr><td>${typeChip(s.type)}</td><td><span class="mono">${s.serie}</span></td><td><strong>${typeof s.prox() === 'number' ? fmtNum(s.prox()) : s.prox()}</strong></td><td><span class="muted">${s.obs}</span></td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </section>

        <section class="card span-4">
          <div class="card-head"><div><h3>Regras automáticas</h3><p>Contingência e operação</p></div></div>
          <div class="switch-list">
            <div class="sw-item"><div><strong>Contingência automática</strong><small>Ativar SVC-AN/RS se a SEFAZ cair</small></div>${UI.toggle({ on: st.autoCont, field: 'autoCont' })}</div>
            <div class="sw-item"><div><strong>Encerramento automático MDF-e</strong><small>Sugerir baixa ao confirmar entrega</small></div>${UI.toggle({ on: st.autoEnc, field: 'autoEnc' })}</div>
            <div class="sw-item"><div><strong>Envio automático ao cliente</strong><small>Disparar XML e PDF após autorizar</small></div>${UI.toggle({ on: st.autoMail, field: 'autoMail' })}</div>
          </div>
        </section>
      </div>`;
    }

    if (st.tab === 'aparencia') {
      return `<div class="cfg-grid">
        <section class="card span-5">
          <div class="card-head"><div><h3>Modo de exibição</h3><p>Alterne entre tema claro e escuro instantaneamente</p></div></div>
          <div class="cfg-block">
            <div class="env-row flat">
              <div>
                <strong>Tema atual: ${App.theme === 'dark' ? 'Escuro' : 'Claro'}</strong>
                <p class="muted">As cores e o contraste são ajustados em todas as telas.</p>
              </div>
              ${UI.seg({ field: 'cfgTheme', value: App.theme, options: [{ value: 'light', label: 'Claro', icon: 'sun' }, { value: 'dark', label: 'Escuro', icon: 'moon' }] })}
            </div>
          </div>
        </section>

        <section class="card span-7">
          <div class="card-head"><div><h3>Paleta de cores</h3><p>Escolha o visual inspirado no sistema Corbel</p></div></div>
          <div class="pal-picker">
            ${PALETTES.map(p => `
              <button type="button" class="pal-card ${App.palette === p.id ? 'active' : ''}" data-pal="${p.id}">
                <span class="pal-swatch">
                  ${p.swatches.map(c => `<i style="background:${c}"></i>`).join('')}
                </span>
                <span class="pal-meta">
                  <strong>${esc(p.label)}</strong>
                  <small>${esc(p.hint)}</small>
                </span>
                ${App.palette === p.id ? `<span class="pal-chk">${icon('check', 13)}</span>` : ''}
              </button>`).join('')}
          </div>
        </section>
      </div>`;
    }

    return `<div class="cfg-grid">
      <section class="card span-6">
        <div class="card-head"><div><h3>Conectividade com órgãos</h3><p>Status atual das integrações fiscais</p></div></div>
        <div class="svc-list">
          ${SERVICES.map(s => `<div class="svc" style="--accent:${DOCS[s.k].color}"><span class="svc-dot ${s.st}"></span><div class="svc-txt"><strong>${s.nome}</strong><small>${s.org}</small></div><span class="pill ${s.st === 'ok' ? 'success' : 'warning'}">${s.ms >= 1000 ? (s.ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' s' : s.ms + ' ms'}</span></div>`).join('')}
        </div>
      </section>

      <section class="card span-6">
        <div class="card-head"><div><h3>IPEF e webhooks</h3><p>Configuração de CIOT e notificações em tempo real</p></div></div>
        <div class="fgrid">
          <div class="field span-12"><label>Instituição de pagamento (CIOT)</label><div id="cfgIpef"></div></div>
          <div class="field span-12"><label>Endpoint de webhook</label><div class="input has-ic">${icon('link', 16)}<input id="cfgWhUrl" value="${esc(st.webhookUrl)}" spellcheck="false"></div></div>
          <div class="field span-12">
            <label>Chave de assinatura</label>
            <div class="key-inline"><code class="mono">${st.webhookKey}</code><button type="button" class="icon-btn bordered sm" id="cfgCopyKey" data-tip="Copiar chave">${icon('copy', 15)}</button></div>
          </div>
          <div class="field span-12"><div class="sw-item flat"><div><strong>Anexar XML nos eventos</strong><small>Inclui conteúdo base64 no payload</small></div>${UI.toggle({ on: st.autoXml, field: 'autoXml' })}</div></div>
        </div>
        <div class="cfg-actions">
          <button type="button" class="btn soft" id="btnTestWh">${icon('zap', 16)}Testar webhook</button>
          <button type="button" class="btn primary" id="btnSaveWh">${icon('save', 16)}Salvar integração</button>
        </div>
      </section>
    </div>`;
  };

  root.innerHTML = `
  <div class="page-head">
    <div><div class="eyebrow">${icon('settings', 14)}Administração do ambiente</div><h1>Configurações fiscais</h1><p class="sub">Gerencie empresa, filiais, certificado digital A1, séries, ambiente e integrações com SEFAZ e ANTT.</p></div>
  </div>
  <div class="card cfg-tabs-bar">
    <div class="tabs line">
      ${[['empresa', 'Empresa e filiais', 'building'], ['certificado', 'Certificado digital', 'key'], ['ambiente', 'Ambiente e séries', 'server'], ['integracoes', 'Integrações', 'plug'], ['aparencia', 'Aparência', 'palette']].map(([k, l, ic]) =>
        `<button type="button" class="${st.tab === k ? 'active' : ''}" data-ctab="${k}">${icon(ic, 15)}${l}</button>`).join('')}
    </div>
  </div>
  <div id="cfgBody">${renderTab()}</div>`;

  /* montar selects customizados */
  const regSlot = $('#cfgRegime', root);
  if (regSlot) {
    regSlot.innerHTML = UI.select({ value: st.regime, options: ['1 · Simples Nacional', '2 · Simples Nacional (excesso)', '3 · Regime Normal', '4 · MEI'].map(v => ({ value: v, label: v })), onChange: v => { st.regime = v; } });
  }
  const ipefSlot = $('#cfgIpef', root);
  if (ipefSlot) {
    ipefSlot.innerHTML = UI.select({ value: st.ipef, icon: 'wallet', options: [{ value: 'Repom', label: 'Repom', hint: 'IPEF homologada ANTT' }, { value: 'Pamcard', label: 'Pamcard', hint: 'Roadcard / ANTT' }, { value: 'PagBem', label: 'PagBem', hint: 'Pagamento eletrônico' }], onChange: v => { st.ipef = v; } });
  }

  /* eventos */
  root.querySelectorAll('[data-ctab]').forEach(b => b.onclick = () => { st.tab = b.dataset.ctab; Views.config(root); });
  root.querySelectorAll('[data-emp]').forEach(b => b.onclick = () => {
    App.empresa = +b.dataset.emp;
    renderSidebar();
    Views.config(root);
    toast({ title: 'Unidade ativa alterada', msg: `${EMPRESAS[App.empresa].fantasia} · ${EMPRESAS[App.empresa].cidade}/${EMPRESAS[App.empresa].uf}` });
  });

  const saveEmp = $('#cfgSaveEmp', root);
  if (saveEmp) saveEmp.onclick = () => {
    EMPRESA.razao = $('#cfgRazao', root).value.trim() || EMPRESA.razao;
    EMPRESA.im = $('#cfgIm', root).value.trim() || EMPRESA.im;
    EMPRESA.rntrc = $('#cfgRntrc', root).value.replace(/\D/g, '').slice(0, 8) || EMPRESA.rntrc;
    EMPRESA.crt = st.regime;
    EMPRESA.crtCod = st.regime.split(' ')[0];
    renderSidebar();
    toast({ title: 'Configurações salvas', msg: 'Os dados fiscais da empresa foram atualizados' });
  };

  const testCert = $('#btnTestCert', root);
  if (testCert) testCert.onclick = e => {
    const b = e.currentTarget; btnLoading(b, true, 'Validando…');
    setTimeout(() => { btnLoading(b, false); toast({ title: 'Assinatura válida', msg: 'Certificado A1 respondeu em 142 ms · cadeia ICP-Brasil íntegra' }); }, 1000);
  };

  const upCert = $('#btnUploadCert', root);
  if (upCert) upCert.onclick = () => {
    let fakeFile = '';
    Modal.open({
      title: 'Substituir certificado digital A1', subtitle: 'Selecione o arquivo .pfx ou .p12 e informe a senha', icon: 'key', size: 'md',
      body: `<div class="dropzone" id="certDrop">
          ${icon('upload', 28)}
          <strong id="certFileName">Clique para selecionar o arquivo .pfx</strong>
          <small>Simulação de demonstração · nenhum arquivo sai do navegador</small>
        </div>
        <div class="field"><label>Senha do certificado <em>*</em></label><div class="input has-ic">${icon('lock', 16)}<input id="certPwd" type="password" placeholder="Digite a senha do arquivo A1" autocomplete="off"></div><div class="field-foot"><span class="err-msg" id="certErr"></span></div></div>`,
      onMount(m) {
        $('#certDrop', m).onclick = () => {
          fakeFile = 'horizonte_logistica_2027.pfx';
          $('#certFileName', m).textContent = fakeFile;
          $('#certDrop', m).classList.add('filled');
        };
      },
      actions: [{ label: 'Cancelar' }, { label: 'Validar e instalar', kind: 'primary', icon: 'shield', onClick: (ref, btn) => {
        const pwd = $('#certPwd', ref.el).value;
        if (!fakeFile) { $('#certErr', ref.el).innerHTML = `${icon('alert', 13)}Selecione o arquivo .pfx`; return false; }
        if (pwd.length < 4) { $('#certErr', ref.el).innerHTML = `${icon('alert', 13)}Informe uma senha com ao menos 4 caracteres`; return false; }
        btnLoading(btn, true, 'Instalando…');
        setTimeout(() => { ref.close(); toast({ title: 'Certificado atualizado', msg: `${fakeFile} validado com sucesso (demonstração)` }); }, 1100);
        return false;
      } }]
    });
  };

  const ambSeg = root.querySelector('[data-field="cfgAmb"]');
  if (ambSeg) ambSeg.addEventListener('ui-seg', async e => {
    const target = e.detail.value;
    if (target === App.ambiente) return;
    if (target === 'producao') {
      const ok = await Modal.confirm({
        title: 'Ativar ambiente de produção?',
        subtitle: 'Na demonstração, o rótulo dos documentos mudará para “Produção” (nenhum envio real é feito à SEFAZ).',
        icon: 'alert', tone: 'warning', confirmLabel: 'Ativar produção', confirmIcon: 'shield'
      });
      if (!ok) { Views.config(root); return; }
    }
    App.ambiente = target;
    renderTopbar(); renderSidebar(); Views.config(root);
    toast({ title: `Ambiente alterado para ${target === 'producao' ? 'Produção' : 'Homologação'}`, tone: target === 'producao' ? 'warning' : 'info' });
  });

  const themeSeg = root.querySelector('[data-field="cfgTheme"]');
  if (themeSeg) themeSeg.addEventListener('ui-seg', e => {
    setTheme(e.detail.value, e.currentTarget);
  });

  root.querySelectorAll('.pal-card[data-pal]').forEach(b => b.onclick = () => {
    setPalette(b.dataset.pal);
  });

  $('#cfgBody', root).addEventListener('ui-toggle', e => {
    if (e.detail.field && e.detail.field in st) {
      st[e.detail.field] = e.detail.on;
      toast({ title: 'Preferência atualizada', tone: 'info', duration: 1800 });
    }
  });

  const copyKey = $('#cfgCopyKey', root);
  if (copyKey) copyKey.onclick = () => copyText(st.webhookKey, 'Chave de webhook copiada');
  const testWh = $('#btnTestWh', root);
  if (testWh) testWh.onclick = e => {
    const b = e.currentTarget; btnLoading(b, true, 'Disparando…');
    setTimeout(() => { btnLoading(b, false); toast({ title: 'Webhook entregue (HTTP 200)', msg: 'Evento de teste confirmado em 96 ms' }); }, 900);
  };
  const saveWh = $('#btnSaveWh', root);
  if (saveWh) saveWh.onclick = () => {
    st.webhookUrl = $('#cfgWhUrl', root).value.trim() || st.webhookUrl;
    toast({ title: 'Integração salva', msg: `IPEF ativa: ${st.ipef}` });
  };
};
