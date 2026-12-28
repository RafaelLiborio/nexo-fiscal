/* ==========================================================
   Nexo Fiscal · Assistente de emissão (wizard)
   ========================================================== */
const opts = arr => arr.map(x => typeof x === 'object' ? x : ({ value: x, label: x }));
const CLI_OPTS = () => CLIENTES.map((c, i) => ({ value: String(i), label: c.nome, hint: `${c.doc} · ${c.cidade}/${c.uf}` }));
const CID_OPTS = () => CIDADES.map(c => ({ value: c.join('/'), label: c[0], hint: UF_NOMES[c[1]] }));
const UF_OPTS = () => UFS.map(u => ({ value: u, label: UF_NOMES[u], hint: u }));
const MOT_OPTS = () => MOTORISTAS.map((m, i) => ({ value: String(i), label: m.nome, hint: `CPF ${m.cpf} · RNTRC ${m.rntrc}` }));
const VEI_OPTS = () => VEICULOS.map((v, i) => ({ value: String(i), label: v.placa, hint: `${v.tipo} · ${v.cap}` }));
const SERV_OPTS = () => SERVICOS.map(s => ({ value: s.cod, label: `${s.cod} · ${s.desc}` }));
const PROD_OPTS = () => PRODUTOS.map(p => ({ value: p.cod, label: p.desc, hint: `NCM ${p.ncm} · ${p.un} · ${fmtBRL(p.preco)}` }));

const WIZ = {
  nfe: [
    { title: 'Operação', desc: 'Natureza, série e características da nota', icon: 'layers', fields: [
      { name: 'natureza', label: 'Natureza da operação', type: 'select', req: 1, span: 8, searchable: 1, options: () => NATUREZAS.map(n => ({ value: n.nome, label: n.nome, hint: `CFOP ${n.cfop[0]} / ${n.cfop[1]}` })) },
      { name: 'serie', label: 'Série', type: 'select', span: 4, options: () => opts([{ value: '1', label: 'Série 1', hint: 'Emissão normal' }, { value: '2', label: 'Série 2', hint: 'Filial Rio Verde' }, { value: '890', label: 'Série 890', hint: 'Contingência SCAN' }]) },
      { name: 'tipo', label: 'Tipo de operação', type: 'seg', span: 4, options: () => [{ value: '1', label: 'Saída' }, { value: '0', label: 'Entrada' }] },
      { name: 'finalidade', label: 'Finalidade', type: 'select', span: 4, options: () => opts(['Normal', 'Complementar', 'Ajuste', 'Devolução de mercadoria']) },
      { name: 'emissao', label: 'Data de emissão', type: 'date', req: 1, span: 4 },
      { name: 'presenca', label: 'Indicador de presença', type: 'select', span: 7, options: () => opts(['0 · Não se aplica', '1 · Operação presencial', '2 · Pela internet', '9 · Operação não presencial, outros']) },
      { name: 'consumidor', label: 'Consumidor final', type: 'toggle', span: 5, hint: 'Operação final' }
    ] },
    { title: 'Destinatário', desc: 'Quem recebe a mercadoria', icon: 'building', fields: [
      { name: 'cliente', label: 'Destinatário', type: 'party', req: 1, span: 12 },
      { name: 'indIE', label: 'Indicador da IE', type: 'select', span: 6, options: () => opts(['1 · Contribuinte ICMS', '2 · Contribuinte isento', '9 · Não contribuinte']) },
      { name: 'email', label: 'E-mail para envio do XML', type: 'text', icon: 'mail', span: 6, ph: 'fiscal@cliente.com.br' }
    ] },
    { title: 'Produtos', desc: 'Itens, quantidades e valores', icon: 'package', fields: [{ name: 'itens', label: 'Itens da nota', type: 'items', req: 1, span: 12 }] },
    { title: 'Transporte e pagamento', desc: 'Frete, volumes e cobrança', icon: 'truck', fields: [
      { name: 'modFrete', label: 'Modalidade do frete', type: 'select', req: 1, span: 6, options: () => opts(['0 · Por conta do emitente (CIF)', '1 · Por conta do destinatário (FOB)', '2 · Por conta de terceiros', '9 · Sem ocorrência de transporte']) },
      { name: 'veiculo', label: 'Veículo', type: 'select', span: 6, searchable: 1, options: VEI_OPTS, ph: 'Selecione a placa' },
      { name: 'volumes', label: 'Quantidade de volumes', type: 'text', span: 4, ph: '0', num: 1 },
      { name: 'pesoBruto', label: 'Peso bruto', type: 'text', span: 4, ph: '0', suffix: 'kg', num: 1 },
      { name: 'frete', label: 'Valor do frete', type: 'money', span: 4 },
      { name: 'seguro', label: 'Valor do seguro', type: 'money', span: 4 },
      { name: 'desconto', label: 'Desconto', type: 'money', span: 4 },
      { name: 'pagamento', label: 'Forma de pagamento', type: 'select', span: 4, options: () => opts(['Boleto bancário', 'PIX', 'Transferência bancária', 'Cartão de crédito', 'Sem pagamento']) },
      { name: 'vencimento', label: 'Vencimento', type: 'date', span: 4 },
      { name: 'infCpl', label: 'Informações complementares', type: 'textarea', span: 12, ph: 'Informações de interesse do contribuinte, pedido de compra, local de entrega…', max: 2000 }
    ] }
  ],
  nfse: [
    { title: 'Prestação', desc: 'Serviço prestado e local de incidência', icon: 'briefcase', fields: [
      { name: 'competencia', label: 'Competência', type: 'date', req: 1, span: 4 },
      { name: 'municipio', label: 'Município de incidência', type: 'select', req: 1, span: 8, searchable: 1, options: () => CIDADES.map(c => ({ value: c.join('/'), label: `${c[0]}/${c[1]}` })) },
      { name: 'servico', label: 'Código de tributação (LC 116/2003)', type: 'select', req: 1, span: 12, searchable: 1, options: SERV_OPTS, popWidth: 460 },
      { name: 'descricao', label: 'Discriminação do serviço', type: 'textarea', req: 1, span: 12, ph: 'Descreva o serviço prestado, período, contrato de referência…', max: 2000 }
    ] },
    { title: 'Tomador', desc: 'Quem contratou o serviço', icon: 'building', fields: [
      { name: 'cliente', label: 'Tomador do serviço', type: 'party', req: 1, span: 12 },
      { name: 'email', label: 'E-mail para envio', type: 'text', icon: 'mail', span: 12, ph: 'financeiro@cliente.com.br' }
    ] },
    { title: 'Valores e tributos', desc: 'Base de cálculo, ISS e retenções', icon: 'dollar', fields: [
      { name: 'valorServ', label: 'Valor do serviço', type: 'money', req: 1, span: 6 },
      { name: 'deducoes', label: 'Deduções', type: 'money', span: 6 },
      { name: 'aliq', label: 'Alíquota do ISS', type: 'select', span: 4, options: () => opts(['2%', '3%', '4%', '5%']) },
      { name: 'regime', label: 'Tributação', type: 'select', span: 4, options: () => opts(['Tributável no município', 'Tributável fora do município', 'Isenção', 'Exportação de serviço']) },
      { name: 'issRetido', label: 'ISS retido pelo tomador', type: 'toggle', span: 4 },
      { name: 'irrf', label: 'IRRF retido', type: 'money', span: 4 },
      { name: 'csll', label: 'PIS/COFINS/CSLL retidos', type: 'money', span: 4 },
      { name: 'inss', label: 'INSS retido', type: 'money', span: 4 }
    ] }
  ],
  cte: [
    { title: 'Serviço de transporte', desc: 'Tipo de serviço, rota e tomador', icon: 'truck', fields: [
      { name: 'cfop', label: 'CFOP', type: 'select', req: 1, span: 8, searchable: 1, options: () => opts([{ value: '6353', label: '6353 · Prestação de transporte a estabelecimento comercial (interestadual)' }, { value: '5353', label: '5353 · Prestação de transporte a estabelecimento comercial (estadual)' }, { value: '6352', label: '6352 · Prestação de transporte a estabelecimento industrial' }, { value: '6932', label: '6932 · Prestação iniciada em UF diversa' }]), popWidth: 460 },
      { name: 'emissao', label: 'Data de emissão', type: 'date', req: 1, span: 4 },
      { name: 'tipoServ', label: 'Tipo de serviço', type: 'seg', span: 8, options: () => [{ value: 'normal', label: 'Normal' }, { value: 'sub', label: 'Subcontratação' }, { value: 'red', label: 'Redespacho' }] },
      { name: 'tomadorTipo', label: 'Tomador do serviço', type: 'select', span: 4, options: () => opts(['Remetente', 'Expedidor', 'Recebedor', 'Destinatário', 'Outros']) },
      { name: 'origem', label: 'Município de início', type: 'select', req: 1, span: 6, searchable: 1, options: CID_OPTS, icon: 'mapPin' },
      { name: 'destino', label: 'Município de término', type: 'select', req: 1, span: 6, searchable: 1, options: CID_OPTS, icon: 'flag' }
    ] },
    { title: 'Partes', desc: 'Remetente e destinatário da carga', icon: 'building', fields: [
      { name: 'remetente', label: 'Remetente', type: 'party', req: 1, span: 6 },
      { name: 'cliente', label: 'Destinatário', type: 'party', req: 1, span: 6 }
    ] },
    { title: 'Carga e documentos', desc: 'Mercadoria e NF-e transportadas', icon: 'package', fields: [
      { name: 'produto', label: 'Produto predominante', type: 'text', req: 1, span: 6, ph: 'Ex.: Soja em grãos' },
      { name: 'peso', label: 'Peso bruto', type: 'text', req: 1, span: 3, suffix: 'kg', num: 1, ph: '0' },
      { name: 'valorCarga', label: 'Valor da carga', type: 'money', req: 1, span: 3 },
      { name: 'nfes', label: 'NF-e transportadas', type: 'links', source: 'nfe', req: 1, span: 12 }
    ] },
    { title: 'Valores da prestação', desc: 'Componentes do frete e ICMS', icon: 'dollar', fields: [
      { name: 'fretePeso', label: 'Frete peso', type: 'money', req: 1, span: 3 },
      { name: 'pedagio', label: 'Pedágio', type: 'money', span: 3 },
      { name: 'gris', label: 'GRIS', type: 'money', span: 3 },
      { name: 'adValorem', label: 'Ad valorem', type: 'money', span: 3 },
      { name: 'cst', label: 'Situação tributária (ICMS)', type: 'select', span: 6, options: () => opts(['00 · Tributação normal', '20 · Com redução de base de cálculo', '40 · Isenta', '90 · Outros']) },
      { name: 'aliqIcms', label: 'Alíquota ICMS', type: 'select', span: 3, options: () => opts(['7%', '12%', '17%']) },
      { name: 'rntrc', label: 'RNTRC da transportadora', type: 'text', span: 3 },
      { name: 'obs', label: 'Observações', type: 'textarea', span: 12, ph: 'Observações gerais da prestação…', max: 2000 }
    ] }
  ],
  mdfe: [
    { title: 'Percurso', desc: 'Carregamento, trajeto e descarregamento', icon: 'route', fields: [
      { name: 'ufIni', label: 'UF de carregamento', type: 'select', req: 1, span: 4, searchable: 1, options: UF_OPTS },
      { name: 'munCarrega', label: 'Município de carregamento', type: 'select', req: 1, span: 4, searchable: 1, options: CID_OPTS, icon: 'mapPin' },
      { name: 'ufFim', label: 'UF de descarregamento', type: 'select', req: 1, span: 4, searchable: 1, options: UF_OPTS },
      { name: 'percurso', label: 'UFs de percurso (na ordem do trajeto)', type: 'chips', span: 12, hint: 'Selecione as UFs por onde o veículo passará entre a origem e o destino' },
      { name: 'inicio', label: 'Início previsto da viagem', type: 'date', req: 1, span: 4 },
      { name: 'tipoCarga', label: 'Tipo de carga', type: 'select', span: 8, options: () => opts(['Granel sólido', 'Carga geral', 'Neogranel', 'Frigorificada', 'Perigosa (granel sólido)']) }
    ] },
    { title: 'Veículo e condutor', desc: 'Tração, reboque e motorista', icon: 'truck', fields: [
      { name: 'veiculo', label: 'Veículo de tração', type: 'select', req: 1, span: 6, searchable: 1, options: VEI_OPTS, icon: 'truck' },
      { name: 'reboque', label: 'Reboque', type: 'select', span: 6, options: () => opts(['Sem reboque', ...REBOQUES]) },
      { name: 'motorista', label: 'Condutor', type: 'select', req: 1, span: 6, searchable: 1, options: MOT_OPTS, icon: 'user' },
      { name: 'rntrc', label: 'RNTRC', type: 'text', span: 6 }
    ] },
    { title: 'Documentos', desc: 'CT-e vinculados à carga', icon: 'link', fields: [{ name: 'ctes', label: 'CT-e transportados', type: 'links', source: 'cte', req: 1, span: 12 }] },
    { title: 'Seguro e totais', desc: 'Averbação e informações finais', icon: 'shield', fields: [
      { name: 'seguradora', label: 'Seguradora', type: 'select', span: 6, options: () => opts(['Porto Seguro Cia. de Seguros', 'Tokio Marine Seguradora', 'Sompo Seguros', 'Allianz Seguros']) },
      { name: 'apolice', label: 'Número da apólice', type: 'text', span: 3 },
      { name: 'averbacao', label: 'Número da averbação', type: 'text', span: 3 },
      { name: 'produtoPred', label: 'Produto predominante', type: 'text', span: 6 },
      { name: 'ciotRef', label: 'CIOT da operação', type: 'select', span: 6, searchable: 1, options: () => [{ value: '', label: 'Não se aplica (frota própria)' }, ...DB.ciot.filter(d => d.status === 'autorizada').slice(0, 6).map(d => ({ value: d.id, label: docNumber(d), hint: d.parte.nome }))] },
      { name: 'infCpl', label: 'Informações complementares', type: 'textarea', span: 12, max: 2000 }
    ] }
  ],
  ciot: [
    { title: 'Contratado', desc: 'Transportador autônomo de cargas (TAC)', icon: 'user', fields: [
      { name: 'motorista', label: 'Transportador (TAC)', type: 'select', req: 1, span: 8, searchable: 1, options: MOT_OPTS, icon: 'user' },
      { name: 'tipoTac', label: 'Categoria', type: 'seg', span: 4, options: () => [{ value: 'TAC-Agregado', label: 'Agregado' }, { value: 'TAC-Independente', label: 'Independente' }] },
      { name: 'veiculo', label: 'Veículo', type: 'select', req: 1, span: 6, searchable: 1, options: VEI_OPTS, icon: 'truck' },
      { name: 'rntrcTac', label: 'RNTRC do contratado', type: 'text', req: 1, span: 6, ph: '000000000' }
    ] },
    { title: 'Operação', desc: 'Origem, destino e período', icon: 'route', fields: [
      { name: 'origem', label: 'Origem', type: 'select', req: 1, span: 6, searchable: 1, options: CID_OPTS, icon: 'mapPin' },
      { name: 'destino', label: 'Destino', type: 'select', req: 1, span: 6, searchable: 1, options: CID_OPTS, icon: 'flag' },
      { name: 'inicio', label: 'Início da operação', type: 'date', req: 1, span: 4 },
      { name: 'fim', label: 'Término previsto', type: 'date', req: 1, span: 4 },
      { name: 'peso', label: 'Peso da carga', type: 'text', span: 4, suffix: 'kg', num: 1, ph: '0' },
      { name: 'carga', label: 'Natureza da carga', type: 'select', span: 12, options: () => opts(CARGAS) }
    ] },
    { title: 'Valores e pagamento', desc: 'Frete, adiantamento e meio de pagamento', icon: 'wallet', fields: [
      { name: 'frete', label: 'Valor do frete', type: 'money', req: 1, span: 4 },
      { name: 'adiantamento', label: 'Adiantamento', type: 'money', span: 4 },
      { name: 'pedagio', label: 'Vale-pedágio', type: 'money', span: 4 },
      { name: 'formaPag', label: 'Forma de pagamento', type: 'select', req: 1, span: 6, options: () => opts(PAGAMENTOS_CIOT) },
      { name: 'chavePix', label: 'Chave PIX / conta do TAC', type: 'text', span: 6, ph: 'CPF, e-mail ou telefone' }
    ] }
  ]
};

const TIPS = {
  nfe: 'A alíquota de ICMS é calculada automaticamente: 18% para operações internas (SP) e 12% para interestaduais.',
  nfse: 'O ISS retido pelo tomador é deduzido do valor líquido a receber.',
  cte: 'Vincule as NF-e transportadas — a chave de cada nota é incluída automaticamente no XML do CT-e.',
  mdfe: 'O MDF-e deve ser encerrado após a entrega. Manifestos abertos impedem novas emissões para a mesma placa.',
  ciot: 'O adiantamento não pode ultrapassar 70% do valor do frete contratado (Resolução ANTT).'
};

const W = { type: null, step: 0, data: {}, errors: {}, maxStep: 0, done: false, prefillFrom: null };

function wizDefaults(type) {
  const today = toISO(TODAY);
  switch (type) {
    case 'nfe': return { natureza: '', serie: '1', tipo: '1', finalidade: 'Normal', emissao: today, presenca: '9 · Operação não presencial, outros', consumidor: false, cliente: '', indIE: '1 · Contribuinte ICMS', email: '', itens: [], modFrete: '0 · Por conta do emitente (CIF)', veiculo: '', volumes: '', pesoBruto: '', frete: '', seguro: '', desconto: '', pagamento: 'Boleto bancário', vencimento: toISO(new Date(+TODAY + 28 * DAY)), infCpl: '' };
    case 'nfse': return { competencia: today, municipio: 'Campinas/SP', servico: '', descricao: '', cliente: '', email: '', valorServ: '', deducoes: '', aliq: '5%', regime: 'Tributável no município', issRetido: false, irrf: '', csll: '', inss: '' };
    case 'cte': return { cfop: '', emissao: today, tipoServ: 'normal', tomadorTipo: 'Remetente', origem: 'Campinas/SP', destino: '', remetente: '', cliente: '', produto: '', peso: '', valorCarga: '', nfes: [], fretePeso: '', pedagio: '', gris: '', adValorem: '', cst: '00 · Tributação normal', aliqIcms: '12%', rntrc: EMPRESA.rntrc, obs: '' };
    case 'mdfe': return { ufIni: 'SP', munCarrega: 'Campinas/SP', ufFim: '', percurso: ['SP'], inicio: today, tipoCarga: 'Granel sólido', veiculo: '', reboque: 'Sem reboque', motorista: '', rntrc: EMPRESA.rntrc, ctes: [], seguradora: 'Porto Seguro Cia. de Seguros', apolice: '', averbacao: '', produtoPred: '', ciotRef: '', infCpl: '' };
    case 'ciot': return { motorista: '', tipoTac: 'TAC-Agregado', veiculo: '', rntrcTac: '', origem: 'Campinas/SP', destino: '', inicio: today, fim: toISO(new Date(+TODAY + 3 * DAY)), peso: '', carga: CARGAS[0], frete: '', adiantamento: '', pedagio: '', formaPag: 'PIX', chavePix: '' };
  }
}
function wizSample(type) {
  const nfes = DB.nfe.filter(d => d.status === 'autorizada').slice(0, 2).map(d => d.id);
  const ctes = DB.cte.filter(d => d.status === 'autorizada').slice(0, 2).map(d => d.id);
  switch (type) {
    case 'nfe': return { natureza: 'Venda de produção do estabelecimento', cliente: '7', email: CLIENTES[7].email, itens: [{ cod: 'SOJ-001', desc: PRODUTOS[0].desc, un: 'TON', ncm: PRODUTOS[0].ncm, qtd: '32', preco: '2.150,00' }, { cod: 'FAR-046', desc: PRODUTOS[2].desc, un: 'TON', ncm: PRODUTOS[2].ncm, qtd: '12', preco: '1.980,00' }], veiculo: '0', volumes: '44', pesoBruto: '44.000', frete: '4.850,00', seguro: '320,00', infCpl: 'Pedido de compra nº 88421 · Entrega no armazém 3 · Horário de recebimento das 7h às 17h.' };
    case 'nfse': return { servico: '11.04', descricao: 'Serviço de armazenagem de 1.200 toneladas de soja em grãos no armazém de Paranaguá/PR, referente ao período de 01 a 28 de dezembro, conforme contrato de armazenagem nº 2026/118.', cliente: '13', email: CLIENTES[13].email, valorServ: '18.600,00', irrf: '279,00' };
    case 'cte': return { cfop: '6353', destino: 'Rio Verde/GO', remetente: '3', cliente: '7', produto: 'Soja em grãos', peso: '44.000', valorCarga: '92.560,00', nfes, fretePeso: '8.120,00', pedagio: '612,40', gris: '185,12', adValorem: '277,68' };
    case 'mdfe': return { ufFim: 'GO', percurso: ['SP', 'MG', 'GO'], veiculo: '0', reboque: REBOQUES[0], motorista: '0', ctes, apolice: '1180045527', averbacao: '0001284466190', produtoPred: 'Soja em grãos' };
    case 'ciot': return { motorista: '0', veiculo: '0', rntrcTac: MOTORISTAS[0].rntrc, destino: 'Rio Verde/GO', peso: '44.000', carga: 'Soja em grãos', frete: '8.000,00', adiantamento: '3.200,00', pedagio: '612,40', chavePix: MOTORISTAS[0].cpf };
  }
}
function prefillFromDoc(d) {
  const ci = d.parte ? String(CLIENTES.indexOf(d.parte)) : '';
  switch (d.type) {
    case 'nfe': return { natureza: d.natureza.nome, cliente: ci, email: d.parte.email, itens: d.itens.map(it => ({ cod: it.cod, desc: it.desc, un: it.un, ncm: it.ncm, qtd: String(it.qtd), preco: moneyStr(it.preco) })) };
    case 'nfse': return { servico: d.servico.cod, cliente: ci, valorServ: moneyStr(d.valor), aliq: d.aliq + '%', descricao: d.servico.desc };
    case 'cte': return { cfop: d.cfop, origem: d.origem.join('/'), destino: d.destino.join('/'), remetente: String(CLIENTES.indexOf(d.remetente)), cliente: String(CLIENTES.indexOf(d.destinatario)), produto: d.produto, peso: fmtNum(d.peso), valorCarga: moneyStr(d.valorCarga), fretePeso: moneyStr(d.valor) };
    case 'mdfe': return { ufIni: d.origem[1], munCarrega: d.origem.join('/'), ufFim: d.destino[1], percurso: d.percurso.slice(), veiculo: String(VEICULOS.indexOf(d.veiculo)), motorista: String(MOTORISTAS.indexOf(d.motorista)), produtoPred: d.produto };
    case 'ciot': return { motorista: String(MOTORISTAS.indexOf(d.motorista)), veiculo: String(VEICULOS.indexOf(d.veiculo)), rntrcTac: d.motorista.rntrc, origem: d.origem.join('/'), destino: d.destino.join('/'), frete: moneyStr(d.valor), adiantamento: moneyStr(d.adiantamento), pedagio: moneyStr(d.pedagio), formaPag: d.pagamento };
  }
}

const itemTotal = it => parseMoney(it.qtd) * parseMoney(it.preco);
const itemsSum = () => (W.data.itens || []).reduce((s, it) => s + itemTotal(it), 0);
const optsOf = f => typeof f.options === 'function' ? f.options() : (f.options || []);

function wizCalc(type, d) {
  const m = parseMoney;
  switch (type) {
    case 'nfe': {
      const prod = itemsSum(), frete = m(d.frete), seg = m(d.seguro), desc = m(d.desconto);
      const cli = d.cliente !== '' ? CLIENTES[+d.cliente] : null, aliq = cli && cli.uf !== 'SP' ? 12 : 18;
      const total = prod + frete + seg - desc;
      return { party: cli?.nome, partyLabel: 'Destinatário', rows: [['Produtos', fmtBRL(prod)], ['Frete', fmtBRL(frete)], ['Seguro', fmtBRL(seg)], ['Desconto', '− ' + fmtBRL(desc)], [`ICMS estimado (${aliq}%)`, fmtBRL(total * aliq / 100), 1]], total: ['Valor total da nota', total] };
    }
    case 'nfse': {
      const v = m(d.valorServ), ded = m(d.deducoes), aliq = parseFloat(d.aliq) || 0, base = Math.max(0, v - ded), iss = base * aliq / 100;
      const ret = m(d.irrf) + m(d.csll) + m(d.inss) + (d.issRetido ? iss : 0);
      return { party: d.cliente !== '' ? CLIENTES[+d.cliente].nome : null, partyLabel: 'Tomador', rows: [['Valor dos serviços', fmtBRL(v)], ['Deduções', '− ' + fmtBRL(ded)], ['Base de cálculo', fmtBRL(base)], [`ISS (${aliq}%)${d.issRetido ? ' · retido' : ''}`, fmtBRL(iss), 1], ['Retenções', '− ' + fmtBRL(ret)]], total: ['Valor líquido', v - ret] };
    }
    case 'cte': {
      const comp = m(d.fretePeso) + m(d.pedagio) + m(d.gris) + m(d.adValorem), aliq = parseFloat(d.aliqIcms) || 0;
      return { party: d.cliente !== '' ? CLIENTES[+d.cliente].nome : null, partyLabel: 'Destinatário', route: d.origem && d.destino ? [d.origem, d.destino] : null, rows: [['Frete peso', fmtBRL(m(d.fretePeso))], ['Pedágio', fmtBRL(m(d.pedagio))], ['GRIS + Ad valorem', fmtBRL(m(d.gris) + m(d.adValorem))], [`ICMS (${aliq}%)`, fmtBRL(comp * aliq / 100), 1], ['NF-e vinculadas', (d.nfes || []).length]], total: ['Valor da prestação', comp] };
    }
    case 'mdfe': {
      const ctes = (d.ctes || []).map(findDoc).filter(Boolean);
      const peso = ctes.reduce((s, x) => s + x.peso, 0), valor = ctes.reduce((s, x) => s + x.valorCarga, 0);
      const mot = d.motorista !== '' ? MOTORISTAS[+d.motorista].nome : null;
      return { party: mot, partyLabel: 'Condutor', perc: d.percurso, rows: [['CT-e vinculados', ctes.length], ['Peso total', fmtNum(peso) + ' kg'], ['Veículo', d.veiculo !== '' ? VEICULOS[+d.veiculo].placa : '—'], ['UFs no percurso', (d.percurso || []).length]], total: ['Valor total da carga', valor] };
    }
    case 'ciot': {
      const fr = m(d.frete), ad = m(d.adiantamento), pd = m(d.pedagio);
      return { party: d.motorista !== '' ? MOTORISTAS[+d.motorista].nome : null, partyLabel: 'Contratado', route: d.origem && d.destino ? [d.origem, d.destino] : null, rows: [['Frete contratado', fmtBRL(fr)], ['Adiantamento', fmtBRL(ad) + (fr ? ` · ${Math.round(ad / fr * 100)}%` : '')], ['Saldo a pagar', fmtBRL(fr - ad)], ['Vale-pedágio', fmtBRL(pd)]], total: ['Valor total da operação', fr + pd] };
    }
  }
}

/* ---------------- Render ---------------- */
Views.wizard = function (root, type) {
  const D = DOCS[type];
  if (!D) { location.hash = '#/dashboard'; return; }
  if (W.type !== type || W.done || W.prefillFrom) {
    Object.assign(W, { type, step: 0, data: wizDefaults(type), errors: {}, maxStep: 0, done: false });
    if (W.prefillFrom && W.prefillFrom.type === type) { Object.assign(W.data, prefillFromDoc(W.prefillFrom)); W.maxStep = WIZ[type].length; }
    W.prefillFrom = null;
  }
  App.onDataChange = null;
  const steps = WIZ[type], total = steps.length + 1;

  root.innerHTML = `
  <div class="page-head" style="--accent:${D.color}">
    <div class="doc-title"><div class="doc-badge">${icon(D.icon, 26)}</div><div><div class="eyebrow">Nova emissão · ${D.modelo}</div><h1>Emitir ${D.sigla}</h1><p class="sub">${D.nome} · ${App.ambiente === 'producao' ? 'Ambiente de produção' : 'Ambiente de homologação'}</p></div></div>
    <div class="head-actions">
      <button class="btn ghost" id="wSample">${icon('sparkles', 16)}Preencher exemplo</button>
      <button class="btn ghost" id="wDraft">${icon('save', 16)}Salvar rascunho</button>
      <button class="icon-btn bordered" id="wDiscard" data-tip="Descartar emissão">${icon('trash', 16)}</button>
    </div>
  </div>
  <div class="wiz" style="--accent:${D.color}">
    <aside class="wiz-steps card" id="wSteps"></aside>
    <section class="wiz-main card">
      <div class="wiz-head" id="wHead"></div>
      <div class="wiz-body" id="wBody"></div>
      <div class="wiz-foot"><button class="btn ghost" id="wPrev">${icon('arrowLeft', 16)}Voltar</button><div class="wiz-progress"><i id="wProg"></i></div><button class="btn primary accent" id="wNext"></button></div>
    </section>
    <aside class="wiz-summary" id="wSum"></aside>
  </div>`;

  const body = $('#wBody', root);

  function renderSteps() {
    const all = [...steps, { title: 'Revisão e transmissão', desc: 'Conferência final', icon: 'send' }];
    $('#wSteps', root).innerHTML = `<div class="steps-title">Etapas da emissão</div>` + all.map((s, i) => {
      const state = i === W.step ? 'current' : i < W.step || i <= W.maxStep && i !== W.step && stepValid(i, true) ? 'done' : '';
      const err = i < steps.length && Object.keys(W.errors).some(k => steps[i].fields.some(f => f.name === k));
      return `<button class="step ${state} ${err ? 'err' : ''}" data-step="${i}" ${i > W.maxStep ? 'disabled' : ''}><span class="step-n">${state === 'done' && !err ? icon('check', 14) : err ? icon('alert', 13) : i + 1}</span><span class="step-txt"><strong>${s.title}</strong><small>${s.desc}</small></span></button>`;
    }).join('');
    $('#wProg', root).style.width = ((W.step + 1) / total * 100) + '%';
  }

  function fieldHTML(f) {
    const v = W.data[f.name] ?? '', err = W.errors[f.name];
    let c = '';
    switch (f.type) {
      case 'text': case 'money':
        c = `<div class="input ${f.icon ? 'has-ic' : ''} ${err ? 'invalid' : ''}">${f.icon ? icon(f.icon, 16) : ''}${f.type === 'money' ? '<span class="pre">R$</span>' : ''}<input data-f="${f.name}" ${f.type === 'money' ? 'data-money inputmode="decimal"' : ''} ${f.num ? 'inputmode="decimal"' : ''} value="${esc(v)}" placeholder="${esc(f.ph || (f.type === 'money' ? '0,00' : ''))}" autocomplete="off" spellcheck="false" maxlength="${f.max || 120}">${f.suffix ? `<em>${f.suffix}</em>` : ''}</div>`; break;
      case 'textarea':
        c = `<div class="textarea ${err ? 'invalid' : ''}"><textarea data-f="${f.name}" rows="4" maxlength="${f.max || 500}" placeholder="${esc(f.ph || '')}" spellcheck="false">${esc(v)}</textarea><span class="counter" data-cnt="${f.name}">${String(v).length}/${f.max || 500}</span></div>`; break;
      case 'select':
        c = UI.select({ value: v, placeholder: f.ph || 'Selecione', searchable: f.searchable, icon: f.icon, popWidth: f.popWidth, invalid: !!err, options: optsOf(f), onChange: val => setVal(f.name, val, true) }); break;
      case 'date':
        c = UI.date({ value: v, invalid: !!err, onChange: val => setVal(f.name, val, true) }); break;
      case 'seg':
        c = UI.seg({ field: f.name, value: v, options: optsOf(f) }); break;
      case 'toggle':
        c = `<div class="toggle-row">${UI.toggle({ on: !!v, field: f.name })}<span>${v ? 'Sim' : 'Não'}${f.hint ? ` · <em>${f.hint}</em>` : ''}</span></div>`; break;
      case 'party': {
        const cli = v !== '' ? CLIENTES[+v] : null;
        c = UI.select({ value: v, placeholder: 'Pesquisar por nome ou CNPJ', searchable: true, icon: 'search', popWidth: 420, invalid: !!err, options: CLI_OPTS(), onChange: val => setVal(f.name, val, true) })
          + (cli ? `<div class="party-card">${avatar(cli.nome, 'lg')}<div class="pc-main"><strong>${esc(cli.nome)}</strong><span>CNPJ ${cli.doc} · IE ${cli.ie}</span><span>${esc(cli.end)} · ${cli.cidade}/${cli.uf}</span></div><span class="pill success">${icon('check', 12)}Cadastro ativo na SEFAZ</span></div>`
            : `<div class="party-empty">${icon('building', 18)}<span>Nenhum cadastro selecionado. Os dados fiscais serão preenchidos automaticamente.</span></div>`);
        break;
      }
      case 'items': {
        const items = W.data.itens;
        c = `<div class="items ${err ? 'invalid' : ''}">
          ${items.length ? `<div class="items-head"><span>Produto</span><span>Quantidade</span><span>Valor unitário</span><span class="r">Total</span><span></span></div>` : ''}
          ${items.map((it, i) => `<div class="item-row">
            <div class="ir-prod">${UI.select({ value: it.cod, searchable: true, placeholder: 'Selecione o produto', options: PROD_OPTS(), popWidth: 420, onChange: val => { const p = PRODUTOS.find(x => x.cod === val); Object.assign(it, { cod: p.cod, desc: p.desc, un: p.un, ncm: p.ncm, preco: moneyStr(p.preco) }); clearErr('itens'); renderBody(); renderSummary(); } })}</div>
            <div class="input sm"><input data-item="${i}" data-k="qtd" value="${esc(it.qtd)}" inputmode="decimal" autocomplete="off" placeholder="0"><em>${it.un || ''}</em></div>
            <div class="input sm"><span class="pre">R$</span><input data-item="${i}" data-k="preco" data-money value="${esc(it.preco)}" inputmode="decimal" autocomplete="off" placeholder="0,00"></div>
            <div class="item-total" data-total="${i}">${fmtBRL(itemTotal(it))}</div>
            <button class="icon-btn sm" data-rmitem="${i}" data-tip="Remover">${icon('trash', 15)}</button></div>`).join('')}
          ${items.length ? '' : `<div class="items-empty">${icon('package', 26)}<strong>Nenhum produto adicionado</strong><span>Adicione os itens que compõem a nota fiscal.</span></div>`}
          <div class="items-foot"><button class="btn soft sm" data-additem>${icon('plus', 15)}Adicionar produto</button><div class="items-sum">Total dos produtos <strong data-itemsum>${fmtBRL(itemsSum())}</strong></div></div></div>`;
        break;
      }
      case 'links': {
        const src = DB[f.source].filter(d => isValid(d.status)).slice(0, 8), sel = W.data[f.name] || [];
        c = `<div class="links ${err ? 'invalid' : ''}"><div class="links-head"><span>${sel.length} de ${src.length} selecionados</span><button class="link-btn" data-linkall="${f.name}">${sel.length === src.length ? 'Desmarcar todos' : 'Selecionar todos'}</button></div>${src.map(d => `<div class="link-row ${sel.includes(d.id) ? 'on' : ''}" data-link="${d.id}" data-lf="${f.name}">${UI.check(sel.includes(d.id))}${typeChip(d.type)}<div class="lr-main"><strong>${docTitle(d)}</strong><span>${esc(partyName(d))}${d.type === 'cte' ? ` · ${d.origem[0]} → ${d.destino[0]}` : ''}</span></div><span class="lr-meta">${d.type === 'cte' ? fmtNum(d.peso) + ' kg' : fmtDate(d.emissao)}</span><strong class="money">${fmtBRL(d.type === 'cte' ? d.valorCarga : d.valor)}</strong></div>`).join('')}</div>`;
        break;
      }
      case 'chips': {
        const sel = W.data[f.name] || [];
        c = `<div class="chips">${UFS.map(u => `<button type="button" class="chip-opt ${sel.includes(u) ? 'on' : ''}" data-chip="${u}" data-cf="${f.name}">${u}${sel.includes(u) ? `<em>${sel.indexOf(u) + 1}</em>` : ''}</button>`).join('')}</div>
          ${sel.length ? `<div class="perc big">${sel.map((u, i) => `${i ? '<i></i>' : ''}<span>${u}</span>`).join('')}</div>` : ''}`;
        break;
      }
    }
    return `<div class="field span-${f.span || 6} ${err ? 'has-err' : ''}" data-field-wrap="${f.name}"><label>${f.label}${f.req ? ' <em>*</em>' : ''}</label>${c}
      ${err ? `<div class="err-msg">${icon('alert', 13)}${err}</div>` : f.hint && f.type !== 'toggle' ? `<div class="hint">${f.hint}</div>` : ''}</div>`;
  }

  const displayVal = (f, v) => {
    if (f.type === 'party') return v !== '' ? CLIENTES[+v].nome : '—';
    if (f.type === 'select' || f.type === 'seg') { const o = optsOf(f).find(x => String(x.value) === String(v)); return o ? o.label : '—'; }
    if (f.type === 'date') return v ? fmtShort(v) : '—';
    if (f.type === 'toggle') return v ? 'Sim' : 'Não';
    if (f.type === 'money') return v ? fmtBRL(parseMoney(v)) : '—';
    if (f.type === 'items') return `${W.data.itens.length} produto(s) · ${fmtBRL(itemsSum())}`;
    if (f.type === 'links') return `${(v || []).length} documento(s) vinculados`;
    if (f.type === 'chips') return (v || []).join(' › ') || '—';
    return v ? v + (f.suffix ? ' ' + f.suffix : '') : '—';
  };

  function renderReview() {
    const checks = [
      ['Estrutura do XML validada', 'Leiaute oficial e regras de negócio'],
      ['Certificado digital válido', `${CERT.tipo} · vence em ${fmtDate(CERT.validade)}`],
      [`${D.orgao} disponível`, 'Serviço operando normalmente'],
      ['Totais conferidos', 'Somatórios e tributos recalculados']
    ];
    return `<div class="review">
      <div class="checks">${checks.map(c => `<div class="chk">${icon('checkCircle', 18)}<div><strong>${c[0]}</strong><small>${c[1]}</small></div></div>`).join('')}</div>
      ${steps.map((s, i) => `<div class="rv-card"><div class="rv-head"><span class="rv-ic">${icon(s.icon, 16)}</span><strong>${s.title}</strong><button class="link-btn" data-goto="${i}">${icon('edit', 14)}Editar</button></div>
        <div class="rv-grid">${s.fields.filter(f => f.type !== 'textarea' || W.data[f.name]).map(f => `<div class="rv-f ${f.span === 12 ? 'full' : ''}"><small>${f.label}</small><span>${esc(displayVal(f, W.data[f.name]))}</span></div>`).join('')}</div></div>`).join('')}
      ${App.ambiente === 'homologacao' ? `<div class="callout info">${icon('info', 18)}<div><strong>Ambiente de homologação</strong><span>Este documento será transmitido sem valor fiscal, apenas para testes e demonstração.</span></div></div>` : ''}
    </div>`;
  }

  function renderBody() {
    const isRev = W.step === steps.length;
    const s = isRev ? { title: 'Revisão e transmissão', desc: 'Confira as informações antes de enviar ao órgão autorizador', icon: 'send' } : steps[W.step];
    $('#wHead', root).innerHTML = `<span class="wiz-ic">${icon(s.icon, 20)}</span><div><span class="step-count">Etapa ${W.step + 1} de ${total}</span><h2>${s.title}</h2><p>${s.desc}</p></div>`;
    body.innerHTML = isRev ? renderReview() : `<div class="fgrid">${s.fields.map(fieldHTML).join('')}</div>`;
    $('#wPrev', root).style.visibility = W.step === 0 ? 'hidden' : 'visible';
    $('#wNext', root).innerHTML = isRev ? `${icon('send', 16)}Transmitir ${D.sigla}` : `Continuar${icon('arrowRight', 16)}`;
    renderSteps();
  }

  function renderSummary() {
    const c = wizCalc(type, W.data);
    $('#wSum', root).innerHTML = `<div class="card sum">
      <div class="sum-top"><span class="doc-badge sm">${icon(D.icon, 18)}</span><div><small>Pré-visualização</small><strong>${D.sigla}${W.data.serie ? ' · Série ' + W.data.serie : ''}</strong></div><span class="env-tag ${App.ambiente}">${App.ambiente === 'producao' ? 'Produção' : 'Homologação'}</span></div>
      <div class="sum-party"><small>${c.partyLabel}</small>${c.party ? `<div class="sp-row">${avatar(c.party)}<strong>${esc(c.party)}</strong></div>` : `<span class="muted">Não informado</span>`}</div>
      ${c.route ? `<div class="sum-route"><span>${esc(c.route[0])}</span>${icon('arrowRight', 14)}<span>${esc(c.route[1])}</span></div>` : ''}
      ${c.perc && c.perc.length ? `<div class="perc">${c.perc.map((u, i) => `${i ? '<i></i>' : ''}<span>${u}</span>`).join('')}</div>` : ''}
      <div class="sum-rows">${c.rows.map(r => `<div class="${r[2] ? 'muted' : ''}"><span>${r[0]}</span><strong>${r[1]}</strong></div>`).join('')}</div>
      <div class="sum-total"><small>${c.total[0]}</small><strong>${fmtBRL(c.total[1])}</strong></div>
    </div>
    <div class="sum-tip">${icon('info', 16)}<span>${TIPS[type]}</span></div>`;
  }

  function setVal(name, val, rerender) {
    W.data[name] = val; clearErr(name);
    if (type === 'mdfe' && (name === 'ufIni' || name === 'ufFim') && W.data.ufIni && W.data.ufFim) W.data.percurso = percursoFor(W.data.ufIni, W.data.ufFim);
    if (type === 'ciot' && name === 'motorista' && val !== '') W.data.rntrcTac = MOTORISTAS[+val].rntrc;
    if (type === 'cte' && (name === 'origem' || name === 'destino') && W.data.origem && W.data.destino) W.data.cfop = W.data.origem.split('/')[1] === W.data.destino.split('/')[1] ? '5353' : '6353';
    if (name === 'cliente' && val !== '' && 'email' in W.data) W.data.email = CLIENTES[+val].email;
    if (rerender) renderBody();
    renderSummary();
  }
  function clearErr(name) {
    if (!W.errors[name]) return;
    delete W.errors[name];
    const wrap = body.querySelector(`[data-field-wrap="${name}"]`);
    if (wrap) { wrap.classList.remove('has-err'); wrap.querySelector('.err-msg')?.remove(); wrap.querySelectorAll('.invalid').forEach(x => x.classList.remove('invalid')); }
    renderSteps();
  }
  function stepValid(i, silent) {
    if (i >= steps.length) return true;
    const errs = {};
    steps[i].fields.forEach(f => {
      if (!f.req) return;
      const v = W.data[f.name];
      if (f.type === 'items') { if (!v.length) errs[f.name] = 'Adicione ao menos um produto'; else if (v.some(it => !it.cod || parseMoney(it.qtd) <= 0)) errs[f.name] = 'Todos os itens precisam de produto e quantidade'; }
      else if (f.type === 'links') { if (!(v || []).length) errs[f.name] = 'Vincule ao menos um documento'; }
      else if (f.type === 'money') { if (parseMoney(v) <= 0) errs[f.name] = 'Informe um valor maior que zero'; }
      else if (f.type === 'textarea') { if (String(v || '').trim().length < 10) errs[f.name] = 'Descreva com pelo menos 10 caracteres'; }
      else if (v === '' || v == null) errs[f.name] = f.type === 'party' ? 'Selecione um cadastro' : 'Campo obrigatório';
    });
    if (type === 'ciot' && i === 2 && parseMoney(W.data.adiantamento) > parseMoney(W.data.frete) * .7) errs.adiantamento = 'O adiantamento não pode ultrapassar 70% do frete';
    if (type === 'cte' && i === 0 && W.data.origem && W.data.origem === W.data.destino) errs.destino = 'O término deve ser diferente do início';
    if (!silent) { steps[i].fields.forEach(f => delete W.errors[f.name]); delete W.errors.adiantamento; Object.assign(W.errors, errs); }
    return !Object.keys(errs).length;
  }
  function go(i) {
    W.step = i; W.maxStep = Math.max(W.maxStep, i);
    renderBody();
    $('#view').scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------- eventos ---------------- */
  body.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.f) {
      W.data[t.dataset.f] = t.value; clearErr(t.dataset.f);
      const cnt = body.querySelector(`[data-cnt="${t.dataset.f}"]`); if (cnt) cnt.textContent = `${t.value.length}/${t.maxLength}`;
      renderSummary();
    }
    if (t.dataset.item !== undefined) {
      const it = W.data.itens[+t.dataset.item]; it[t.dataset.k] = t.value;
      body.querySelector(`[data-total="${t.dataset.item}"]`).textContent = fmtBRL(itemTotal(it));
      body.querySelector('[data-itemsum]').textContent = fmtBRL(itemsSum());
      renderSummary();
    }
  });
  body.addEventListener('focusout', e => {
    const t = e.target;
    if (t.hasAttribute && t.hasAttribute('data-money') && t.value.trim()) {
      t.value = moneyStr(parseMoney(t.value));
      if (t.dataset.f) W.data[t.dataset.f] = t.value;
      if (t.dataset.item !== undefined) W.data.itens[+t.dataset.item].preco = t.value;
    }
  });
  body.addEventListener('ui-seg', e => setVal(e.detail.field, e.detail.value, false));
  body.addEventListener('ui-toggle', e => setVal(e.detail.field, e.detail.on, true));
  body.addEventListener('click', e => {
    if (e.target.closest('[data-additem]')) { W.data.itens.push({ cod: '', desc: '', un: '', qtd: '1', preco: '' }); clearErr('itens'); renderBody(); renderSummary(); return; }
    const rm = e.target.closest('[data-rmitem]'); if (rm) { W.data.itens.splice(+rm.dataset.rmitem, 1); renderBody(); renderSummary(); return; }
    const la = e.target.closest('[data-linkall]');
    if (la) { const f = la.dataset.linkall, src = DB[f === 'nfes' ? 'nfe' : 'cte'].filter(d => isValid(d.status)).slice(0, 8).map(d => d.id); W.data[f] = (W.data[f] || []).length === src.length ? [] : src; clearErr(f); autoFill(f); renderBody(); renderSummary(); return; }
    const lk = e.target.closest('[data-link]');
    if (lk) { const f = lk.dataset.lf, id = lk.dataset.link, arr = W.data[f] = W.data[f] || []; const ix = arr.indexOf(id); ix >= 0 ? arr.splice(ix, 1) : arr.push(id); clearErr(f); autoFill(f); renderBody(); renderSummary(); return; }
    const ch = e.target.closest('[data-chip]');
    if (ch) { const f = ch.dataset.cf, u = ch.dataset.chip, arr = W.data[f]; const ix = arr.indexOf(u); ix >= 0 ? arr.splice(ix, 1) : arr.push(u); renderBody(); renderSummary(); return; }
    const gt = e.target.closest('[data-goto]'); if (gt) go(+gt.dataset.goto);
  });
  function autoFill(f) {
    if (type === 'cte' && f === 'nfes') {
      const docs = W.data.nfes.map(findDoc).filter(Boolean);
      if (docs.length) { const v = docs.reduce((s, d) => s + d.valor, 0); W.data.valorCarga = moneyStr(v); const peso = docs.reduce((s, d) => s + d.itens.filter(i => i.un === 'TON').reduce((a, i) => a + i.qtd * 1000, 0), 0); if (peso) W.data.peso = fmtNum(peso); if (!W.data.produto) W.data.produto = docs[0].itens[0].desc; }
    }
    if (type === 'mdfe' && f === 'ctes' && !W.data.produtoPred) { const d0 = findDoc(W.data.ctes[0]); if (d0) W.data.produtoPred = d0.produto; }
  }
  $('#wSteps', root).addEventListener('click', e => { const s = e.target.closest('[data-step]'); if (s && !s.disabled) go(+s.dataset.step); });
  $('#wPrev', root).onclick = () => W.step > 0 && go(W.step - 1);
  $('#wNext', root).onclick = () => {
    if (W.step < steps.length) {
      if (!stepValid(W.step)) {
        renderBody();
        const n = Object.keys(W.errors).length;
        toast({ title: 'Revise os campos destacados', msg: `${n} ${n > 1 ? 'campos precisam' : 'campo precisa'} de atenção nesta etapa`, tone: 'warning' });
        body.querySelector('.has-err')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      go(W.step + 1);
      return;
    }
    for (let i = 0; i < steps.length; i++) if (!stepValid(i)) { go(i); toast({ title: 'Existem pendências', msg: `Revise a etapa “${steps[i].title}”`, tone: 'warning' }); return; }
    transmit();
  };
  $('#wSample', root).onclick = () => {
    Object.assign(W.data, wizSample(type)); W.errors = {}; W.maxStep = steps.length;
    renderBody(); renderSummary();
    toast({ title: 'Dados de exemplo preenchidos', msg: 'Navegue pelas etapas ou vá direto para a revisão', tone: 'info' });
  };
  $('#wDraft', root).onclick = () => toast({ title: 'Rascunho salvo', msg: `${D.sigla} salvo às ${fmtTime(new Date())} · disponível para continuar depois` });
  $('#wDiscard', root).onclick = async () => {
    const ok = await Modal.confirm({ title: 'Descartar emissão?', subtitle: 'Todas as informações preenchidas serão perdidas.', icon: 'trash', tone: 'danger', danger: true, confirmLabel: 'Descartar', confirmIcon: 'trash' });
    if (!ok) return;
    Object.assign(W, { data: wizDefaults(type), step: 0, errors: {}, maxStep: 0 });
    renderBody(); renderSummary();
    toast({ title: 'Emissão descartada', tone: 'info' });
  };

  function transmit() {
    runTransmission(type, {
      title: `Transmitindo ${D.sigla}`,
      onSuccess(ref) {
        const doc = buildDoc(type);
        W.done = true;
        renderSidebar();
        txSuccess(ref, doc, type === 'ciot' ? 'CIOT gerado com sucesso' : `${D.sigla} autorizada com sucesso`.replace('MDF-e autorizada', 'MDF-e autorizado'), [{ label: 'Nova emissão', icon: 'plus', onClick: () => { W.done = true; Views.wizard(root, type); } }]);
      }
    });
  }

  renderBody();
  renderSummary();
};

function buildDoc(type) {
  const d = W.data, list = DB[type], c = wizCalc(type, d);
  const numero = Math.max(...list.map(x => x.numero)) + 1;
  const doc = { type, numero, id: type + '-' + numero, serie: d.serie || 1, emissao: new Date(), status: 'autorizada', events: [], _new: true, autor: 'Marina Andrade', origemSis: 'Emissão manual' };
  const city = v => v ? v.split('/') : ['Campinas', 'SP'];
  switch (type) {
    case 'nfe': {
      const cli = CLIENTES[+d.cliente], nat = NATUREZAS.find(n => n.nome === d.natureza) || NATUREZAS[0];
      Object.assign(doc, { parte: cli, natureza: nat, cfop: cli.uf === 'SP' ? nat.cfop[0] : nat.cfop[1], itens: d.itens.map(it => { const p = PRODUTOS.find(x => x.cod === it.cod); return { ...p, qtd: parseMoney(it.qtd), preco: parseMoney(it.preco), total: itemTotal(it) }; }), valor: c.total[1] });
      break;
    }
    case 'nfse': Object.assign(doc, { serie: 'NFS', parte: CLIENTES[+d.cliente], servico: SERVICOS.find(s => s.cod === d.servico), aliq: parseFloat(d.aliq), valor: parseMoney(d.valorServ), municipio: d.municipio }); break;
    case 'cte': Object.assign(doc, { parte: CLIENTES[+d.cliente], remetente: CLIENTES[+d.remetente], destinatario: CLIENTES[+d.cliente], origem: city(d.origem), destino: city(d.destino), peso: parseMoney(d.peso) * (String(d.peso).includes(',') ? 1 : 1), valorCarga: parseMoney(d.valorCarga), valor: c.total[1], nfes: d.nfes.length, produto: d.produto, cfop: d.cfop }); doc.peso = parseInt(String(d.peso).replace(/\D/g, '')) || 0; break;
    case 'mdfe': {
      const ctes = d.ctes.map(findDoc).filter(Boolean);
      Object.assign(doc, { origem: city(d.munCarrega), destino: ctes[0] ? ctes[0].destino : [UF_NOMES[d.ufFim], d.ufFim], percurso: d.percurso.length ? d.percurso : percursoFor(d.ufIni, d.ufFim), veiculo: VEICULOS[+d.veiculo], motorista: MOTORISTAS[+d.motorista], qtdCte: ctes.length, qtdNfe: ctes.reduce((s, x) => s + x.nfes, 0), peso: ctes.reduce((s, x) => s + x.peso, 0), valor: c.total[1], produto: d.produtoPred || 'Carga geral' });
      break;
    }
    case 'ciot': {
      const m = MOTORISTAS[+d.motorista];
      Object.assign(doc, { serie: '—', parte: { nome: m.nome, doc: m.cpf, cidade: '', uf: m.uf }, motorista: m, veiculo: VEICULOS[+d.veiculo], origem: city(d.origem), destino: city(d.destino), valor: parseMoney(d.frete), adiantamento: parseMoney(d.adiantamento), pedagio: parseMoney(d.pedagio), pagamento: d.formaPag, codigo: digits(12), verif: digits(4), tipoTac: d.tipoTac });
      break;
    }
  }
  doc.protocolo = (type === 'ciot' ? '9' : '1352') + digits(11);
  finalizeDoc(doc);
  list.unshift(doc);
  setTimeout(() => { doc._new = false; }, 8000);
  return doc;
}
