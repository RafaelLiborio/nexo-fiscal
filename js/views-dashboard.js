/* ==========================================================
   Nexo Fiscal · Central fiscal (Bento estilo Corbel)
   ========================================================== */
const SERVICES = [
  { k: 'nfe', nome: 'NF-e · Autorização', org: 'SEFAZ-SP', ms: 184, st: 'ok' },
  { k: 'nfse', nome: 'NFS-e · Emissão', org: 'Ambiente Nacional', ms: 342, st: 'ok' },
  { k: 'cte', nome: 'CT-e · Recepção síncrona 4.00', org: 'SEFAZ-SP', ms: 221, st: 'ok' },
  { k: 'mdfe', nome: 'MDF-e · Recepção', org: 'SEFAZ Virtual RS', ms: 1240, st: 'warn' },
  { k: 'ciot', nome: 'CIOT · Geração', org: 'ANTT / IPEF', ms: 410, st: 'ok' }
];
function saudacao() { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
function niceMax(v) { const p = Math.pow(10, Math.floor(Math.log10(v || 1))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }

function emitMenu(anchor, align = 'right', up = false) {
  UI.menu(anchor, [
    { header: 'Novo documento fiscal' },
    ...Object.values(DOCS).map(D => ({
      label: D.sigla, hint: D.nome, icon: D.icon, color: D.color,
      onClick: () => location.hash = '#/emitir/' + D.key
    }))
  ], { align, up, width: 300 });
}

/* ---------- Mini gráficos estilo Corbel para os 4 tiles ---------- */
function cbMiniBars(vals) {
  const max = Math.max(1, ...vals);
  return `<span class="cb-mbars" aria-hidden="true">${vals.map((v, i) => {
    const h = Math.max(16, Math.round(v / max * 92));
    return `<span class="cb-mbar ${i === vals.length - 1 ? 'last' : ''}"><i style="height:${h}%"></i></span>`;
  }).join('')}</span>`;
}

function cbSpark(vals) {
  const lo = Math.min(...vals) * 0.85, hi = Math.max(...vals, lo + 1);
  const xy = vals.map((v, i) => [4 + i * (76 / Math.max(1, vals.length - 1)), 34 - ((v - lo) / (hi - lo)) * 26]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const end = xy[xy.length - 1] || [80, 20];
  return `<svg viewBox="0 0 84 40" class="cb-spark" aria-hidden="true">
    <path d="${line} L80 40 L4 40 Z" fill="var(--cb-c1)" opacity="0.16"/>
    <path d="${line}" fill="none" stroke="var(--cb-c1)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${end[0].toFixed(1)}" cy="${end[1].toFixed(1)}" r="3.4" fill="var(--cb-surface)" stroke="var(--cb-c1)" stroke-width="2.2"/>
  </svg>`;
}

function cbMiniRing(share) {
  const clamped = Math.max(0, Math.min(1, share));
  const C = 2 * Math.PI * 17;
  const dash = (clamped * C).toFixed(1);
  return `<span class="cb-mring" aria-hidden="true">
    <svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="17" fill="none" stroke="var(--cb-well)" stroke-width="5"/>
    <circle cx="22" cy="22" r="17" fill="none" stroke="var(--cb-c3)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${dash} ${C.toFixed(1)}" transform="rotate(-90 22 22)"/></svg>
    <b>${Math.round(clamped * 100)}%</b>
  </span>`;
}

function cbEqualiser(vals) {
  return `<span class="cb-eq" aria-hidden="true">${vals.map((v, i) =>
    `<span class="cb-eqb ${i === vals.length - 1 ? 'last' : ''}"><i style="height:${Math.max(18, Math.round(v * 100))}%"></i></span>`
  ).join('')}</span>`;
}

function cbGauge(score, delta) {
  const TICKS = 31;
  const lit = Math.round((score / 100) * (TICKS - 1));
  const ticks = Array.from({ length: TICKS }, (_, i) => {
    const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
    const r1 = 104, r2 = i % 5 === 0 ? 113 : 109;
    const x1 = (120 + r1 * Math.cos(a)).toFixed(1), y1 = (125 - r1 * Math.sin(a)).toFixed(1);
    const x2 = (120 + r2 * Math.cos(a)).toFixed(1), y2 = (125 - r2 * Math.sin(a)).toFixed(1);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--cb-primary)" stroke-width="2" stroke-linecap="round" opacity="${i <= lit ? '0.88' : '0.16'}"/>`;
  }).join('');
  const ang = Math.PI - (score / 100) * Math.PI;
  const kx = (120 + 90 * Math.cos(ang)).toFixed(1);
  const ky = (125 - 90 * Math.sin(ang)).toFixed(1);
  const arcLen = Math.PI * 90;
  const dash = ((score / 100) * arcLen).toFixed(1);
  const down = delta < 0;
  return `<div class="cb-gauge">
    <svg viewBox="0 0 240 136" role="img" aria-label="Conformidade fiscal ${score} de 100">
      <defs>
        <linearGradient id="cbGaugeGrad" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="var(--cb-c2)"/>
          <stop offset="0.55" stop-color="var(--cb-c1)"/>
          <stop offset="1" stop-color="var(--cb-c4)"/>
        </linearGradient>
      </defs>
      <g>${ticks}</g>
      <path d="M30 125 A90 90 0 0 1 210 125" fill="none" stroke="var(--cb-well)" stroke-width="16" stroke-linecap="round"/>
      <path d="M30 125 A90 90 0 0 1 210 125" fill="none" stroke="url(#cbGaugeGrad)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${dash} ${arcLen.toFixed(1)}"/>
      <circle cx="${kx}" cy="${ky}" r="10" fill="var(--cb-surface)" stroke="var(--cb-primary)" stroke-width="3"/>
      <circle cx="${kx}" cy="${ky}" r="4" fill="var(--cb-primary)"/>
    </svg>
    <div class="cb-gauge-val">
      <p><b>${score}</b><span class="cb-delta ${down ? 'is-down' : ''}">${icon('arrowUp', 11)}${delta >= 0 ? '+' : '−'}${Math.abs(delta)}</span></p>
      <small>de 100 pontos</small>
    </div>
  </div>`;
}

Views.dashboard = function (root) {
  const st = Views._dash || (Views._dash = { period: 30, hidden: {}, pinIdx: -1, donutIdx: -1 });
  App.onDataChange = () => Views.dashboard(root);
  const P = st.period;
  const start = startOfDay(new Date(+TODAY - (P - 1) * DAY));
  const prevStart = new Date(+start - P * DAY);

  const kp = Object.values(DOCS).map(D => {
    const list = DB[D.key];
    const cur = list.filter(d => d.emissao >= start);
    const prev = list.filter(d => d.emissao >= prevStart && d.emissao < start);
    const ok = cur.filter(d => isValid(d.status));
    const trend = prev.length ? (cur.length - prev.length) / prev.length * 100 : 0;
    return { D, cur, prev, ok, total: ok.reduce((s, d) => s + d.valor, 0), trend, rate: cur.length ? Math.round(ok.length / cur.length * 100) : 0 };
  });

  const allCur = kp.flatMap(k => k.cur);
  const allPrev = kp.flatMap(k => k.prev);
  const allOk = kp.reduce((s, k) => s + k.ok.length, 0);
  const prevOk = allPrev.filter(d => isValid(d.status)).length;
  const totalVal = kp.reduce((s, k) => s + k.total, 0);
  const prevVal = allPrev.filter(d => isValid(d.status)).reduce((s, d) => s + d.valor, 0);

  const countDelta = allPrev.length ? ((allCur.length - allPrev.length) / allPrev.length) * 100 : 8.4;
  const valDelta = prevVal ? ((totalVal - prevVal) / prevVal) * 100 : 12.6;
  const authRate = allCur.length ? allOk / allCur.length : 0;
  const prevRate = allPrev.length ? prevOk / allPrev.length : authRate;
  const rateDeltaPt = (authRate - prevRate) * 100;

  const pendList = allDocs().filter(d => d.status === 'rejeitada' || d.status === 'processando').sort((a, b) => b.emissao - a.emissao);
  const openMan = DB.mdfe.filter(d => d.status === 'autorizada').length + DB.ciot.filter(d => d.status === 'autorizada').length;
  const certDays = Math.ceil((CERT.validade - TODAY) / DAY);
  const certPct = Math.max(0, Math.min(100, certDays / 365 * 100));
  const okSvc = SERVICES.filter(s => s.st === 'ok').length;

  /* Score de conformidade fiscal (0–100) */
  const rejRatio = allCur.length ? pendList.filter(d => d.emissao >= start).length / allCur.length : 0;
  const certBonus = certDays > 90 ? 15 : certDays > 30 ? 9 : 3;
  const score = Math.max(42, Math.min(99, Math.round(authRate * 78 + (1 - rejRatio) * 7 + certBonus)));
  const scoreDelta = rateDeltaPt >= 0 ? 3 : -2;
  const scoreNote = score >= 88
    ? ['Operação acima da meta', 'A taxa de autorização e a saúde do certificado A1 mantêm a operação regular.']
    : score >= 75
    ? ['Atenção às rejeições pontuais', 'Alguns documentos aguardam correção. Revise a fila de pendências abaixo.']
    : ['Conformidade abaixo do esperado', 'Priorize o saneamento das rejeições e acompanhe a estabilidade da SEFAZ.'];

  /* Série de barras cápsula (12 fatias para visual Corbel limpo) */
  const slots = 12;
  const end = new Date(TODAY); end.setHours(23, 59, 59, 999);
  const bucketMs = (P * DAY) / slots;
  const ser = [];
  for (let i = slots - 1; i >= 0; i--) {
    const to = new Date(+end - i * bucketMs);
    const from = new Date(+to - bucketMs);
    const counts = {};
    for (const k in DOCS) counts[k] = DB[k].filter(x => x.emissao > from && x.emissao <= to).length;
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const lbl = P <= 30
      ? `${to.getDate()} ${MES_CURTO[to.getMonth()]}`
      : `${to.getDate()}/${String(to.getMonth() + 1).padStart(2, '0')}`;
    ser.push({ from, to, counts, total, label: lbl });
  }
  const activeKeys = Object.keys(DOCS).filter(k => !st.hidden[k]);
  const totals = ser.map(b => activeKeys.reduce((s, k) => s + b.counts[k], 0));
  const maxVal = Math.max(1, ...totals);
  const nice = niceMax(maxVal * 1.12);
  const avgVal = totals.reduce((a, b) => a + b, 0) / Math.max(1, totals.length);
  const avgPct = Math.max(4, Math.min(96, (1 - avgVal / nice) * 100));
  const activeIdx = (st.pinIdx >= 0 && st.pinIdx < slots) ? st.pinIdx : slots - 1;

  /* Dados para os 4 mini gráficos */
  const last3Totals = totals.slice(-3);
  const sparkVals = totals.slice(-8);
  const eqVals = [0.42, 0.56, 0.49, 0.68, 0.61, 0.74, 0.58, 0.80, 0.68, 0.90];

  /* Distribuição por situação (donut interativo Corbel) */
  const byStatus = {};
  allCur.forEach(d => byStatus[d.status] = (byStatus[d.status] || 0) + 1);
  const cbColors = ['var(--cb-c1)', 'var(--cb-c3)', 'var(--cb-c4)', 'var(--cb-c5)', 'var(--cb-c2)', 'var(--cb-faint)'];
  const statusParts = Object.keys(STATUS)
    .map((s, idx) => ({ s, label: STATUS[s].label, v: byStatus[s] || 0, color: cbColors[idx % cbColors.length] }))
    .filter(p => p.v > 0);
  const totalStatus = statusParts.reduce((a, b) => a + b.v, 0) || 1;
  const biggestIdx = statusParts.reduce((b, p, j) => (p.v > (statusParts[b]?.v || 0) ? j : b), 0);
  const curD = statusParts[st.donutIdx >= 0 && st.donutIdx < statusParts.length ? st.donutIdx : biggestIdx];

  const recent = allDocs().sort((a, b) => b.emissao - a.emissao).slice(0, 6);
  const deltaHtml = (v, suffix = '%') => {
    const down = v < 0;
    return `<span class="cb-delta ${down ? 'is-down' : ''}">${icon('arrowUp', 11)}${Math.abs(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}${suffix}</span>`;
  };

  root.innerHTML = `
  <div class="cb-dash">
    <div class="cb-hero-head">
      <div class="cb-title-row">
        <div>
          <p class="cb-eyebrow">${saudacao()}, Marina · ${esc(EMPRESAS[App.empresa]?.fantasia || EMPRESA.fantasia)}</p>
          <h1 class="cb-h1">Central fiscal</h1>
        </div>
        <span class="cb-live-pill">
          <i class="cb-ping-dot ${okSvc === SERVICES.length ? '' : 'warn'}"></i>
          <span>${okSvc}/${SERVICES.length} órgãos online</span>
        </span>
      </div>
    </div>

    <div class="cb-controls">
      <div class="cb-seg-wrap">
        ${UI.seg({ field: 'period', value: P, options: [{ value: 7, label: '7 dias' }, { value: 30, label: '30 dias' }, { value: 90, label: '90 dias' }] })}
      </div>
      <p class="cb-period-note">${icon('clock', 14)}${MESES[TODAY.getMonth()]} ${TODAY.getFullYear()} · últimos ${P} dias</p>
      <div class="cb-ctrl-actions">
        <a class="cb-btn" href="#/fluxo">${icon('flow', 16)}Fluxo fiscal</a>
        <button type="button" class="cb-btn cb-btn-ink" id="btnEmit">${icon('plus', 16)}Emitir documento${icon('chevDown', 14)}</button>
      </div>
    </div>

    <div class="cb-bento">
      <!-- Linha 1: 4 tiles sólidos estilo Corbel -->
      <section class="cb-kpis span-12" aria-label="Indicadores principais">
        <article class="cb-tile cb-sky">
          <h2>Documentos emitidos</h2>
          <div class="cb-tile-mid">
            <div>
              <p class="cb-tile-val">${fmtNum(allCur.length)}</p>
              <p class="cb-tile-meta">${deltaHtml(countDelta)}<span>vs período anterior</span></p>
            </div>
            ${cbMiniBars(last3Totals)}
          </div>
          <a href="#/docs/nfe" class="cb-tile-foot">Ver NF-e e documentos ${icon('arrowRight', 13)}</a>
        </article>

        <article class="cb-tile cb-mint">
          <h2>Valor movimentado</h2>
          <div class="cb-tile-mid">
            <div>
              <p class="cb-tile-val">${fmtCompact(totalVal)}</p>
              <p class="cb-tile-meta">${deltaHtml(valDelta)}<span>em notas válidas</span></p>
            </div>
            ${cbSpark(sparkVals)}
          </div>
          <a href="#/fluxo" class="cb-tile-foot">Explorar fluxo fiscal ${icon('arrowRight', 13)}</a>
        </article>

        <article class="cb-tile cb-lemon">
          <h2>Taxa de autorização</h2>
          <div class="cb-tile-mid">
            <div>
              <p class="cb-tile-val">${(authRate * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</p>
              <p class="cb-tile-meta">${deltaHtml(rateDeltaPt, ' pt')}<span>meta: 97%</span></p>
            </div>
            ${cbMiniRing(authRate)}
          </div>
          <button type="button" class="cb-tile-foot" id="goPend">${pendList.length} pendência(s) na fila ${icon('arrowRight', 13)}</button>
        </article>

        <article class="cb-tile cb-coral">
          <h2>Tempo médio SEFAZ</h2>
          <div class="cb-tile-mid">
            <div>
              <p class="cb-tile-val">1,8 s</p>
              <p class="cb-tile-meta"><span class="cb-delta">${icon('arrowDown', 11)}0,4 s</span><span>mais rápido</span></p>
            </div>
            ${cbEqualiser(eqVals)}
          </div>
          <a href="#/config" class="cb-tile-foot">Ver integrações e séries ${icon('arrowRight', 13)}</a>
        </article>
      </section>

      <!-- Linha 2: Gauge cb-ocean (4) + Gráfico de Volume com lente deslizante (8) -->
      <section class="cb-ocean cb-card-pad span-4" aria-label="Conformidade fiscal">
        <div class="cb-card-head">
          <h2>Conformidade fiscal</h2>
          <span class="cb-soft-tag">${App.ambiente === 'producao' ? 'Produção' : 'Homologação'}</span>
        </div>
        ${cbGauge(score, scoreDelta)}
        <div class="cb-ocean-note">
          <h3>${scoreNote[0]}</h3>
          <p>${scoreNote[1]}</p>
        </div>
        <a href="#/fluxo" class="cb-ocean-link">Explorar fluxo fiscal ${icon('arrowRight', 14)}</a>
      </section>

      <section class="cb-pane cb-card-pad span-8" aria-label="Volume de emissões">
        <div class="cb-card-head wrap">
          <div>
            <h2>Volume de emissões</h2>
            <p class="cb-faint">${fmtNum(totals.reduce((a, b) => a + b, 0))} documentos · passe o mouse ou clique para fixar</p>
          </div>
          <div class="legend">
            ${Object.values(DOCS).map(D => `<button type="button" class="lg ${st.hidden[D.key] ? 'off' : ''}" data-lg="${D.key}" style="--accent:${D.color}"><i></i>${D.sigla}</button>`).join('')}
          </div>
        </div>
        <div class="cb-chart" id="cbChart">
          <div class="cb-chart-plot" id="cbPlot">
            <div class="cb-ygrid" aria-hidden="true">
              ${[1, 0.75, 0.5, 0.25, 0].map(f => `<div class="cb-yline"><span>${fmtNum(Math.round(nice * f))}</span></div>`).join('')}
            </div>
            <div class="cb-avg" style="top:${avgPct.toFixed(1)}%" aria-hidden="true">
              <span>média ${avgVal.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span>
            </div>
            <div class="cb-cols" id="cbCols">
              <div class="cb-lens-wrap" id="cbLens" style="transform:translateX(${activeIdx * 100}%)" aria-hidden="true">
                <span class="cb-lens-bar" style="height:${Math.max(4, (totals[activeIdx] / nice) * 100).toFixed(1)}%">
                  <span class="cb-lens-dot"></span>
                </span>
              </div>
              ${ser.map((b, i) => {
                const tot = totals[i];
                const pctH = Math.max(4, (tot / nice) * 100).toFixed(1);
                return `<button type="button" class="cb-col ${i === activeIdx ? 'is-hot' : ''}" data-ci="${i}" aria-label="${b.label}: ${tot} documentos">
                  <span class="cb-cap"><i class="cb-hatch" style="height:${pctH}%"></i></span>
                  <span class="cb-xlbl">${(i % 2 === 0 || i === slots - 1) ? b.label : ''}</span>
                </button>`;
              }).join('')}
              <div class="cb-tip" id="cbTip" aria-hidden="true"></div>
            </div>
          </div>
        </div>
      </section>

      <!-- Linha 3: Operações fiscais (7) + Donut interativo (5) -->
      <section class="cb-pane cb-card-pad span-7" aria-label="Operações fiscais">
        <div class="cb-card-head">
          <div>
            <h2>Operações fiscais</h2>
            <p class="cb-faint">Resumo pelos 5 documentos eletrônicos · últimos ${P} dias</p>
          </div>
          <a href="#/fluxo" class="cb-link">Mapa integrado ${icon('arrowRight', 13)}</a>
        </div>
        <div class="cb-ops-list">
          ${kp.map(k => `
          <div class="cb-op-row" style="--accent:${k.D.color}">
            <a href="#/docs/${k.D.key}" class="cb-op-main">
              <span class="cb-op-ic">${icon(k.D.icon, 17)}</span>
              <span class="cb-op-name">
                <strong>${k.D.sigla}</strong>
                <small>${k.D.curto}</small>
              </span>
            </a>
            <div class="cb-op-num">
              <strong>${fmtNum(k.cur.length)}</strong>
              <small>${fmtCompact(k.total)}</small>
            </div>
            <div class="cb-op-rate">
              <div class="cb-op-track"><i style="width:${k.rate}%"></i></div>
              <span>${k.rate}% ok</span>
            </div>
            <a href="#/emitir/${k.D.key}" class="cb-btn cb-btn-sm" data-tip="Emitir ${k.D.sigla}">${icon('plus', 13)}<span>Emitir</span></a>
          </div>`).join('')}
        </div>
      </section>

      <section class="cb-pane cb-card-pad span-5" aria-label="Situação dos documentos">
        <div class="cb-card-head">
          <div>
            <h2>Situação dos documentos</h2>
            <p class="cb-faint">Últimos ${P} dias</p>
          </div>
        </div>
        <div class="cb-donut-grid">
          <div class="cb-donut-info">
            <p class="cb-donut-big">${fmtNum(allCur.length)}</p>
            <p class="cb-faint cb-donut-sub">total no período</p>
            <ul class="cb-dlist" id="cbDlist">
              ${statusParts.map((p, i) => `
              <li>
                <button type="button" class="cb-ditem ${curD && curD.s === p.s ? 'on' : ''}" data-di="${i}">
                  <i style="background:${p.color}"></i>
                  <span>${esc(p.label)}</span>
                  <b>${fmtNum(p.v)}</b>
                </button>
              </li>`).join('')}
            </ul>
          </div>
          <div class="cb-donut-box" id="cbDonutBox">
            ${donut(statusParts, 168, 22)}
            <div class="cb-donut-c" id="cbDonutC">
              <b>${curD ? Math.round(curD.v / totalStatus * 100) : 0}%</b>
              <small>${curD ? esc(curD.label) : '—'}</small>
            </div>
          </div>
        </div>
      </section>

      <!-- Linha 4: Saúde (4) + Pendências (4) + Certificado A1 (4) -->
      <section class="cb-pane cb-card-pad span-4" aria-label="Saúde dos órgãos">
        <div class="cb-card-head">
          <div>
            <h2>Saúde dos órgãos</h2>
            <p class="cb-faint">Latência em tempo real</p>
          </div>
          <button type="button" class="icon-btn bordered sm" id="svcRefresh" data-tip="Consultar status">${icon('refresh', 15)}</button>
        </div>
        <div class="svc-list flat" id="svcList"></div>
        <div class="cb-svc-foot">${icon('wifi', 13)}Última verificação: <span id="svcTime">há poucos segundos</span></div>
      </section>

      <section class="cb-pane cb-card-pad span-4" id="secPend" aria-label="Pendências fiscais">
        <div class="cb-card-head">
          <div>
            <h2>Pendências fiscais</h2>
            <p class="cb-faint">${pendList.length} documento(s) exigem atenção</p>
          </div>
          ${openMan ? `<span class="pill warning">${openMan} em aberto</span>` : ''}
        </div>
        <div class="pend-list flat">
          ${pendList.length ? pendList.slice(0, 4).map(d => `
            <button type="button" class="pend" data-doc="${d.id}">
              ${typeChip(d.type)}
              <div><strong>${docTitle(d)}</strong><span>${esc(d.status === 'rejeitada' ? d.motivo : 'Aguardando retorno do lote')}</span></div>
              <em>${timeAgo(d.emissao)}</em>
              ${icon('chevRight', 15, 'pend-go')}
            </button>`).join('')
          : `<div class="empty sm"><div class="empty-art" style="--accent:var(--cb-up)">${icon('checkCircle', 24)}</div><strong>Tudo em dia</strong><span>Nenhuma rejeição ou lote pendente.</span></div>`}
        </div>
      </section>

      <section class="cb-pane cb-card-pad span-4" aria-label="Certificado digital A1">
        <div class="cb-card-head">
          <div>
            <h2>Certificado digital</h2>
            <p class="cb-faint">${CERT.tipo} · ${CERT.emissor}</p>
          </div>
          <span class="pill ${certDays < 90 ? 'warning' : 'success'}">${certDays < 90 ? 'Renovar' : 'Válido'}</span>
        </div>
        <div class="cert-body flat">
          <div class="ring" style="--p:${certPct}">
            <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle cx="60" cy="60" r="52" class="ring-v" style="stroke-dasharray:${(certPct / 100 * 326.7).toFixed(1)} 326.7"/></svg>
            <div><strong>${certDays}</strong><small>dias</small></div>
          </div>
          <div class="cert-info">
            <div><small>Titular</small><span>${esc(EMPRESA.razao)}</span></div>
            <div><small>Validade</small><span>${fmtDate(CERT.validade)}</span></div>
            <div><small>Série</small><span class="mono">${CERT.serie}</span></div>
          </div>
        </div>
        <a class="cb-btn block" href="#/config">${icon('key', 15)}Gerenciar certificado</a>
      </section>

      <!-- Linha 5: Últimas emissões -->
      <section class="cb-pane cb-card-pad span-12" aria-label="Últimas emissões">
        <div class="cb-card-head">
          <div>
            <h2>Últimas emissões</h2>
            <p class="cb-faint">Atividade recente em todos os modelos fiscais</p>
          </div>
          <button type="button" class="cb-btn cb-btn-sm" id="btnPal">${icon('search', 14)}Buscar documento</button>
        </div>
        <div class="recent flat">
          ${recent.map(d => `<button type="button" class="rec cb-row" data-doc="${d.id}">
            ${typeChip(d.type)}
            <div class="rec-main"><strong>${docTitle(d)}</strong><span>${esc(partyName(d))}</span></div>
            <span class="rec-val">${fmtBRL(d.valor)}</span>
            ${chip(d.type, d.status)}
            <em>${timeAgo(d.emissao)}</em>
          </button>`).join('')}
        </div>
      </section>
    </div>
  </div>`;

  /* ---- Saúde dos serviços ---- */
  const drawSvc = () => {
    $('#svcList', root).innerHTML = SERVICES.map(s => `
      <div class="svc" style="--accent:${DOCS[s.k].color}">
        <span class="svc-dot ${s.st}"></span>
        <div class="svc-txt"><strong>${s.nome}</strong><small>${s.org}</small></div>
        <div class="svc-lat">
          <div class="lat-bar"><i class="${s.st}" style="width:${Math.min(100, s.ms / 15)}%"></i></div>
          <span class="${s.st}">${s.ms >= 1000 ? (s.ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' s' : s.ms + ' ms'}</span>
        </div>
      </div>`).join('');
  };
  drawSvc();

  $('#svcRefresh', root).onclick = e => {
    const b = e.currentTarget; b.classList.add('spinning');
    setTimeout(() => {
      SERVICES.forEach(s => {
        s.ms = Math.round(s.k === 'mdfe' ? 600 + Math.random() * 900 : 140 + Math.random() * 320);
        s.st = s.ms > 1000 ? 'warn' : 'ok';
      });
      drawSvc(); b.classList.remove('spinning');
      $('#svcTime', root).textContent = 'agora mesmo';
      toast({ title: 'Status atualizado', msg: SERVICES.some(s => s.st === 'warn') ? 'Um serviço apresenta lentidão' : 'Todos os serviços operando normalmente', tone: SERVICES.some(s => s.st === 'warn') ? 'warning' : 'success' });
    }, 950);
  };

  /* ---- Lente deslizante e tooltip do gráfico ---- */
  const colsEl = $('#cbCols', root);
  const lensEl = $('#cbLens', root);
  const tipEl = $('#cbTip', root);
  const lensBar = $('.cb-lens-bar', lensEl);

  const showBar = (idx, withTip = true) => {
    const i = Math.max(0, Math.min(slots - 1, idx));
    const b = ser[i];
    const tot = totals[i];
    const pctH = Math.max(4, (tot / nice) * 100);
    lensEl.style.transform = `translateX(${i * 100}%)`;
    lensBar.style.height = `${pctH.toFixed(1)}%`;
    $$('.cb-col', colsEl).forEach((el, k) => el.classList.toggle('is-hot', k === i));
    if (withTip) {
      tipEl.innerHTML = `
        <p class="cb-tip-title">${b.label}</p>
        <dl class="cb-tip-dl">
          ${activeKeys.map(k => `<div><dt><i style="background:${DOCS[k].color}"></i>${DOCS[k].sigla}</dt><dd>${b.counts[k]}</dd></div>`).join('')}
          <div class="tot"><dt>Total</dt><dd>${tot}</dd></div>
        </dl>`;
      const leftPct = (i + 0.5) / slots * 100;
      const shiftX = -(12 + (i / (slots - 1)) * 76);
      // Mantém tooltip abaixo da linha de legenda quando a barra é alta
      const showBelow = pctH > 58;
      const topPct = showBelow ? Math.max(12, 100 - pctH + 6) : Math.max(4, 100 - pctH - 6);
      tipEl.style.left = `${leftPct.toFixed(1)}%`;
      tipEl.style.top = `${topPct.toFixed(1)}%`;
      tipEl.style.transform = showBelow
        ? `translate(${shiftX.toFixed(1)}%, 0%)`
        : `translate(${shiftX.toFixed(1)}%, -100%)`;
      tipEl.classList.add('show');
    } else {
      tipEl.classList.remove('show');
    }
  };

  colsEl.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const col = e.target.closest('.cb-col');
    if (col) showBar(+col.dataset.ci, true);
  });
  colsEl.addEventListener('pointerleave', () => showBar(activeIdx, false));
  colsEl.addEventListener('click', e => {
    const col = e.target.closest('.cb-col');
    if (!col) return;
    st.pinIdx = +col.dataset.ci;
    showBar(st.pinIdx, true);
  });

  /* ---- Donut interativo ---- */
  const donutBox = $('#cbDonutBox', root);
  const donutC = $('#cbDonutC', root);
  const focusDonut = (idx) => {
    const k = idx >= 0 && idx < statusParts.length ? idx : biggestIdx;
    const p = statusParts[k];
    if (p && donutC) {
      donutC.innerHTML = `<b>${Math.round(p.v / totalStatus * 100)}%</b><small>${esc(p.label)}</small>`;
    }
    $$('.cb-ditem', root).forEach((el, i) => {
      el.classList.toggle('on', i === k);
      el.classList.toggle('dim', idx >= 0 && i !== idx);
    });
    $$('.donut-seg', donutBox).forEach((el, i) => {
      el.style.opacity = (idx < 0 || i === idx) ? '1' : '0.3';
    });
  };
  $$('.cb-ditem', root).forEach(el => {
    el.addEventListener('pointerenter', () => focusDonut(+el.dataset.di));
    el.addEventListener('pointerleave', () => focusDonut(st.donutIdx));
    el.addEventListener('click', () => {
      const i = +el.dataset.di;
      st.donutIdx = st.donutIdx === i ? -1 : i;
      focusDonut(st.donutIdx);
    });
  });
  $$('.donut-seg', donutBox).forEach(el => {
    el.style.cursor = 'pointer';
    el.style.transition = 'opacity .2s';
    el.addEventListener('pointerenter', () => focusDonut(+el.dataset.seg));
    el.addEventListener('pointerleave', () => focusDonut(st.donutIdx));
    el.addEventListener('click', () => {
      const i = +el.dataset.seg;
      st.donutIdx = st.donutIdx === i ? -1 : i;
      focusDonut(st.donutIdx);
    });
  });

  /* ---- Eventos gerais ---- */
  root.querySelector('[data-seg]').addEventListener('ui-seg', e => {
    st.period = +e.detail.value;
    Views.dashboard(root);
  });
  $('#btnEmit', root).onclick = e => emitMenu(e.currentTarget, 'right', false);
  $('#btnPal', root).onclick = () => Palette.open();
  $('#goPend', root).onclick = () => {
    const sec = $('#secPend', root);
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  root.onclick = e => {
    const lg = e.target.closest('[data-lg]');
    if (lg) {
      const k = lg.dataset.lg;
      st.hidden[k] = !st.hidden[k];
      if (Object.keys(DOCS).every(x => st.hidden[x])) st.hidden[k] = false;
      Views.dashboard(root);
      return;
    }
    const dd = e.target.closest('[data-doc]');
    if (dd) openDoc(findDoc(dd.dataset.doc));
  };
};
