/* ==========================================================
   Nexo Fiscal · Massa de dados de demonstração
   ========================================================== */
const TODAY = new Date();
const DAY = 864e5;

function mulberry(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const R = mulberry(20261228);
const pick = a => a[Math.floor(R() * a.length)];
const rnd = (a, b) => a + R() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const digits = n => Array.from({ length: n }, () => rint(0, 9)).join('');
function weighted(map) {
  const e = Object.entries(map);
  let r = R() * e.reduce((s, [, v]) => s + v, 0);
  for (const [k, v] of e) { r -= v; if (r <= 0) return k; }
  return e[0][0];
}
const fmtCNPJ = d => d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
const fmtCPF = d => d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const NUMF = new Intl.NumberFormat('pt-BR');
const fmtBRL = v => BRL.format(v || 0);
const fmtNum = v => NUMF.format(v || 0);

/* ---------- Tipos de documento ---------- */
const DOCS = {
  nfe:  { key: 'nfe',  sigla: 'NF-e',  nome: 'Nota Fiscal Eletrônica', curto: 'Mercadorias', modelo: 'Modelo 55', color: '#6366f1', icon: 'receipt', orgao: 'SEFAZ-SP', aux: 'DANFE', parte: 'Destinatário', desc: 'Circulação de mercadorias: vendas, remessas, transferências e devoluções.' },
  nfse: { key: 'nfse', sigla: 'NFS-e', nome: 'Nota Fiscal de Serviço Eletrônica', curto: 'Serviços', modelo: 'Padrão Nacional', color: '#ec4899', icon: 'briefcase', orgao: 'Ambiente Nacional', aux: 'DANFSe', parte: 'Tomador', desc: 'Prestação de serviços sujeitos ao ISS — armazenagem, movimentação e consultoria.' },
  cte:  { key: 'cte',  sigla: 'CT-e',  nome: 'Conhecimento de Transporte Eletrônico', curto: 'Frete', modelo: 'Modelo 57', color: '#f59e0b', icon: 'truck', orgao: 'SEFAZ Virtual RS', aux: 'DACTE', parte: 'Tomador', desc: 'Documenta a prestação do serviço de transporte de cargas entre remetente e destinatário.' },
  mdfe: { key: 'mdfe', sigla: 'MDF-e', nome: 'Manifesto Eletrônico de Documentos Fiscais', curto: 'Manifesto de carga', modelo: 'Modelo 58', color: '#10b981', icon: 'route', orgao: 'SEFAZ Virtual RS', aux: 'DAMDFE', parte: 'Condutor', desc: 'Vincula os documentos fiscais à unidade de carga durante todo o trajeto.' },
  ciot: { key: 'ciot', sigla: 'CIOT',  nome: 'Código Identificador da Operação de Transporte', curto: 'Pagamento de frete', modelo: 'Resolução ANTT', color: '#06b6d4', icon: 'wallet', orgao: 'ANTT · IPEF', aux: 'Extrato CIOT', parte: 'Contratado', desc: 'Registro obrigatório da contratação de transportador autônomo (TAC) e do pagamento do frete.' }
};

const STATUS = {
  autorizada:   { label: 'Autorizada', tone: 'success' },
  processando:  { label: 'Em processamento', tone: 'info' },
  rejeitada:    { label: 'Rejeitada', tone: 'danger' },
  cancelada:    { label: 'Cancelada', tone: 'muted' },
  denegada:     { label: 'Denegada', tone: 'danger' },
  contingencia: { label: 'Contingência', tone: 'warning' },
  encerrado:    { label: 'Encerrado', tone: 'neutral' }
};
function statusLabel(type, s) {
  const masc = type === 'mdfe' || type === 'ciot';
  if (type === 'ciot' && s === 'autorizada') return 'Ativo';
  if (masc && s === 'autorizada') return 'Autorizado';
  if (masc && s === 'cancelada') return 'Cancelado';
  if (masc && s === 'rejeitada') return 'Rejeitado';
  return STATUS[s].label;
}
function tabLabel(type, s) {
  const masc = type === 'mdfe' || type === 'ciot';
  const m = {
    todos: 'Todos', processando: 'Processando', contingencia: 'Contingência', encerrado: 'Encerrados',
    autorizada: type === 'ciot' ? 'Ativos' : masc ? 'Autorizados' : 'Autorizadas',
    rejeitada: masc ? 'Rejeitados' : 'Rejeitadas', cancelada: masc ? 'Cancelados' : 'Canceladas', denegada: 'Denegadas'
  };
  return m[s];
}
const isValid = s => ['autorizada', 'encerrado', 'contingencia'].includes(s);

/* ---------- Cadastros ---------- */
const EMPRESA = { razao: 'Horizonte Logística e Transportes Ltda', fantasia: 'Horizonte Logística', cnpj: '12.345.678/0001-90', cnpjDigits: '12345678000190', ie: '244.871.039.110', uf: 'SP', cidade: 'Campinas', end: 'Rod. Anhanguera, km 98 · Distrito Industrial', rntrc: '045678912', crt: 'Regime Normal' };
const EMPRESAS = [
  EMPRESA,
  { fantasia: 'Horizonte Agro', cnpj: '12.345.678/0002-71', uf: 'GO', cidade: 'Rio Verde' },
  { fantasia: 'Horizonte Armazéns Gerais', cnpj: '12.345.678/0003-52', uf: 'PR', cidade: 'Paranaguá' }
];
const CERT = { tipo: 'A1', titular: 'HORIZONTE LOGISTICA E TRANSPORTES LTDA:12345678000190', emissor: 'AC Certisign RFB G5', serie: '4F:2A:91:C3:07:BB:1E:6D', inicio: new Date(2026, 2, 14), validade: new Date(2027, 2, 14) };

const UF_NOMES = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' };
const UFS = Object.keys(UF_NOMES);

const CLIENTES = [
  ['Cooperativa Agroindustrial Vale Verde', 'Cascavel', 'PR', 'compras@valeverde.coop.br'],
  ['Supermercados Bom Preço S.A.', 'Salvador', 'BA', 'fiscal@bompreco.com.br'],
  ['Metalúrgica Santa Clara Ltda', 'Contagem', 'MG', 'nfe@santaclara.ind.br'],
  ['Distribuidora Aurora Alimentos', 'Ribeirão Preto', 'SP', 'xml@auroraalimentos.com.br'],
  ['Fazenda Três Lagoas Agropecuária', 'Três Lagoas', 'MS', 'adm@fazendatreslagoas.agr.br'],
  ['Construtora Pilar Engenharia', 'Niterói', 'RJ', 'suprimentos@pilareng.com.br'],
  ['Farmácias Saúde Mais Ltda', 'Joinville', 'SC', 'nfe@saudemais.com.br'],
  ['Usina São Martinho do Oeste', 'Jataí', 'GO', 'fiscal@usinasmo.com.br'],
  ['Têxtil Nova Esperança S.A.', 'Blumenau', 'SC', 'recebimento@novaesperanca.com.br'],
  ['Atacadão Nordeste Distribuição', 'Recife', 'PE', 'nfe@atacadaone.com.br'],
  ['Indústria de Embalagens Polipak', 'Caxias do Sul', 'RS', 'fiscal@polipak.ind.br'],
  ['Grãos do Cerrado Comércio Ltda', 'Sorriso', 'MT', 'xml@graosdocerrado.com.br'],
  ['Laticínios Serra Azul', 'Uberlândia', 'MG', 'nfe@serraazul.com.br'],
  ['Terminal Portuário Atlântico', 'Paranaguá', 'PR', 'operacoes@tpatlantico.com.br']
].map(([nome, cidade, uf, email]) => ({
  nome, cidade, uf, email,
  doc: fmtCNPJ(digits(8) + '0001' + digits(2)),
  ie: digits(3) + '.' + digits(3) + '.' + digits(3),
  end: pick(['Av. das Indústrias', 'Rod. BR-277, km', 'Rua Comendador Araújo', 'Av. Brasil', 'Estrada Municipal']) + ' ' + rint(100, 4800)
}));

const PRODUTOS = [
  { cod: 'SOJ-001', desc: 'Soja em grãos a granel', ncm: '1201.90.00', un: 'TON', preco: 2150 },
  { cod: 'MIL-002', desc: 'Milho em grãos a granel', ncm: '1005.90.10', un: 'TON', preco: 1180 },
  { cod: 'FAR-046', desc: 'Farelo de soja 46% proteína', ncm: '2304.00.10', un: 'TON', preco: 1980 },
  { cod: 'NPK-205', desc: 'Fertilizante NPK 20-05-20 big bag 1 t', ncm: '3105.20.00', un: 'UN', preco: 4890 },
  { cod: 'OLE-900', desc: 'Óleo de soja refinado 900 ml · cx 20 un', ncm: '1507.90.11', un: 'CX', preco: 142.9 },
  { cod: 'ACU-050', desc: 'Açúcar cristal tipo 1 · saco 50 kg', ncm: '1701.99.00', un: 'SC', preco: 168.5 },
  { cod: 'CAL-020', desc: 'Calcário dolomítico agrícola', ncm: '2521.00.00', un: 'TON', preco: 210 }
];
const SERVICOS = [
  { cod: '11.04', desc: 'Armazenamento, depósito, carga, descarga e guarda de bens' },
  { cod: '16.02', desc: 'Outros serviços de transporte de natureza municipal' },
  { cod: '20.01', desc: 'Serviços portuários e movimentação de cargas' },
  { cod: '17.01', desc: 'Assessoria ou consultoria logística' },
  { cod: '14.01', desc: 'Manutenção e conservação de veículos e máquinas' },
  { cod: '26.01', desc: 'Coleta, remessa ou entrega de bens e objetos' }
];
const MOTORISTAS = ['José Carlos Ferreira', 'Antônio Ribeiro Lima', 'Marcos Vinícius Souza', 'Paulo Henrique Almeida', 'Ricardo Gomes Batista', 'Edson Luiz Moreira', 'Cláudio Roberto Nunes']
  .map(nome => ({ nome, cpf: fmtCPF(digits(11)), cnh: digits(11), rntrc: '0' + digits(8), uf: pick(['SP', 'PR', 'GO', 'MG', 'MT']) }));
const VEICULOS = [
  { placa: 'RTA-4E21', tipo: 'Rodotrem graneleiro 9 eixos', cap: '57 t' },
  { placa: 'QXP-7B90', tipo: 'Bitrem graneleiro 7 eixos', cap: '37 t' },
  { placa: 'SGH-2C45', tipo: 'Carreta sider 3 eixos', cap: '27 t' },
  { placa: 'PLU-8D13', tipo: 'Truck baú 3 eixos', cap: '14 t' },
  { placa: 'RFK-1A77', tipo: 'Vanderléia 6 eixos', cap: '33 t' },
  { placa: 'TBE-5F02', tipo: 'Carreta frigorífica 3 eixos', cap: '25 t' }
];
const REBOQUES = ['SAE-3G14', 'RKA-9H22', 'QOP-1J58', 'SMN-7K03'];
const CIDADES = [['Campinas', 'SP'], ['Santos', 'SP'], ['Ribeirão Preto', 'SP'], ['Rio Verde', 'GO'], ['Jataí', 'GO'], ['Sorriso', 'MT'], ['Rondonópolis', 'MT'], ['Paranaguá', 'PR'], ['Cascavel', 'PR'], ['Uberlândia', 'MG'], ['Contagem', 'MG'], ['Três Lagoas', 'MS'], ['Dourados', 'MS'], ['Joinville', 'SC'], ['Salvador', 'BA'], ['Recife', 'PE']];
const ADJ_PATH = { 'SP-GO': ['MG'], 'SP-MT': ['MS'], 'SP-BA': ['MG'], 'SP-PE': ['MG', 'BA'], 'GO-SP': ['MG'], 'MT-SP': ['MS'], 'MT-PR': ['MS'], 'PR-MT': ['MS'], 'GO-PR': ['MS'], 'PR-GO': ['MS'], 'SP-SC': ['PR'], 'SC-SP': ['PR'], 'MG-PR': ['SP'], 'PR-MG': ['SP'], 'BA-SP': ['MG'], 'PE-SP': ['BA', 'MG'], 'MT-MG': ['GO'], 'MG-MT': ['GO'], 'GO-SC': ['MS', 'PR'], 'MT-SC': ['MS', 'PR'], 'SC-GO': ['PR', 'MS'], 'PE-GO': ['BA'], 'SC-MG': ['PR', 'SP'], 'MG-SC': ['SP', 'PR'], 'BA-PR': ['MG', 'SP'], 'PR-BA': ['SP', 'MG'], 'PE-MG': ['BA'], 'MG-PE': ['BA'], 'RS-SP': ['SC', 'PR'], 'SP-RS': ['PR', 'SC'] };
const percursoFor = (a, b) => a === b ? [a] : [a, ...(ADJ_PATH[a + '-' + b] || []), b];

const NATUREZAS = [
  { nome: 'Venda de produção do estabelecimento', cfop: ['5101', '6101'] },
  { nome: 'Venda de mercadoria adquirida de terceiros', cfop: ['5102', '6102'] },
  { nome: 'Remessa para armazenagem', cfop: ['5905', '6905'] },
  { nome: 'Remessa para formação de lote de exportação', cfop: ['5504', '6504'] },
  { nome: 'Transferência de mercadoria entre filiais', cfop: ['5152', '6152'] },
  { nome: 'Devolução de compra para comercialização', cfop: ['5202', '6202'] }
];
const CARGAS = ['Soja em grãos', 'Milho a granel', 'Fertilizantes', 'Farelo de soja', 'Açúcar ensacado', 'Bobinas de aço', 'Alimentos industrializados', 'Calcário agrícola'];
const PAGAMENTOS_CIOT = ['PIX', 'Cartão frete Repom', 'Cartão frete Pamcard', 'Conta corrente'];
const USERS = ['Marina Andrade', 'Rafael Costa', 'Juliana Prado', 'Integração ERP'];
const REJEICOES = {
  nfe: ['778 · Informado NCM inexistente', '232 · IE do destinatário não cadastrada', '629 · Valor do produto difere de quantidade × valor unitário', '539 · Duplicidade de NF-e com diferença na chave de acesso'],
  nfse: ['E0312 · Código de tributação nacional inválido para o município', 'E0160 · Inscrição municipal do prestador não localizada'],
  cte: ['245 · CNPJ do tomador não cadastrado na SEFAZ', '591 · CST informado incompatível com o regime tributário'],
  mdfe: ['611 · Existe MDF-e não encerrado há mais de 30 dias para a placa', '686 · Já existe MDF-e autorizado para o mesmo percurso e veículo'],
  ciot: ['A101 · RNTRC do contratado vencido ou suspenso']
};
const CANCEL_MOTIVOS = ['Erro na digitação do valor unitário dos produtos', 'Pedido cancelado pelo cliente antes da saída da mercadoria', 'Destinatário informado incorretamente na emissão', 'Emissão em duplicidade do documento fiscal', 'Operação desfeita por acordo comercial entre as partes'];

/* ---------- Geração ---------- */
const WEIGHTS = {
  nfe:  { autorizada: 82, processando: 3, rejeitada: 5, cancelada: 7, denegada: 1, contingencia: 2 },
  nfse: { autorizada: 86, processando: 4, rejeitada: 4, cancelada: 6 },
  cte:  { autorizada: 80, processando: 3, rejeitada: 6, cancelada: 7, contingencia: 2 },
  mdfe: { autorizada: 30, encerrado: 58, processando: 3, rejeitada: 4, cancelada: 5 },
  ciot: { autorizada: 30, encerrado: 60, processando: 3, rejeitada: 2, cancelada: 5 }
};
const BASE_NUM = { nfe: 47620, nfse: 8840, cte: 11610, mdfe: 3240, ciot: 1 };

const otherCity = o => { let d; do { d = pick(CIDADES); } while (d === o); return d; };
const BUILD = {
  nfe() {
    const c = pick(CLIENTES), nat = pick(NATUREZAS.slice(0, 5)), n = rint(1, 3), used = new Set(), itens = [];
    for (let i = 0; i < n; i++) {
      let p; do { p = pick(PRODUTOS); } while (used.has(p.cod)); used.add(p.cod);
      const qtd = p.un === 'TON' ? rint(14, 48) : rint(20, 380);
      itens.push({ ...p, qtd, total: +(qtd * p.preco).toFixed(2) });
    }
    return { parte: c, natureza: nat, cfop: c.uf === 'SP' ? nat.cfop[0] : nat.cfop[1], serie: 1, itens, valor: +itens.reduce((s, i) => s + i.total, 0).toFixed(2) };
  },
  nfse() { return { parte: pick(CLIENTES), servico: pick(SERVICOS), serie: 'NFS', aliq: pick([2, 3, 5]), valor: +rnd(1200, 46000).toFixed(2), municipio: 'Campinas/SP' }; },
  cte() {
    const o = pick(CIDADES), de = otherCity(o), peso = rint(8, 49) * 1000;
    return { parte: pick(CLIENTES), remetente: pick(CLIENTES), destinatario: pick(CLIENTES), origem: o, destino: de, peso, valorCarga: +(peso * rnd(1.2, 3.4)).toFixed(2), valor: +rnd(1800, 18500).toFixed(2), nfes: rint(1, 4), produto: pick(CARGAS), serie: 1, cfop: o[1] === de[1] ? '5353' : '6353' };
  },
  mdfe() {
    const o = pick(CIDADES), de = otherCity(o), qtd = rint(1, 6), peso = rint(14, 57) * 1000;
    return { origem: o, destino: de, percurso: percursoFor(o[1], de[1]), veiculo: pick(VEICULOS), motorista: pick(MOTORISTAS), qtdCte: qtd, qtdNfe: qtd + rint(0, 4), peso, valor: +(peso * rnd(1.4, 3.2)).toFixed(2), serie: 1, produto: pick(CARGAS) };
  },
  ciot() {
    const m = pick(MOTORISTAS), o = pick(CIDADES), de = otherCity(o), frete = +rnd(3200, 14800).toFixed(2);
    return { parte: { nome: m.nome, doc: m.cpf, cidade: '', uf: m.uf }, motorista: m, veiculo: pick(VEICULOS), origem: o, destino: de, valor: frete, adiantamento: +(frete * .4).toFixed(2), pedagio: +rnd(180, 1400).toFixed(2), pagamento: pick(PAGAMENTOS_CIOT), codigo: digits(12), verif: digits(4), tipoTac: pick(['TAC-Agregado', 'TAC-Independente']), serie: '—' };
  }
};

function genChave(d) {
  if (d.type === 'nfse') return '3509502' + EMPRESA.cnpjDigits.slice(0, 8) + digits(35);
  if (d.type === 'ciot') return d.codigo + d.verif;
  const mod = { nfe: '55', cte: '57', mdfe: '58' }[d.type];
  const aamm = String(d.emissao.getFullYear()).slice(2) + String(d.emissao.getMonth() + 1).padStart(2, '0');
  return '35' + aamm + EMPRESA.cnpjDigits + mod + String(d.serie).padStart(3, '0') + String(d.numero).padStart(9, '0') + '1' + digits(8) + rint(0, 9);
}
function fmtChave(d) {
  if (d.type === 'ciot') return `${d.codigo.slice(0, 4)} ${d.codigo.slice(4, 8)} ${d.codigo.slice(8, 12)} / ${d.verif}`;
  return d.chave.replace(/(\d{4})(?=\d)/g, '$1 ');
}
function docNumber(d) {
  if (d.type === 'ciot') return `${d.codigo.slice(0, 4)}.${d.codigo.slice(4, 8)}.${d.codigo.slice(8, 12)}/${d.verif}`;
  return fmtNum(d.numero);
}
const docTitle = d => d.type === 'ciot' ? `CIOT ${docNumber(d)}` : `${DOCS[d.type].sigla} nº ${docNumber(d)}`;
function partyName(d) {
  if (d.type === 'mdfe') return `${d.veiculo.placa} · ${d.motorista.nome}`;
  return d.parte.nome;
}
const docUF = d => d.type === 'mdfe' || d.type === 'cte' || d.type === 'ciot' ? d.destino[1] : d.parte.uf;

function buildTimeline(d) {
  const D = DOCS[d.type], t = +d.emissao, now = Date.now();
  const cl = x => Math.min(x, now);
  const ev = [
    { t, title: 'Documento gerado', desc: `Criado por ${d.autor || pick(USERS)} · ${d.origemSis || pick(['Pedido do ERP', 'Emissão manual', 'Integração via API'])}`, icon: 'edit', tone: 'muted' },
    { t: cl(t + 1800), title: 'XML validado', desc: 'Estrutura conferida com o schema oficial do leiaute', icon: 'code', tone: 'info' },
    { t: cl(t + 2600), title: 'Assinatura digital', desc: `Certificado ${CERT.tipo} · ${EMPRESA.fantasia}`, icon: 'key', tone: 'info' },
    { t: cl(t + 3500), title: 'Transmitido', desc: `Lote enviado para ${D.orgao}`, icon: 'send', tone: 'info' }
  ];
  if (d.status === 'processando') ev.push({ t: cl(t + 5000), title: 'Aguardando processamento', desc: `Recibo ${digits(15)} · consulta automática a cada 30 s`, icon: 'clock', tone: 'warning', pending: true });
  else if (d.status === 'rejeitada') ev.push({ t: cl(t + 6000), title: 'Rejeitado pelo órgão', desc: d.motivo, icon: 'xCircle', tone: 'danger' });
  else if (d.status === 'denegada') ev.push({ t: cl(t + 6000), title: 'Uso denegado', desc: '302 · Irregularidade fiscal do destinatário', icon: 'ban', tone: 'danger' });
  else {
    ev.push({ t: cl(t + 6000), title: d.status === 'contingencia' ? 'Emitido em contingência (SVC-AN)' : d.type === 'ciot' ? 'CIOT gerado na ANTT' : 'Autorizado o uso', desc: 'Protocolo ' + d.protocolo, icon: 'checkCircle', tone: d.status === 'contingencia' ? 'warning' : 'success' });
    (d.events || []).forEach(e => ev.push({ t: +e.t, title: e.tipo, desc: e.desc, icon: e.icon, tone: e.tone }));
  }
  d.timeline = ev.sort((a, b) => a.t - b.t);
}

function finalizeDoc(d) {
  d.chave = d.chave || genChave(d);
  if (!d.protocolo && !['rejeitada', 'processando'].includes(d.status)) d.protocolo = (d.type === 'ciot' ? '9' : '1352') + digits(11);
  d.events = d.events || [];
  if (d.status === 'rejeitada' && !d.motivo) d.motivo = pick(REJEICOES[d.type]);
  d.search = norm([d.numero, docNumber(d), d.chave, partyName(d), d.parte?.doc || '', d.origem?.[0] || '', d.destino?.[0] || '', d.veiculo?.placa || '', d.motorista?.nome || ''].join(' '));
  buildTimeline(d);
  return d;
}

function seedEvents(d) {
  const now = Date.now();
  const at = h => new Date(Math.min(+d.emissao + h * 3600e3, now));
  if (d.status === 'cancelada') d.events.push({ tipo: 'Cancelamento homologado', desc: 'Justificativa: ' + pick(CANCEL_MOTIVOS), t: at(rint(1, 20)), icon: 'ban', tone: 'muted', protocolo: '1352' + digits(11) });
  if (d.status === 'encerrado') d.events.push({ tipo: 'Encerramento registrado', desc: `Encerrado em ${d.destino[0]}/${d.destino[1]}`, t: at(rint(20, 96)), icon: 'flag', tone: 'neutral', protocolo: '1352' + digits(11) });
  if ((d.type === 'nfe' || d.type === 'cte') && isValid(d.status) && R() < .1) d.events.push({ tipo: 'Carta de correção (CC-e) nº 1', desc: 'Correção do endereço de entrega no campo de informações complementares', t: at(rint(1, 10)), icon: 'edit', tone: 'info', protocolo: '1352' + digits(11) });
}

function genDocs(type, n) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    let days;
    do { days = Math.floor(Math.pow(R(), 1.2) * 120); } while (days > 0 && [0, 6].includes(new Date(+TODAY - days * DAY).getDay()) && R() < .65);
    const dt = new Date(+TODAY - days * DAY); dt.setHours(rint(6, 20), rint(0, 59), rint(0, 59));
    if (dt > TODAY) dt.setTime(+TODAY - rint(3, 400) * 60000);
    arr.push({ type, emissao: dt, ...BUILD[type]() });
  }
  arr.sort((a, b) => a.emissao - b.emissao);
  arr.forEach((d, i) => {
    d.numero = BASE_NUM[type] + i;
    d.id = type + '-' + d.numero;
    const days = (TODAY - d.emissao) / DAY;
    let s = weighted(WEIGHTS[type]);
    if (s === 'processando' && days > 1) s = 'autorizada';
    if (type === 'mdfe' || type === 'ciot') {
      if (s === 'autorizada' && days > 6 && R() < .92) s = 'encerrado';
      if (s === 'encerrado' && days < 1.5) s = 'autorizada';
    }
    d.status = s;
    d.autor = pick(USERS);
    d.events = [];
    if (!['rejeitada', 'processando'].includes(s)) d.protocolo = (type === 'ciot' ? '9' : '1352') + digits(11);
    seedEvents(d);
    finalizeDoc(d);
  });
  return arr.reverse();
}

const DB = {
  nfe: genDocs('nfe', 640),
  nfse: genDocs('nfse', 240),
  cte: genDocs('cte', 520),
  mdfe: genDocs('mdfe', 170),
  ciot: genDocs('ciot', 150)
};
const allDocs = () => Object.values(DB).flat();
function findDoc(id) {
  const t = String(id).split('-')[0];
  return (DB[t] || []).find(d => d.id === id);
}
