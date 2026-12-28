/* ==========================================================
   Nexo Fiscal · Massa de dados e tabelas oficiais
   Aderente a NF-e 4.00, CT-e 4.00, MDF-e 3.00, NFS-e Nacional 1.00 e CIOT ANTT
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

/* ---------- Tabelas oficiais IBGE / SEFAZ / ANTT ---------- */
const UF_CUF = {
  RO: '11', AC: '12', AM: '13', RR: '14', PA: '15', AP: '16', TO: '17',
  MA: '21', PI: '22', CE: '23', RN: '24', PB: '25', PE: '26', AL: '27', SE: '28', BA: '29',
  MG: '31', ES: '32', RJ: '33', SP: '35',
  PR: '41', SC: '42', RS: '43',
  MS: '50', MT: '51', GO: '52', DF: '53'
};
const UF_NOMES = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal',
  ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais',
  PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina',
  SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins'
};
const UFS = Object.keys(UF_NOMES);
const SUL_SUDESTE_EXC_ES = new Set(['MG', 'PR', 'RJ', 'RS', 'SC']);

// Resolução do Senado nº 22/1989 + nº 13/2012 + RICMS/SP
function icmsAliqFromSP(ufDest, orig = '0', isFrete = false) {
  const uf = String(ufDest || 'SP').toUpperCase();
  const isImp = ['1', '2', '3', '8'].includes(String(orig));
  if (uf === 'SP') return isFrete ? 12 : 18;
  if (!isFrete && isImp) return 4;
  return SUL_SUDESTE_EXC_ES.has(uf) ? 12 : 7;
}

// Módulo 11 oficial para dígito verificador da chave de acesso (43 -> 1 DV)
function mod11(chave43) {
  let peso = 2, soma = 0;
  for (let i = chave43.length - 1; i >= 0; i--) {
    soma += Number(chave43[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return (resto === 0 || resto === 1) ? 0 : (11 - resto);
}

/* ---------- Tipos de documento ---------- */
const DOCS = {
  nfe:  { key: 'nfe',  sigla: 'NF-e',  nome: 'Nota Fiscal Eletrônica', curto: 'Mercadorias', modelo: 'Modelo 55 · v4.00', color: '#6366f1', icon: 'receipt', orgao: 'SEFAZ-SP', aux: 'DANFE', parte: 'Destinatário', desc: 'Circulação de mercadorias: vendas, remessas, transferências e devoluções.' },
  nfse: { key: 'nfse', sigla: 'NFS-e', nome: 'Nota Fiscal de Serviço Eletrônica', curto: 'Serviços', modelo: 'Padrão Nacional · v1.00', color: '#ec4899', icon: 'briefcase', orgao: 'Ambiente Nacional', aux: 'DANFSe', parte: 'Tomador', desc: 'Prestação de serviços sujeitos ao ISS — armazenagem, movimentação e consultoria.' },
  cte:  { key: 'cte',  sigla: 'CT-e',  nome: 'Conhecimento de Transporte Eletrônico', curto: 'Frete', modelo: 'Modelo 57 · v4.00', color: '#f59e0b', icon: 'truck', orgao: 'SEFAZ-SP', aux: 'DACTE', parte: 'Tomador', desc: 'Documenta a prestação do serviço de transporte de cargas entre remetente e destinatário.' },
  mdfe: { key: 'mdfe', sigla: 'MDF-e', nome: 'Manifesto Eletrônico de Documentos Fiscais', curto: 'Manifesto de carga', modelo: 'Modelo 58 · v3.00', color: '#10b981', icon: 'route', orgao: 'SEFAZ Virtual RS', aux: 'DAMDFE', parte: 'Condutor', desc: 'Vincula os documentos fiscais à unidade de carga durante todo o trajeto.' },
  ciot: { key: 'ciot', sigla: 'CIOT',  nome: 'Código Identificador da Operação de Transporte', curto: 'Pagamento de frete', modelo: 'Resolução ANTT 5.862', color: '#06b6d4', icon: 'wallet', orgao: 'ANTT · IPEF', aux: 'Extrato CIOT', parte: 'Contratado', desc: 'Registro obrigatório da contratação de transportador autônomo (TAC) e do pagamento do frete.' }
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
const EMPRESA = {
  razao: 'Horizonte Logística e Transportes Ltda',
  fantasia: 'Horizonte Logística',
  cnpj: '12.345.678/0001-90',
  cnpjDigits: '12345678000190',
  ie: '244.871.039.110',
  im: '00.418.920-4',
  uf: 'SP',
  cidade: 'Campinas',
  ibge: '3509502',
  end: 'Rod. Anhanguera, km 98 · Distrito Industrial',
  bairro: 'Distrito Industrial',
  cep: '13054-710',
  fone: '(19) 3218-4400',
  email: 'fiscal@horizontelogistica.com.br',
  pais: 'Brasil',
  rntrc: '45678912', // 8 dígitos (XSD [0-9]{8} SEFAZ/ANTT)
  crtCod: '3',
  crt: '3 · Regime Normal'
};
const EMPRESAS = [
  EMPRESA,
  { fantasia: 'Horizonte Agro', cnpj: '12.345.678/0002-71', uf: 'GO', cidade: 'Rio Verde', ibge: '5218805' },
  { fantasia: 'Horizonte Armazéns Gerais', cnpj: '12.345.678/0003-52', uf: 'PR', cidade: 'Paranaguá', ibge: '4118204' }
];
const CERT = {
  tipo: 'A1',
  titular: 'HORIZONTE LOGISTICA E TRANSPORTES LTDA:12345678000190',
  emissor: 'AC Certisign RFB G5',
  serie: '4F:2A:91:C3:07:BB:1E:6D',
  inicio: new Date(2026, 2, 14),
  validade: new Date(2027, 2, 14)
};

// [nome, uf, ibge7]
const CIDADES = [
  ['Campinas', 'SP', '3509502'], ['Santos', 'SP', '3548500'], ['Ribeirão Preto', 'SP', '3543402'],
  ['Rio Verde', 'GO', '5218805'], ['Jataí', 'GO', '5211909'], ['Sorriso', 'MT', '5107925'],
  ['Rondonópolis', 'MT', '5107602'], ['Paranaguá', 'PR', '4118204'], ['Cascavel', 'PR', '4104808'],
  ['Uberlândia', 'MG', '3170206'], ['Contagem', 'MG', '3118601'], ['Três Lagoas', 'MS', '5008305'],
  ['Dourados', 'MS', '5003702'], ['Joinville', 'SC', '4209102'], ['Salvador', 'BA', '2927408'],
  ['Recife', 'PE', '2611606']
];
function ibgeOf(cidUf) {
  if (!cidUf) return EMPRESA.ibge;
  if (Array.isArray(cidUf)) return cidUf[2] || ibgeOf(cidUf[0] + '/' + cidUf[1]);
  const [nome, uf] = String(cidUf).split('/');
  const found = CIDADES.find(c => c[0] === nome && c[1] === uf);
  return found ? found[2] : (UF_CUF[uf] || '35') + '00000';
}
const cidadeTuple = cidUf => {
  if (Array.isArray(cidUf)) return cidUf.length >= 3 ? cidUf : [cidUf[0], cidUf[1], ibgeOf(cidUf)];
  const [n, u] = String(cidUf || 'Campinas/SP').split('/');
  return [n, u, ibgeOf(cidUf)];
};

const CLIENTES = [
  ['Cooperativa Agroindustrial Vale Verde', 'Cascavel', 'PR', 'compras@valeverde.coop.br'],
  ['Supermercados Bom Preço S.A.', 'Salvador', 'BA', 'fiscal@bompreco.com.br'],
  ['Metalúrgica Santa Clara Ltda', 'Contagem', 'MG', 'nfe@santaclara.ind.br'],
  ['Distribuidora Aurora Alimentos', 'Ribeirão Preto', 'SP', 'xml@auroraalimentos.com.br'],
  ['Fazenda Três Lagoas Agropecuária', 'Três Lagoas', 'MS', 'adm@fazendatreslagoas.agr.br'],
  ['Construtora Pilar Engenharia', 'Contagem', 'MG', 'suprimentos@pilareng.com.br'],
  ['Farmácias Saúde Mais Ltda', 'Joinville', 'SC', 'nfe@saudemais.com.br'],
  ['Usina São Martinho do Oeste', 'Jataí', 'GO', 'fiscal@usinasmo.com.br'],
  ['Têxtil Nova Esperança S.A.', 'Joinville', 'SC', 'recebimento@novaesperanca.com.br'],
  ['Atacadão Nordeste Distribuição', 'Recife', 'PE', 'nfe@atacadaone.com.br'],
  ['Indústria de Embalagens Polipak', 'Cascavel', 'PR', 'fiscal@polipak.ind.br'],
  ['Grãos do Cerrado Comércio Ltda', 'Sorriso', 'MT', 'xml@graosdocerrado.com.br'],
  ['Laticínios Serra Azul', 'Uberlândia', 'MG', 'nfe@serraazul.com.br'],
  ['Terminal Portuário Atlântico', 'Paranaguá', 'PR', 'operacoes@tpatlantico.com.br']
].map(([nome, cidade, uf, email]) => ({
  nome, cidade, uf, email, ibge: ibgeOf(`${cidade}/${uf}`),
  doc: fmtCNPJ(digits(8) + '0001' + digits(2)),
  ie: digits(3) + '.' + digits(3) + '.' + digits(3),
  end: pick(['Av. das Indústrias', 'Rod. BR-277, km', 'Rua Comendador Araújo', 'Av. Brasil', 'Estrada Municipal']) + ' ' + rint(100, 4800),
  bairro: pick(['Distrito Industrial', 'Centro', 'Jardim América', 'Zona Portuária', 'Setor Empresarial']),
  cep: `${digits(5)}-${digits(3)}`,
  fone: `(${rint(11, 85)}) ${rint(3000, 3999)}-${digits(4)}`,
  pais: 'Brasil'
}));

const PRODUTOS = [
  { cod: 'SOJ-001', desc: 'Soja em grãos a granel', ncm: '1201.90.00', ean: 'SEM GTIN', un: 'TON', preco: 2150, orig: '0', cstIcms: '00', cstPisCofins: '01' },
  { cod: 'MIL-002', desc: 'Milho em grãos a granel', ncm: '1005.90.10', ean: 'SEM GTIN', un: 'TON', preco: 1180, orig: '0', cstIcms: '00', cstPisCofins: '01' },
  { cod: 'FAR-046', desc: 'Farelo de soja 46% proteína', ncm: '2304.00.10', ean: 'SEM GTIN', un: 'TON', preco: 1980, orig: '0', cstIcms: '00', cstPisCofins: '01' },
  { cod: 'NPK-205', desc: 'Fertilizante NPK 20-05-20 big bag 1 t', ncm: '3105.20.00', ean: 'SEM GTIN', un: 'UN', preco: 4890, orig: '1', cstIcms: '00', cstPisCofins: '06' },
  { cod: 'OLE-900', desc: 'Óleo de soja refinado 900 ml · cx 20 un', ncm: '1507.90.11', ean: 'SEM GTIN', un: 'CX', preco: 142.9, orig: '0', cstIcms: '00', cstPisCofins: '01' },
  { cod: 'ACU-050', desc: 'Açúcar cristal tipo 1 · saco 50 kg', ncm: '1701.99.00', ean: 'SEM GTIN', un: 'SC', preco: 168.5, orig: '0', cstIcms: '00', cstPisCofins: '01' },
  { cod: 'CAL-020', desc: 'Calcário dolomítico agrícola', ncm: '2521.00.00', ean: 'SEM GTIN', un: 'TON', preco: 210, orig: '0', cstIcms: '40', cstPisCofins: '06' }
];

// Serviços Padrão Nacional NFS-e (cTribNac 6 dígitos + NBS 9 dígitos)
const SERVICOS = [
  { cod: '11.04.01', cTribNac: '110401', nbs: '106012000', desc: 'Armazenamento, depósito, carga, descarga e guarda de bens' },
  { cod: '16.02.01', cTribNac: '160201', nbs: '105011100', desc: 'Outros serviços de transporte de natureza municipal' },
  { cod: '20.01.01', cTribNac: '200101', nbs: '106041000', desc: 'Serviços portuários e movimentação de cargas' },
  { cod: '17.01.01', cTribNac: '170101', nbs: '114021900', desc: 'Assessoria ou consultoria logística' },
  { cod: '14.01.01', cTribNac: '140101', nbs: '120013100', desc: 'Manutenção e conservação de veículos e máquinas' },
  { cod: '26.01.01', cTribNac: '260101', nbs: '106061000', desc: 'Coleta, remessa ou entrega de bens e objetos' }
];

const MOTORISTAS = ['José Carlos Ferreira', 'Antônio Ribeiro Lima', 'Marcos Vinícius Souza', 'Paulo Henrique Almeida', 'Ricardo Gomes Batista', 'Edson Luiz Moreira', 'Cláudio Roberto Nunes']
  .map(nome => ({ nome, cpf: fmtCPF(digits(11)), cnh: digits(11), rntrc: digits(8), uf: pick(['SP', 'PR', 'GO', 'MG', 'MT']) }));

const TIPOS_ROD = { '01': 'Truck', '02': 'Toco', '03': 'Cavalo Mecânico', '04': 'VAN', '05': 'Utilitário', '06': 'Outros' };
const TIPOS_CAR = { '00': 'Não aplicável', '01': 'Aberta', '02': 'Fechada/Baú', '03': 'Graneleira', '04': 'Porta Container', '05': 'Sider' };
const VEICULOS = [
  { placa: 'RTA-4E21', tipo: 'Rodotrem graneleiro 9 eixos', cap: '57 t', tara: 18500, capKg: 57000, eixos: 9, tpRod: '03', tpCar: '03', uf: 'SP' },
  { placa: 'QXP-7B90', tipo: 'Bitrem graneleiro 7 eixos', cap: '37 t', tara: 15200, capKg: 37000, eixos: 7, tpRod: '03', tpCar: '03', uf: 'SP' },
  { placa: 'SGH-2C45', tipo: 'Carreta sider 3 eixos', cap: '27 t', tara: 13800, capKg: 27000, eixos: 5, tpRod: '03', tpCar: '05', uf: 'SP' },
  { placa: 'PLU-8D13', tipo: 'Truck baú 3 eixos', cap: '14 t', tara: 8400, capKg: 14000, eixos: 3, tpRod: '01', tpCar: '02', uf: 'SP' },
  { placa: 'RFK-1A77', tipo: 'Vanderléia 6 eixos', cap: '33 t', tara: 14600, capKg: 33000, eixos: 6, tpRod: '03', tpCar: '03', uf: 'SP' },
  { placa: 'TBE-5F02', tipo: 'Carreta frigorífica 3 eixos', cap: '25 t', tara: 14900, capKg: 25000, eixos: 5, tpRod: '03', tpCar: '02', uf: 'SP' }
];
const REBOQUES = ['SAE-3G14', 'RKA-9H22', 'QOP-1J58', 'SMN-7K03'];
const SEGURADORAS = [
  { nome: 'Porto Seguro Cia. de Seguros Gerais', cnpj: '61.198.164/0001-60' },
  { nome: 'Tokio Marine Seguradora S.A.', cnpj: '33.164.021/0001-00' },
  { nome: 'Sompo Seguros S.A.', cnpj: '61.383.493/0001-80' },
  { nome: 'Allianz Seguros S.A.', cnpj: '61.573.796/0001-66' }
];

const ADJ_PATH = {
  'SP-GO': ['MG'], 'SP-MT': ['MS'], 'SP-BA': ['MG'], 'SP-PE': ['MG', 'BA'], 'GO-SP': ['MG'],
  'MT-SP': ['MS'], 'MT-PR': ['MS'], 'PR-MT': ['MS'], 'GO-PR': ['MS'], 'PR-GO': ['MS'],
  'SP-SC': ['PR'], 'SC-SP': ['PR'], 'MG-PR': ['SP'], 'PR-MG': ['SP'], 'BA-SP': ['MG'],
  'PE-SP': ['BA', 'MG'], 'MT-MG': ['GO'], 'MG-MT': ['GO'], 'GO-SC': ['MS', 'PR'], 'MT-SC': ['MS', 'PR'],
  'SC-GO': ['PR', 'MS'], 'PE-GO': ['BA'], 'SC-MG': ['PR', 'SP'], 'MG-SC': ['SP', 'PR'],
  'BA-PR': ['MG', 'SP'], 'PR-BA': ['SP', 'MG'], 'PE-MG': ['BA'], 'MG-PE': ['BA'],
  'RS-SP': ['SC', 'PR'], 'SP-RS': ['PR', 'SC']
};
// UFs intermediárias (regra oficial UFPer do MDF-e 3.00 — exclui UFIni e UFFim)
const ufPercursoOf = (a, b) => a === b ? [] : (ADJ_PATH[a + '-' + b] || []).filter(u => u !== a && u !== b);
// Rota completa (apenas para exibição visual na interface)
const percursoFor = (a, b) => a === b ? [a] : [a, ...ufPercursoOf(a, b), b];

const NATUREZAS = [
  { nome: 'Venda de produção do estabelecimento', cfop: ['5101', '6101'] },
  { nome: 'Venda de mercadoria adquirida de terceiros', cfop: ['5102', '6102'] },
  { nome: 'Remessa para armazenagem', cfop: ['5905', '6905'] },
  { nome: 'Remessa para formação de lote de exportação', cfop: ['5504', '6504'] },
  { nome: 'Transferência de mercadoria entre filiais', cfop: ['5152', '6152'] },
  { nome: 'Devolução de compra para comercialização', cfop: ['5202', '6202'] }
];
const TIPOS_CARGA_MDFE = [
  { value: '01', label: '01 · Granel sólido' },
  { value: '02', label: '02 · Granel líquido' },
  { value: '03', label: '03 · Frigorificada' },
  { value: '04', label: '04 · Conteinerizada' },
  { value: '05', label: '05 · Carga geral' },
  { value: '06', label: '06 · Neogranel' },
  { value: '07', label: '07 · Perigosa (granel sólido)' },
  { value: '11', label: '11 · Carga geral perigosa' }
];
const TPAG_LIST = [
  { value: '15', label: '15 · Boleto bancário' },
  { value: '17', label: '17 · Pagamento Instantâneo (PIX)' },
  { value: '18', label: '18 · Transferência bancária / TED' },
  { value: '03', label: '03 · Cartão de crédito' },
  { value: '04', label: '04 · Cartão de débito' },
  { value: '01', label: '01 · Dinheiro' },
  { value: '90', label: '90 · Sem pagamento' },
  { value: '99', label: '99 · Outros' }
];
const MOD_FRETE_LIST = [
  { value: '0', label: '0 · Contratação do Frete por conta do Remetente (CIF)' },
  { value: '1', label: '1 · Contratação do Frete por conta do Destinatário (FOB)' },
  { value: '2', label: '2 · Contratação do Frete por conta de Terceiros' },
  { value: '3', label: '3 · Transporte Próprio por conta do Remetente' },
  { value: '4', label: '4 · Transporte Próprio por conta do Destinatário' },
  { value: '9', label: '9 · Sem Ocorrência de Transporte' }
];
const ORIG_LIST = [
  { value: '0', label: '0 · Nacional' },
  { value: '1', label: '1 · Estrangeira (importação direta)' },
  { value: '2', label: '2 · Estrangeira (adquirida no MI)' },
  { value: '3', label: '3 · Nacional (>40% importado)' }
];
const CST_ICMS_NFE = ['00', '20', '40', '41', '60'];
const CST_ICMS_CTE = [
  { value: '00', label: '00 · Tributação normal do ICMS' },
  { value: '20', label: '20 · Tributação com BC reduzida' },
  { value: '40', label: '40 · ICMS isenção' },
  { value: '41', label: '41 · ICMS não tributada' },
  { value: '51', label: '51 · ICMS diferido' },
  { value: '60', label: '60 · ICMS cobrado por ST' },
  { value: '90', label: '90 · Outros' }
];

const CARGAS = ['Soja em grãos', 'Milho a granel', 'Fertilizantes', 'Farelo de soja', 'Açúcar ensacado', 'Bobinas de aço', 'Alimentos industrializados', 'Calcário agrícola'];
const PAGAMENTOS_CIOT = ['PIX (Conta de pagamento IPEF)', 'Cartão frete Repom', 'Cartão frete Pamcard', 'TED / Conta corrente'];
const USERS = ['Marina Andrade', 'Rafael Costa', 'Juliana Prado', 'Integração ERP'];
const REJEICOES = {
  nfe: [
    '778 · Informado NCM inexistente',
    '232 · IE do destinatário não cadastrada',
    '629 · Valor do produto difere de quantidade × valor unitário',
    '539 · Duplicidade de NF-e com diferença na chave de acesso'
  ],
  nfse: [
    'E0312 · Código de tributação nacional (cTribNac) inválido para o município',
    'E0160 · Inscrição municipal do prestador não localizada'
  ],
  cte: [
    '204 · Duplicidade de CT-e',
    '678 · Uso do CFOP inválido para operação interestadual',
    '245 · CNPJ do tomador não cadastrado na SEFAZ',
    '591 · CST informado incompatível com o regime tributário'
  ],
  mdfe: [
    '663 · Percurso informado inválido (UF inicial/final não devem constar em UFPer)',
    '611 · Existe MDF-e não encerrado há mais de 30 dias para a placa',
    '686 · Já existe MDF-e autorizado para o mesmo percurso e veículo'
  ],
  ciot: [
    'A101 · RNTRC do contratado vencido ou suspenso',
    'A208 · Valor do frete inferior ao Piso Mínimo ANTT'
  ]
};
const CANCEL_MOTIVOS = [
  'Erro na digitação do valor unitário dos produtos',
  'Pedido cancelado pelo cliente antes da saída da mercadoria',
  'Destinatário informado incorretamente na emissão',
  'Emissão em duplicidade do documento fiscal',
  'Operação desfeita por acordo comercial entre as partes'
];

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
    const cfop = c.uf === 'SP' ? nat.cfop[0] : nat.cfop[1];
    for (let i = 0; i < n; i++) {
      let p; do { p = pick(PRODUTOS); } while (used.has(p.cod)); used.add(p.cod);
      const qtd = p.un === 'TON' ? rint(14, 48) : rint(20, 380);
      itens.push({ ...p, cfop, qtd, total: +(qtd * p.preco).toFixed(2) });
    }
    const valor = +itens.reduce((s, i) => s + i.total, 0).toFixed(2);
    const aliqIcms = icmsAliqFromSP(c.uf, itens[0].orig, false);
    const pesoL = itens.reduce((s, i) => s + (i.un === 'TON' ? i.qtd * 1000 : i.qtd * 25), 0);
    const frete = +(valor * 0.035).toFixed(2);
    return {
      parte: c, natureza: nat, cfop, serie: 1, itens, valor: +(valor + frete).toFixed(2),
      vProd: valor, frete, seguro: +(valor * 0.004).toFixed(2), desconto: 0,
      volumes: rint(12, 88), especie: itens[0].un === 'TON' ? 'Big Bag' : 'Caixas',
      pesoLiquido: pesoL, pesoBruto: pesoL + rint(80, 340),
      veiculo: pick(VEICULOS),
      infCpl: `Pedido de compra nº ${rint(10000, 99999)} · Tributos aproximados (Lei 12.741/2012): R$ ${(valor * 0.1345).toFixed(2).replace('.', ',')}.`,
      idDest: c.uf === 'SP' ? '1' : '2', indFinal: '0', indPres: '9',
      modFrete: '0', tPag: '15', aliqIcms, vICMS: +((valor + frete) * aliqIcms / 100).toFixed(2)
    };
  },
  nfse() {
    const serv = pick(SERVICOS), aliq = pick([2, 3, 5]), valor = +rnd(1200, 46000).toFixed(2);
    const irrf = +(valor * 0.015).toFixed(2), pis = +(valor * 0.0065).toFixed(2);
    const cofins = +(valor * 0.03).toFixed(2), csll = +(valor * 0.01).toFixed(2);
    return {
      parte: pick(CLIENTES), servico: serv, serie: 1, aliq, valor,
      deducoes: 0, irrf, pis, cofins, csll, inss: 0,
      descricao: `${serv.desc} · Referente à competência ${String(TODAY.getMonth() + 1).padStart(2, '0')}/${TODAY.getFullYear()} conforme contrato de prestação de serviços.`,
      municipio: 'Campinas/SP', cLocPrestacao: '3509502',
      tribISSQN: '1', tpRetISSQN: '1'
    };
  },
  cte() {
    const o = pick(CIDADES), de = otherCity(o), peso = rint(8, 49) * 1000;
    const aliqIcms = icmsAliqFromSP(de[1], '0', true);
    const fretePeso = +rnd(1600, 14500).toFixed(2);
    const pedagio = +rnd(180, 1200).toFixed(2);
    const gris = +(fretePeso * 0.015).toFixed(2);
    const adValorem = +(fretePeso * 0.025).toFixed(2);
    const valor = +(fretePeso + pedagio + gris + adValorem).toFixed(2);
    const rem = pick(CLIENTES), dest = pick(CLIENTES);
    const cUf = UF_CUF[rem.uf] || '35';
    const b43 = cUf + '2612' + rem.doc.replace(/\D/g, '') + '55001' + String(rint(10000, 99999)).padStart(9, '0') + '1' + digits(8);
    const chaveRef = b43 + String(mod11(b43));
    return {
      parte: dest, remetente: rem, destinatario: dest,
      origem: o, destino: de, peso, cUnid: '01', valorCarga: +(peso * rnd(1.2, 3.4)).toFixed(2),
      valor, vRec: valor, fretePeso, pedagio, gris, adValorem,
      especie: pick(['A GRANEL', 'BIG BAG', 'PALLETIZADO', 'SACARIA']),
      obs: 'Conhecimento emitido conforme contrato de transporte rodoviário de cargas.',
      chavesNfe: [chaveRef], nfes: rint(1, 3), produto: pick(CARGAS), serie: 1,
      cfop: o[1] === de[1] ? '5353' : '6353',
      modal: '01', tpCTe: '0', tpServ: '0', toma: '3', cst: '00', aliqIcms
    };
  },
  mdfe() {
    const o = pick(CIDADES), de = otherCity(o), qtd = rint(1, 6), peso = rint(14, 57) * 1000;
    const seg = pick(SEGURADORAS);
    const chavesDoc = Array.from({ length: Math.min(qtd, 3) }, (_, k) => {
      const b43 = (UF_CUF[o[1]] || '35') + '2612' + EMPRESA.cnpjDigits + '57001' + String(11800 + k).padStart(9, '0') + '1' + digits(8);
      return b43 + String(mod11(b43));
    });
    return {
      origem: o, destino: de,
      percurso: percursoFor(o[1], de[1]),
      ufPer: ufPercursoOf(o[1], de[1]),
      veiculo: pick(VEICULOS), motorista: pick(MOTORISTAS),
      qtdCte: qtd, qtdNfe: qtd + rint(0, 4), peso,
      valor: +(peso * rnd(1.4, 3.2)).toFixed(2), serie: 1, produto: pick(CARGAS),
      tpEmit: '1', tpTransp: '1', tpCarga: '01',
      respSeg: '1', seguradora: seg, apolice: digits(10), averbacao: digits(13),
      chavesDoc, ciotCod: `${digits(12)}/${digits(4)}`
    };
  },
  ciot() {
    const m = pick(MOTORISTAS), o = pick(CIDADES), de = otherCity(o), v = pick(VEICULOS);
    const frete = +rnd(3200, 14800).toFixed(2);
    return {
      parte: { nome: m.nome, doc: m.cpf, cidade: '', uf: m.uf },
      motorista: m, veiculo: v, origem: o, destino: de,
      valor: frete, adiantamento: +(frete * .4).toFixed(2), pedagio: +rnd(180, 1400).toFixed(2),
      pagamento: pick(PAGAMENTOS_CIOT), codigo: digits(12), verif: digits(4),
      tipoTac: pick(['TAC-Agregado', 'TAC-Independente']), serie: '—',
      eixos: v.eixos, distanciaKm: rint(180, 1650), ncmCarga: '1201', tipoCargaAntt: 'Granel sólido',
      peso: rint(14, 48) * 1000
    };
  }
};

function genChave(d) {
  if (d.type === 'nfse') {
    // Chave de acesso NFS-e Padrão Nacional (50 dígitos)
    const cLoc = d.cLocPrestacao || EMPRESA.ibge;
    const amb = (typeof App !== 'undefined' && App.ambiente === 'producao') ? '1' : '2';
    const base = cLoc + amb + '2' + EMPRESA.cnpjDigits + String(d.numero).padStart(13, '0') + digits(12);
    return base.slice(0, 50).padEnd(50, '0');
  }
  if (d.type === 'ciot') return d.codigo + d.verif;
  const mod = { nfe: '55', cte: '57', mdfe: '58' }[d.type];
  const aamm = String(d.emissao.getFullYear()).slice(2) + String(d.emissao.getMonth() + 1).padStart(2, '0');
  const cUF = UF_CUF[EMPRESA.uf] || '35';
  const base43 = cUF + aamm + EMPRESA.cnpjDigits + mod + String(d.serie).padStart(3, '0') + String(d.numero).padStart(9, '0') + '1' + digits(8);
  return base43 + String(mod11(base43));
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
  const isSync = d.type === 'cte';
  const ev = [
    { t, title: 'Documento gerado', desc: `Criado por ${d.autor || pick(USERS)} · ${d.origemSis || pick(['Pedido do ERP', 'Emissão manual', 'Integração via API'])}`, icon: 'edit', tone: 'muted' },
    { t: cl(t + 1800), title: 'XML validado', desc: 'Estrutura conferida com o schema oficial do leiaute', icon: 'code', tone: 'info' },
    { t: cl(t + 2600), title: 'Assinatura digital', desc: `Certificado ${CERT.tipo} · ${EMPRESA.fantasia}`, icon: 'key', tone: 'info' },
    { t: cl(t + 3500), title: isSync ? 'Transmitido (síncrono)' : 'Transmitido', desc: isSync ? `Envio síncrono CT-e 4.00 para ${D.orgao}` : `Lote enviado para ${D.orgao}`, icon: 'send', tone: 'info' }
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
  if (d.type === 'mdfe' && !d.ufPer) d.ufPer = ufPercursoOf(d.origem[1], d.destino[1]);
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
