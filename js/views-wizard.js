/* ==========================================================
   Nexo Fiscal · Assistente de emissão (wizard)
   Campos alinhados aos leiautes oficiais:
   NF-e 4.00 · NFS-e Nacional 1.00 · CT-e 4.00 · MDF-e 3.00 · CIOT ANTT 5.862
   ========================================================== */
const opts = arr => arr.map(x => typeof x === 'object' ? x : ({ value: x, label: x }));
const CLI_OPTS = () => CLIENTES.map((c, i) => ({ value: String(i), label: c.nome, hint: `${c.doc} · ${c.cidade}/${c.uf} (IBGE ${c.ibge})` }));
const CID_OPTS = () => CIDADES.map(c => ({ value: `${c[0]}/${c[1]}`, label: `${c[0]}/${c[1]}`, hint: `${UF_NOMES[c[1]]} · IBGE ${c[2]}` }));
const UF_OPTS = () => UFS.map(u => ({ value: u, label: UF_NOMES[u], hint: `${u} · cUF ${UF_CUF[u]}` }));
const MOT_OPTS = () => MOTORISTAS.map((m, i) => ({ value: String(i), label: m.nome, hint: `CPF ${m.cpf} · RNTRC ${m.rntrc}` }));
const VEI_OPTS = () => VEICULOS.map((v, i) => ({ value: String(i), label: `${v.placa} · ${v.eixos} eixos`, hint: `${v.tipo} · Tara ${fmtNum(v.tara)} kg` }));
const SERV_OPTS = () => SERVICOS.map(s => ({ value: s.cTribNac, label: `${s.cod} · ${s.desc}`, hint: `cTribNac ${s.cTribNac} · NBS ${s.nbs}` }));
const PROD_OPTS = () => PRODUTOS.map(p => ({ value: p.cod, label: p.desc, hint: `NCM ${p.ncm} · ${p.ean} · ${p.un} · ${fmtBRL(p.preco)}` }));
const SEG_OPTS = () => SEGURADORAS.map(s => ({ value: s.nome, label: s.nome, hint: `CNPJ ${s.cnpj}` }));

// Estimativa ilustrativa do Piso Mínimo ANTT (Res. 5.867 / atualizações)
function pisoMinimoAntt(d) {
  const km = parseInt(String(d.distanciaKm || '0').replace(/\D/g, '')) || 0;
  const eixos = parseInt(d.eixos) || 5;
  if (!km) return 0;
  const coef = { 'Granel sólido': 1.24, 'Carga geral': 1.18, 'Neogranel': 1.21, 'Frigorificada': 1.42, 'Perigosa': 1.56 }[d.tipoCargaAntt] || 1.2;
  const cc = 310 + eixos * 42; // carga e descarga estimado
  return +(km * eixos * coef + cc).toFixed(2);
}

const WIZ = {
  nfe: [
    { title: 'Operação (ide)', desc: 'Natureza, finalidade, série e destino', icon: 'layers', fields: [
      { name: 'natureza', label: 'Natureza da operação (natOp)', type: 'select', req: 1, span: 8, searchable: 1, options: () => NATUREZAS.map(n => ({ value: n.nome, label: n.nome, hint: `CFOP ${n.cfop[0]} (interno) / ${n.cfop[1]} (interestadual)` })) },
      { name: 'serie', label: 'Série', type: 'select', span: 4, options: () => opts([{ value: '1', label: 'Série 1', hint: 'Emissão normal · Matriz SP' }, { value: '2', label: 'Série 2', hint: 'Filial Rio Verde' }, { value: '3', label: 'Série 3', hint: 'Operações especiais' }]) },
      { name: 'tipo', label: 'Tipo (tpNF)', type: 'seg', span: 4, options: () => [{ value: '1', label: '1 · Saída' }, { value: '0', label: '0 · Entrada' }] },
      { name: 'finalidade', label: 'Finalidade (finNFe)', type: 'select', span: 4, options: () => opts([{ value: '1', label: '1 · NF-e normal' }, { value: '2', label: '2 · NF-e complementar' }, { value: '3', label: '3 · NF-e de ajuste' }, { value: '4', label: '4 · Devolução de mercadoria' }]) },
      { name: 'emissao', label: 'Data de emissão (dhEmi)', type: 'date', req: 1, span: 4 },
      { name: 'idDest', label: 'Destino da operação (idDest)', type: 'select', span: 4, options: () => opts([{ value: '1', label: '1 · Operação interna' }, { value: '2', label: '2 · Operação interestadual' }, { value: '3', label: '3 · Operação com exterior' }]) },
      { name: 'presenca', label: 'Indicador de presença (indPres)', type: 'select', span: 5, options: () => opts([{ value: '0', label: '0 · Não se aplica' }, { value: '1', label: '1 · Operação presencial' }, { value: '2', label: '2 · Não presencial, internet' }, { value: '3', label: '3 · Não presencial, teleatendimento' }, { value: '5', label: '5 · Presencial fora do estabelecimento' }, { value: '9', label: '9 · Não presencial, outros' }]) },
      { name: 'consumidor', label: 'Consumidor final (indFinal)', type: 'toggle', span: 3, hint: 'Final' }
    ] },
    { title: 'Destinatário (dest)', desc: 'Quem recebe a mercadoria', icon: 'building', fields: [
      { name: 'cliente', label: 'Destinatário', type: 'party', req: 1, span: 12 },
      { name: 'indIE', label: 'Indicador da IE (indIEDest)', type: 'select', span: 6, options: () => opts([{ value: '1', label: '1 · Contribuinte ICMS' }, { value: '2', label: '2 · Contribuinte isento de IE' }, { value: '9', label: '9 · Não contribuinte' }]) },
      { name: 'email', label: 'E-mail para envio do XML', type: 'text', icon: 'mail', span: 6, ph: 'fiscal@cliente.com.br' }
    ] },
    { title: 'Produtos e tributos (det)', desc: 'NCM, GTIN, CFOP, Origem e CST ICMS por item', icon: 'package', fields: [
      { name: 'itens', label: 'Itens da nota fiscal', type: 'items', req: 1, span: 12 }
    ] },
    { title: 'Transporte e pagamento', desc: 'Modalidade do frete (modFrete), volumes e cobrança (tPag)', icon: 'truck', fields: [
      { name: 'modFrete', label: 'Modalidade do frete (modFrete)', type: 'select', req: 1, span: 7, options: () => MOD_FRETE_LIST, popWidth: 420 },
      { name: 'veiculo', label: 'Veículo (opcional)', type: 'select', span: 5, searchable: 1, options: VEI_OPTS, ph: 'Selecione a placa' },
      { name: 'volumes', label: 'Qtd. volumes (qVol)', type: 'text', span: 3, ph: '0', num: 1 },
      { name: 'especie', label: 'Espécie (esp)', type: 'select', span: 3, options: () => opts(['A granel', 'Big Bag', 'Sacos', 'Caixas', 'Pallets', 'Volumes']) },
      { name: 'pesoLiquido', label: 'Peso líquido (pesoL)', type: 'text', span: 3, ph: '0', suffix: 'kg', num: 1 },
      { name: 'pesoBruto', label: 'Peso bruto (pesoB)', type: 'text', span: 3, ph: '0', suffix: 'kg', num: 1 },
      { name: 'frete', label: 'Valor do frete (vFrete)', type: 'money', span: 4 },
      { name: 'seguro', label: 'Valor do seguro (vSeg)', type: 'money', span: 4 },
      { name: 'desconto', label: 'Desconto (vDesc)', type: 'money', span: 4 },
      { name: 'indPag', label: 'Indicador de pagamento (indPag)', type: 'seg', span: 4, options: () => [{ value: '0', label: '0 · À vista' }, { value: '1', label: '1 · A prazo' }] },
      { name: 'pagamento', label: 'Meio de pagamento (tPag)', type: 'select', span: 4, options: () => TPAG_LIST, popWidth: 300 },
      { name: 'vencimento', label: 'Vencimento (dVenc)', type: 'date', span: 4 },
      { name: 'infCpl', label: 'Informações complementares (infCpl)', type: 'textarea', span: 12, ph: 'Informações de interesse do contribuinte, pedido de compra, local de entrega…', max: 2000 }
    ] }
  ],
  nfse: [
    { title: 'Prestação (serv)', desc: 'Competência, cTribNac, NBS e local de incidência (IBGE)', icon: 'briefcase', fields: [
      { name: 'competencia', label: 'Competência (dCompet)', type: 'date', req: 1, span: 4 },
      { name: 'municipio', label: 'Município de prestação (cLocPrestacao)', type: 'select', req: 1, span: 8, searchable: 1, options: CID_OPTS },
      { name: 'servico', label: 'Código de tributação nacional (cTribNac)', type: 'select', req: 1, span: 8, searchable: 1, options: SERV_OPTS, popWidth: 460 },
      { name: 'nbs', label: 'Código NBS (9 dígitos)', type: 'text', span: 4, ph: '000000000' },
      { name: 'descricao', label: 'Discriminação do serviço (xDescServ)', type: 'textarea', req: 1, span: 12, ph: 'Descreva o serviço prestado, período, contrato de referência…', max: 2000 }
    ] },
    { title: 'Tomador (toma)', desc: 'Quem contratou o serviço', icon: 'building', fields: [
      { name: 'cliente', label: 'Tomador do serviço', type: 'party', req: 1, span: 12 },
      { name: 'email', label: 'E-mail para envio', type: 'text', icon: 'mail', span: 12, ph: 'financeiro@cliente.com.br' }
    ] },
    { title: 'Valores e tributos (valores)', desc: 'Base de cálculo, ISSQN e retenções federais', icon: 'dollar', fields: [
      { name: 'valorServ', label: 'Valor do serviço (vServ)', type: 'money', req: 1, span: 6 },
      { name: 'deducoes', label: 'Deduções / reduções', type: 'money', span: 6 },
      { name: 'aliq', label: 'Alíquota do ISS (pAliq)', type: 'select', span: 3, options: () => opts(['2%', '3%', '4%', '5%']) },
      { name: 'tribISSQN', label: 'Tributação (tribISSQN)', type: 'select', span: 5, options: () => opts([{ value: '1', label: '1 · Operação tributável' }, { value: '2', label: '2 · Imunidade' }, { value: '3', label: '3 · Exportação de serviço' }, { value: '4', label: '4 · Não incidência' }]) },
      { name: 'tpRetISSQN', label: 'Retenção ISS (tpRetISSQN)', type: 'select', span: 4, options: () => opts([{ value: '1', label: '1 · Não retido' }, { value: '2', label: '2 · Retido pelo tomador' }, { value: '3', label: '3 · Retido pelo intermediário' }]) },
      { name: 'irrf', label: 'IRRF retido', type: 'money', span: 3 },
      { name: 'pis', label: 'PIS retido', type: 'money', span: 2 },
      { name: 'cofins', label: 'COFINS retido', type: 'money', span: 2 },
      { name: 'csll', label: 'CSLL retida', type: 'money', span: 2 },
      { name: 'inss', label: 'INSS / CP retido', type: 'money', span: 3 }
    ] }
  ],
  cte: [
    { title: 'Serviço de transporte (ide)', desc: 'Tipo, modal, CFOP e municípios (IBGE)', icon: 'truck', fields: [
      { name: 'cfop', label: 'CFOP', type: 'select', req: 1, span: 8, searchable: 1, options: () => opts([
        { value: '6353', label: '6353 · Transporte a estab. comercial (interestadual)' },
        { value: '5353', label: '5353 · Transporte a estab. comercial (estadual)' },
        { value: '6352', label: '6352 · Transporte a estab. industrial (interestadual)' },
        { value: '5352', label: '5352 · Transporte a estab. industrial (estadual)' },
        { value: '6357', label: '6357 · Transporte a não contribuinte (interestadual)' },
        { value: '6932', label: '6932 · Prestação iniciada em UF diversa' }
      ]), popWidth: 460 },
      { name: 'emissao', label: 'Data de emissão (dhEmi)', type: 'date', req: 1, span: 4 },
      { name: 'tpCTe', label: 'Tipo de CT-e (tpCTe)', type: 'select', span: 4, options: () => opts([{ value: '0', label: '0 · CT-e Normal' }, { value: '1', label: '1 · Complemento de valores' }, { value: '3', label: '3 · CT-e de Substituição' }]) },
      { name: 'modal', label: 'Modal (modal)', type: 'select', span: 4, options: () => opts([{ value: '01', label: '01 · Rodoviário' }, { value: '02', label: '02 · Aéreo' }, { value: '03', label: '03 · Aquaviário' }, { value: '04', label: '04 · Ferroviário' }]) },
      { name: 'tomadorTipo', label: 'Tomador (toma)', type: 'select', span: 4, options: () => opts([{ value: '0', label: '0 · Remetente' }, { value: '1', label: '1 · Expedidor' }, { value: '2', label: '2 · Recebedor' }, { value: '3', label: '3 · Destinatário' }, { value: '4', label: '4 · Outros' }]) },
      { name: 'tipoServ', label: 'Tipo de serviço (tpServ)', type: 'seg', span: 12, options: () => [{ value: '0', label: '0 · Normal' }, { value: '1', label: '1 · Subcontratação' }, { value: '2', label: '2 · Redespacho' }, { value: '3', label: '3 · Redesp. intermediário' }] },
      { name: 'origem', label: 'Município de início (cMunIni)', type: 'select', req: 1, span: 6, searchable: 1, options: CID_OPTS, icon: 'mapPin' },
      { name: 'destino', label: 'Município de término (cMunFim)', type: 'select', req: 1, span: 6, searchable: 1, options: CID_OPTS, icon: 'flag' }
    ] },
    { title: 'Partes', desc: 'Remetente e destinatário da carga', icon: 'building', fields: [
      { name: 'remetente', label: 'Remetente (rem)', type: 'party', req: 1, span: 6 },
      { name: 'cliente', label: 'Destinatário (dest)', type: 'party', req: 1, span: 6 }
    ] },
    { title: 'Carga e documentos (infCarga)', desc: 'Unidade oficial, peso e chaves de NF-e', icon: 'package', fields: [
      { name: 'produto', label: 'Produto predominante (proPred)', type: 'text', req: 1, span: 5, ph: 'Ex.: Soja em grãos' },
      { name: 'cUnid', label: 'Unidade (cUnid)', type: 'select', span: 2, options: () => opts([{ value: '01', label: '01 · KG' }, { value: '02', label: '02 · TON' }, { value: '00', label: '00 · M3' }, { value: '03', label: '03 · UN' }]) },
      { name: 'peso', label: 'Qtd. / peso bruto', type: 'text', req: 1, span: 2, num: 1, ph: '0' },
      { name: 'valorCarga', label: 'Valor da carga (vCarga)', type: 'money', req: 1, span: 3 },
      { name: 'nfes', label: 'NF-e transportadas (chaves de 44 dígitos)', type: 'links', source: 'nfe', req: 1, span: 12 }
    ] },
    { title: 'Valores e ICMS (vPrest / rodo)', desc: 'Componentes da prestação, CST e RNTRC', icon: 'dollar', fields: [
      { name: 'fretePeso', label: 'Frete peso', type: 'money', req: 1, span: 3 },
      { name: 'pedagio', label: 'Pedágio', type: 'money', span: 3 },
      { name: 'gris', label: 'GRIS', type: 'money', span: 3 },
      { name: 'adValorem', label: 'Ad valorem', type: 'money', span: 3 },
      { name: 'cst', label: 'Situação tributária (CST)', type: 'select', span: 5, options: () => CST_ICMS_CTE },
      { name: 'aliqIcms', label: 'Alíquota ICMS (pICMS)', type: 'select', span: 3, options: () => opts(['7%', '12%', '17%', '18%']) },
      { name: 'rntrc', label: 'RNTRC (8 dígitos)', type: 'text', req: 1, span: 4, ph: '00000000', max: 8 },
      { name: 'obs', label: 'Observações (xObs)', type: 'textarea', span: 12, ph: 'Observações gerais da prestação…', max: 2000 }
    ] }
  ],
  mdfe: [
    { title: 'Identificação e percurso', desc: 'Emitente, tipo de carga e UFs intermediárias (UFPer)', icon: 'route', fields: [
      { name: 'tpEmit', label: 'Tipo de emitente (tpEmit)', type: 'seg', span: 12, options: () => [{ value: '1', label: '1 · Prestador (vincula CT-e)' }, { value: '2', label: '2 · Carga própria (vincula NF-e)' }] },
      { name: 'tpTransp', label: 'Transportador (tpTransp)', type: 'select', span: 12, options: () => opts([{ value: '1', label: '1 · ETC (Empresa)' }, { value: '2', label: '2 · TAC (Autônomo)' }, { value: '3', label: '3 · CTC (Cooperativa)' }]) },
      { name: 'ufIni', label: 'UF carregamento (UFIni)', type: 'select', req: 1, span: 4, searchable: 1, options: UF_OPTS },
      { name: 'munCarrega', label: 'Município carregamento', type: 'select', req: 1, span: 4, searchable: 1, options: CID_OPTS, icon: 'mapPin' },
      { name: 'ufFim', label: 'UF descarregamento (UFFim)', type: 'select', req: 1, span: 4, searchable: 1, options: UF_OPTS },
      { name: 'percurso', label: 'UFs intermediárias de percurso (UFPer)', type: 'chips', span: 12, hint: 'Atenção SEFAZ (Rej. 663): informe SOMENTE as UFs de passagem entre origem e destino — não inclua UFIni nem UFFim.' },
      { name: 'inicio', label: 'Início previsto da viagem', type: 'date', req: 1, span: 4 },
      { name: 'tipoCarga', label: 'Tipo de carga (tpCarga)', type: 'select', span: 8, options: () => TIPOS_CARGA_MDFE }
    ] },
    { title: 'Veículo e condutor (rodo)', desc: 'Tração (tara, tpRod, tpCar), reboque e motorista', icon: 'truck', fields: [
      { name: 'veiculo', label: 'Veículo de tração', type: 'select', req: 1, span: 6, searchable: 1, options: VEI_OPTS, icon: 'truck' },
      { name: 'reboque', label: 'Reboque (veicReboque)', type: 'select', span: 6, options: () => opts(['Sem reboque', ...REBOQUES]) },
      { name: 'tara', label: 'Tara (kg)', type: 'text', req: 1, span: 4, suffix: 'kg', num: 1, ph: '0' },
      { name: 'tpRod', label: 'Tipo rodado (tpRod)', type: 'select', span: 4, options: () => Object.entries(TIPOS_ROD).map(([value, label]) => ({ value, label: `${value} · ${label}` })) },
      { name: 'tpCar', label: 'Tipo carroceria (tpCar)', type: 'select', span: 4, options: () => Object.entries(TIPOS_CAR).map(([value, label]) => ({ value, label: `${value} · ${label}` })) },
      { name: 'motorista', label: 'Condutor', type: 'select', req: 1, span: 6, searchable: 1, options: MOT_OPTS, icon: 'user' },
      { name: 'rntrc', label: 'RNTRC (8 dígitos)', type: 'text', req: 1, span: 6, max: 8 }
    ] },
    { title: 'Documentos (infDoc)', desc: 'CT-e (tpEmit=1) ou NF-e (tpEmit=2) vinculados', icon: 'link', fields: [
      { name: 'ctes', label: 'Documentos fiscais da carga', type: 'links', source: 'cte', req: 1, span: 12 }
    ] },
    { title: 'Seguro e totais (seg / tot)', desc: 'Responsável, seguradora (CNPJ), apólice e averbação', icon: 'shield', fields: [
      { name: 'respSeg', label: 'Responsável pelo seguro (respSeg)', type: 'seg', span: 12, options: () => [{ value: '1', label: '1 · Emitente do MDF-e' }, { value: '2', label: '2 · Responsável pela contratação' }] },
      { name: 'seguradora', label: 'Seguradora (xSeg)', type: 'select', span: 6, options: SEG_OPTS },
      { name: 'apolice', label: 'Número da apólice (nApol)', type: 'text', span: 3 },
      { name: 'averbacao', label: 'Número da averbação (nAver)', type: 'text', span: 3 },
      { name: 'produtoPred', label: 'Produto predominante (xProd)', type: 'text', span: 6 },
      { name: 'ciotRef', label: 'CIOT da operação (infCIOT)', type: 'select', span: 6, searchable: 1, options: () => [{ value: '', label: 'Não se aplica (frota própria)' }, ...DB.ciot.filter(d => d.status === 'autorizada').slice(0, 6).map(d => ({ value: d.id, label: docNumber(d), hint: d.parte.nome }))] },
      { name: 'infCpl', label: 'Informações complementares (infCpl)', type: 'textarea', span: 12, max: 2000 }
    ] }
  ],
  ciot: [
    { title: 'Contratado (TAC)', desc: 'Transportador autônomo, RNTRC (8 dígitos) e eixos', icon: 'user', fields: [
      { name: 'motorista', label: 'Transportador autônomo (TAC)', type: 'select', req: 1, span: 6, searchable: 1, options: MOT_OPTS, icon: 'user' },
      { name: 'tipoTac', label: 'Tipo de viagem (ANTT)', type: 'seg', span: 6, options: () => [{ value: 'TAC-Independente', label: 'Padrão (Indep.)' }, { value: 'TAC-Agregado', label: 'TAC-Agregado' }] },
      { name: 'veiculo', label: 'Veículo', type: 'select', req: 1, span: 5, searchable: 1, options: VEI_OPTS, icon: 'truck' },
      { name: 'eixos', label: 'Eixos (Piso Mínimo)', type: 'select', req: 1, span: 3, options: () => opts(['2', '3', '4', '5', '6', '7', '9'].map(e => ({ value: e, label: `${e} eixos` }))) },
      { name: 'rntrcTac', label: 'RNTRC do contratado (8 dígitos)', type: 'text', req: 1, span: 4, ph: '00000000', max: 8 }
    ] },
    { title: 'Operação e carga (ANTT)', desc: 'Municípios (IBGE), distância, NCM 4 dígitos e categoria', icon: 'route', fields: [
      { name: 'origem', label: 'Origem (cMun)', type: 'select', req: 1, span: 5, searchable: 1, options: CID_OPTS, icon: 'mapPin' },
      { name: 'destino', label: 'Destino (cMun)', type: 'select', req: 1, span: 5, searchable: 1, options: CID_OPTS, icon: 'flag' },
      { name: 'distanciaKm', label: 'Distância', type: 'text', req: 1, span: 2, suffix: 'km', num: 1, ph: '0' },
      { name: 'inicio', label: 'Início da operação', type: 'date', req: 1, span: 4 },
      { name: 'fim', label: 'Término previsto', type: 'date', req: 1, span: 4 },
      { name: 'peso', label: 'Peso da carga', type: 'text', span: 4, suffix: 'kg', num: 1, ph: '0' },
      { name: 'ncmCarga', label: 'NCM (4 dígitos ANTT)', type: 'text', req: 1, span: 3, ph: '1201', max: 4 },
      { name: 'tipoCargaAntt', label: 'Categoria ANTT (Piso Mínimo)', type: 'select', req: 1, span: 5, options: () => opts(['Granel sólido', 'Carga geral', 'Neogranel', 'Frigorificada', 'Perigosa']) },
      { name: 'carga', label: 'Natureza da carga', type: 'select', span: 4, options: () => opts(CARGAS) }
    ] },
    { title: 'Valores e pagamento (IPEF)', desc: 'Frete, adiantamento e Vale-Pedágio Obrigatório (Lei 10.209)', icon: 'wallet', fields: [
      { name: 'frete', label: 'Valor do frete contratado', type: 'money', req: 1, span: 4 },
      { name: 'adiantamento', label: 'Adiantamento (máx. 70%)', type: 'money', span: 4 },
      { name: 'pedagio', label: 'Vale-Pedágio Obrigatório', type: 'money', span: 4 },
      { name: 'formaPag', label: 'Forma de pagamento (IPEF)', type: 'select', req: 1, span: 6, options: () => opts(PAGAMENTOS_CIOT) },
      { name: 'chavePix', label: 'Chave PIX / conta do TAC', type: 'text', span: 6, ph: 'CPF, e-mail ou telefone' }
    ] }
  ]
};

const TIPS = {
  nfe: 'Alíquota ICMS SP (Res. Senado 22/1989 e 13/2012): 18% interno SP · 12% Sul/Sudeste · 7% N/NE/CO/ES · 4% importado interestadual.',
  nfse: 'Padrão Nacional (DPS v1.00): utiliza código cTribNac (6 dígitos), NBS (9 dígitos) e código IBGE de 7 dígitos do município.',
  cte: 'CT-e 4.00 é transmitido de forma síncrona (autorizador próprio SEFAZ-SP). ICMS rodoviário saindo de SP: 12% (SP/Sul/Sudeste) ou 7% (N/NE/CO/ES).',
  mdfe: 'Regra SEFAZ (Rej. 663): em UFPer entram apenas as UFs intermediárias do trajeto. O MDF-e deve ser encerrado após a descarga.',
  ciot: 'Res. ANTT 5.862/2019: RNTRC com 8 dígitos, Vale-Pedágio separado do frete (Lei 10.209/2001) e conferência do Piso Mínimo por eixo × km.'
};

const W = { type: null, step: 0, data: {}, errors: {}, maxStep: 0, done: false, prefillFrom: null };

function wizDefaults(type) {
  const today = toISO(TODAY);
  switch (type) {
    case 'nfe': return { natureza: '', serie: '1', tipo: '1', finalidade: '1', idDest: '1', emissao: today, presenca: '9', consumidor: false, cliente: '', indIE: '1', email: '', itens: [], modFrete: '0', veiculo: '', volumes: '', especie: 'Big Bag', pesoLiquido: '', pesoBruto: '', frete: '', seguro: '', desconto: '', indPag: '1', pagamento: '15', vencimento: toISO(new Date(+TODAY + 28 * DAY)), infCpl: '' };
    case 'nfse': return { competencia: today, municipio: 'Campinas/SP', servico: '', nbs: '', descricao: '', cliente: '', email: '', valorServ: '', deducoes: '', aliq: '5%', tribISSQN: '1', tpRetISSQN: '1', irrf: '', pis: '', cofins: '', csll: '', inss: '' };
    case 'cte': return { cfop: '', emissao: today, tpCTe: '0', modal: '01', tipoServ: '0', tomadorTipo: '0', origem: 'Campinas/SP', destino: '', remetente: '', cliente: '', produto: '', cUnid: '01', peso: '', valorCarga: '', nfes: [], fretePeso: '', pedagio: '', gris: '', adValorem: '', cst: '00', aliqIcms: '12%', rntrc: EMPRESA.rntrc, obs: '' };
    case 'mdfe': return { tpEmit: '1', tpTransp: '1', ufIni: 'SP', munCarrega: 'Campinas/SP', ufFim: '', percurso: [], inicio: today, tipoCarga: '01', veiculo: '', reboque: 'Sem reboque', tara: '', tpRod: '03', tpCar: '03', motorista: '', rntrc: EMPRESA.rntrc, ctes: [], respSeg: '1', seguradora: SEGURADORAS[0].nome, apolice: '', averbacao: '', produtoPred: '', ciotRef: '', infCpl: '' };
    case 'ciot': return { motorista: '', tipoTac: 'TAC-Independente', veiculo: '', eixos: '9', rntrcTac: '', origem: 'Campinas/SP', destino: '', distanciaKm: '', inicio: today, fim: toISO(new Date(+TODAY + 3 * DAY)), peso: '', ncmCarga: '1201', tipoCargaAntt: 'Granel sólido', carga: CARGAS[0], frete: '', adiantamento: '', pedagio: '', formaPag: PAGAMENTOS_CIOT[0], chavePix: '' };
  }
}
function wizSample(type) {
  const nfes = DB.nfe.filter(d => d.status === 'autorizada').slice(0, 2).map(d => d.id);
  const ctes = DB.cte.filter(d => d.status === 'autorizada').slice(0, 2).map(d => d.id);
  switch (type) {
    case 'nfe': return {
      natureza: 'Venda de produção do estabelecimento', idDest: '2', cliente: '7', email: CLIENTES[7].email,
      itens: [
        { cod: 'SOJ-001', desc: PRODUTOS[0].desc, ean: PRODUTOS[0].ean, un: 'TON', ncm: PRODUTOS[0].ncm, cfop: '6101', orig: '0', cst: '00', qtd: '32', preco: '2.150,00' },
        { cod: 'FAR-046', desc: PRODUTOS[2].desc, ean: PRODUTOS[2].ean, un: 'TON', ncm: PRODUTOS[2].ncm, cfop: '6101', orig: '0', cst: '00', qtd: '12', preco: '1.980,00' }
      ],
      veiculo: '0', volumes: '44', especie: 'Big Bag', pesoLiquido: '44.000', pesoBruto: '44.180', frete: '4.850,00', seguro: '320,00',
      infCpl: 'Pedido de compra nº 88421 · Entrega no armazém 3 · Horário de recebimento das 7h às 17h.'
    };
    case 'nfse': return {
      servico: '110401', nbs: '106012000',
      descricao: 'Serviço de armazenagem de 1.200 toneladas de soja em grãos no armazém de Paranaguá/PR, referente ao período de 01 a 28 de dezembro, conforme contrato nº 2026/118.',
      cliente: '13', email: CLIENTES[13].email, valorServ: '18.600,00', irrf: '279,00', pis: '120,90', cofins: '558,00', csll: '186,00'
    };
    case 'cte': return {
      cfop: '6353', destino: 'Rio Verde/GO', remetente: '3', cliente: '7', produto: 'Soja em grãos',
      cUnid: '01', peso: '44.000', valorCarga: '92.560,00', nfes,
      fretePeso: '8.120,00', pedagio: '612,40', gris: '185,12', adValorem: '277,68', aliqIcms: '7%'
    };
    case 'mdfe': return {
      tpEmit: '1', ufFim: 'GO', percurso: ['MG'], veiculo: '0', reboque: REBOQUES[0],
      tara: '18500', tpRod: '03', tpCar: '03', motorista: '0', ctes,
      apolice: '1180045527', averbacao: '0001284466190', produtoPred: 'Soja em grãos'
    };
    case 'ciot': return {
      motorista: '0', veiculo: '0', eixos: '9', rntrcTac: MOTORISTAS[0].rntrc,
      destino: 'Rio Verde/GO', distanciaKm: '860', peso: '44.000', ncmCarga: '1201', tipoCargaAntt: 'Granel sólido', carga: 'Soja em grãos',
      frete: '11.400,00', adiantamento: '4.560,00', pedagio: '612,40', chavePix: MOTORISTAS[0].cpf
    };
  }
}
function prefillFromDoc(d) {
  const ci = d.parte ? String(CLIENTES.indexOf(d.parte)) : '';
  switch (d.type) {
    case 'nfe': return { natureza: d.natureza.nome, idDest: d.idDest || (d.parte.uf === 'SP' ? '1' : '2'), cliente: ci, email: d.parte.email, itens: d.itens.map(it => ({ cod: it.cod, desc: it.desc, ean: it.ean || 'SEM GTIN', un: it.un, ncm: it.ncm, cfop: it.cfop || d.cfop, orig: it.orig || '0', cst: it.cstIcms || '00', qtd: String(it.qtd), preco: moneyStr(it.preco) })) };
    case 'nfse': return { servico: d.servico.cTribNac, nbs: d.servico.nbs, cliente: ci, valorServ: moneyStr(d.valor), aliq: d.aliq + '%', descricao: d.servico.desc };
    case 'cte': return { cfop: d.cfop, origem: `${d.origem[0]}/${d.origem[1]}`, destino: `${d.destino[0]}/${d.destino[1]}`, remetente: String(CLIENTES.indexOf(d.remetente)), cliente: String(CLIENTES.indexOf(d.destinatario)), produto: d.produto, peso: fmtNum(d.peso), valorCarga: moneyStr(d.valorCarga), fretePeso: moneyStr(d.valor), aliqIcms: (d.aliqIcms || 12) + '%' };
    case 'mdfe': return { tpEmit: d.tpEmit || '1', ufIni: d.origem[1], munCarrega: `${d.origem[0]}/${d.origem[1]}`, ufFim: d.destino[1], percurso: (d.ufPer || ufPercursoOf(d.origem[1], d.destino[1])).slice(), veiculo: String(VEICULOS.indexOf(d.veiculo)), tara: String(d.veiculo.tara), tpRod: d.veiculo.tpRod, tpCar: d.veiculo.tpCar, motorista: String(MOTORISTAS.indexOf(d.motorista)), produtoPred: d.produto };
    case 'ciot': return { motorista: String(MOTORISTAS.indexOf(d.motorista)), veiculo: String(VEICULOS.indexOf(d.veiculo)), eixos: String(d.eixos || d.veiculo.eixos), rntrcTac: d.motorista.rntrc, origem: `${d.origem[0]}/${d.origem[1]}`, destino: `${d.destino[0]}/${d.destino[1]}`, distanciaKm: String(d.distanciaKm || 860), frete: moneyStr(d.valor), adiantamento: moneyStr(d.adiantamento), pedagio: moneyStr(d.pedagio), formaPag: d.pagamento };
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
      const cli = d.cliente !== '' ? CLIENTES[+d.cliente] : null;
      const orig0 = d.itens?.[0]?.orig || '0';
      const aliq = icmsAliqFromSP(cli ? cli.uf : 'SP', orig0, false);
      const total = prod + frete + seg - desc;
      const icms = total * aliq / 100;
      const pisCof = prod * 0.0925; // Lucro Real ref. (1,65% + 7,6%)
      return {
        party: cli?.nome, partyLabel: 'Destinatário',
        rows: [
          ['Produtos (vProd)', fmtBRL(prod)],
          ['Frete (vFrete)', fmtBRL(frete)],
          ['Seguro (vSeg)', fmtBRL(seg)],
          ['Desconto (vDesc)', '− ' + fmtBRL(desc)],
          [`ICMS estimado (${aliq}%)`, fmtBRL(icms), 1],
          ['PIS/COFINS est. (9,25%)', fmtBRL(pisCof), 1]
        ],
        total: ['Valor total da NF-e (vNF)', total]
      };
    }
    case 'nfse': {
      const v = m(d.valorServ), ded = m(d.deducoes), aliq = parseFloat(d.aliq) || 0, base = Math.max(0, v - ded), iss = base * aliq / 100;
      const issRet = d.tpRetISSQN === '2' || d.tpRetISSQN === '3';
      const ret = m(d.irrf) + m(d.pis) + m(d.cofins) + m(d.csll) + m(d.inss) + (issRet ? iss : 0);
      return {
        party: d.cliente !== '' ? CLIENTES[+d.cliente].nome : null, partyLabel: 'Tomador',
        rows: [
          ['Valor do serviço (vServ)', fmtBRL(v)],
          ['Deduções', '− ' + fmtBRL(ded)],
          ['Base de cálculo', fmtBRL(base)],
          [`ISS (${aliq}%)${issRet ? ' · retido' : ''}`, fmtBRL(iss), 1],
          ['Retenções federais/ISS', '− ' + fmtBRL(ret)]
        ],
        total: ['Valor líquido estimado', Math.max(0, v - ret)]
      };
    }
    case 'cte': {
      const comp = m(d.fretePeso) + m(d.pedagio) + m(d.gris) + m(d.adValorem), aliq = parseFloat(d.aliqIcms) || 0;
      return {
        party: d.cliente !== '' ? CLIENTES[+d.cliente].nome : null, partyLabel: 'Destinatário',
        route: d.origem && d.destino ? [d.origem, d.destino] : null,
        rows: [
          ['Frete peso', fmtBRL(m(d.fretePeso))],
          ['Pedágio', fmtBRL(m(d.pedagio))],
          ['GRIS + Ad valorem', fmtBRL(m(d.gris) + m(d.adValorem))],
          [`ICMS (${aliq}%) · CST ${d.cst}`, fmtBRL(comp * aliq / 100), 1],
          ['NF-e vinculadas', (d.nfes || []).length]
        ],
        total: ['Total da prestação (vTPrest)', comp]
      };
    }
    case 'mdfe': {
      const docs = (d.ctes || []).map(findDoc).filter(Boolean);
      const peso = docs.reduce((s, x) => s + (x.type === 'cte' ? x.peso : (x.itens || []).filter(i => i.un === 'TON').reduce((a, i) => a + i.qtd * 1000, 0)), 0);
      const valor = docs.reduce((s, x) => s + (x.type === 'cte' ? x.valorCarga : x.valor), 0);
      const mot = d.motorista !== '' ? MOTORISTAS[+d.motorista].nome : null;
      const rota = d.ufIni && d.ufFim ? [d.ufIni, ...(d.percurso || []), d.ufFim] : (d.percurso || []);
      return {
        party: mot, partyLabel: 'Condutor', perc: rota,
        rows: [
          [d.tpEmit === '2' ? 'NF-e vinculadas' : 'CT-e vinculados', docs.length],
          ['Peso total (qCarga)', fmtNum(peso) + ' kg'],
          ['Veículo', d.veiculo !== '' ? `${VEICULOS[+d.veiculo].placa} · ${fmtNum(d.tara || VEICULOS[+d.veiculo].tara)} kg` : '—'],
          ['UFs interm. (UFPer)', (d.percurso || []).length ? d.percurso.join(', ') : 'Direto (vizinhas)']
        ],
        total: ['Valor total da carga (vCarga)', valor]
      };
    }
    case 'ciot': {
      const fr = m(d.frete), ad = m(d.adiantamento), pd = m(d.pedagio);
      const piso = pisoMinimoAntt(d);
      return {
        party: d.motorista !== '' ? MOTORISTAS[+d.motorista].nome : null, partyLabel: 'Contratado (TAC)',
        route: d.origem && d.destino ? [d.origem, d.destino] : null,
        rows: [
          ['Frete contratado', fmtBRL(fr)],
          ['Adiantamento', fmtBRL(ad) + (fr ? ` · ${Math.round(ad / fr * 100)}%` : '')],
          ['Saldo a pagar', fmtBRL(Math.max(0, fr - ad))],
          ['Vale-Pedágio (à parte)', fmtBRL(pd)],
          ['Piso mínimo est. ANTT', piso ? fmtBRL(piso) : 'Informe km', 1]
        ],
        total: ['Total desembolso (frete + VPO)', fr + pd]
      };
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
          + (cli ? `<div class="party-card">${avatar(cli.nome, 'lg')}<div class="pc-main"><strong>${esc(cli.nome)}</strong><span>CNPJ ${cli.doc} · IE ${cli.ie}</span><span>${esc(cli.end)} · ${cli.cidade}/${cli.uf} (IBGE ${cli.ibge})</span></div><span class="pill success">${icon('check', 12)}Ativo SEFAZ</span></div>`
            : `<div class="party-empty">${icon('building', 18)}<span>Nenhum cadastro selecionado. Os dados fiscais e código IBGE serão preenchidos automaticamente.</span></div>`);
        break;
      }
      case 'items': {
        const items = W.data.itens;
        c = `<div class="items ${err ? 'invalid' : ''}">
          ${items.length ? `<div class="items-head"><span>Produto</span><span>Quantidade</span><span>Valor unitário</span><span class="r">Total</span><span></span></div>` : ''}
          ${items.map((it, i) => `<div class="item-block">
            <div class="item-row">
              <div class="ir-prod">${UI.select({ value: it.cod, searchable: true, placeholder: 'Selecione o produto', options: PROD_OPTS(), popWidth: 420, onChange: val => {
                const p = PRODUTOS.find(x => x.cod === val);
                const cli = W.data.cliente !== '' ? CLIENTES[+W.data.cliente] : null;
                const nat = NATUREZAS.find(n => n.nome === W.data.natureza) || NATUREZAS[0];
                const cfop = cli && cli.uf !== 'SP' ? nat.cfop[1] : nat.cfop[0];
                Object.assign(it, { cod: p.cod, desc: p.desc, ean: p.ean, un: p.un, ncm: p.ncm, cfop, orig: p.orig, cst: p.cstIcms, preco: moneyStr(p.preco) });
                clearErr('itens'); renderBody(); renderSummary();
              } })}</div>
              <div class="input sm"><input data-item="${i}" data-k="qtd" value="${esc(it.qtd)}" inputmode="decimal" autocomplete="off" placeholder="0"><em>${it.un || ''}</em></div>
              <div class="input sm"><span class="pre">R$</span><input data-item="${i}" data-k="preco" data-money value="${esc(it.preco)}" inputmode="decimal" autocomplete="off" placeholder="0,00"></div>
              <div class="item-total" data-total="${i}">${fmtBRL(itemTotal(it))}</div>
              <button class="icon-btn sm" data-rmitem="${i}" data-tip="Remover">${icon('trash', 15)}</button>
            </div>
            ${it.cod ? `<div class="item-fiscal">
              <span class="if-tag">NCM <b>${esc(it.ncm)}</b></span>
              <span class="if-tag">GTIN <b>${esc(it.ean || 'SEM GTIN')}</b></span>
              <div class="if-field"><small>CFOP</small><div class="input xs"><input data-item="${i}" data-k="cfop" value="${esc(it.cfop || '5101')}" maxlength="4" autocomplete="off"></div></div>
              <div class="if-field"><small>Orig.</small>${UI.select({ value: it.orig || '0', cls: 'xs', popWidth: 240, options: ORIG_LIST, onChange: val => { it.orig = val; renderSummary(); } })}</div>
              <div class="if-field"><small>CST ICMS</small>${UI.select({ value: it.cst || '00', cls: 'xs', popWidth: 110, options: opts(CST_ICMS_NFE), onChange: val => { it.cst = val; renderSummary(); } })}</div>
            </div>` : ''}
          </div>`).join('')}
          ${items.length ? '' : `<div class="items-empty">${icon('package', 26)}<strong>Nenhum produto adicionado</strong><span>Adicione os itens com NCM, CFOP, Origem e CST ICMS.</span></div>`}
          <div class="items-foot"><button class="btn soft sm" data-additem>${icon('plus', 15)}Adicionar produto</button><div class="items-sum">Total dos produtos <strong data-itemsum>${fmtBRL(itemsSum())}</strong></div></div></div>`;
        break;
      }
      case 'links': {
        const dynSrc = (type === 'mdfe' && W.data.tpEmit === '2') ? 'nfe' : f.source;
        const src = DB[dynSrc].filter(d => isValid(d.status)).slice(0, 8), sel = W.data[f.name] || [];
        const label = dynSrc === 'nfe' ? 'NF-e (carga própria)' : 'CT-e (prestação)';
        c = `<div class="links ${err ? 'invalid' : ''}"><div class="links-head"><span>${sel.length} de ${src.length} ${label} selecionados</span><button class="link-btn" data-linkall="${f.name}" data-src="${dynSrc}">${sel.length === src.length ? 'Desmarcar todos' : 'Selecionar todos'}</button></div>${src.map(d => `<div class="link-row ${sel.includes(d.id) ? 'on' : ''}" data-link="${d.id}" data-lf="${f.name}">${UI.check(sel.includes(d.id))}${typeChip(d.type)}<div class="lr-main"><strong>${docTitle(d)}</strong><span>${esc(partyName(d))}${d.type === 'cte' ? ` · ${d.origem[0]} → ${d.destino[0]}` : ''}</span></div><span class="lr-meta">${d.type === 'cte' ? fmtNum(d.peso) + ' kg' : fmtDate(d.emissao)}</span><strong class="money">${fmtBRL(d.type === 'cte' ? d.valorCarga : d.valor)}</strong></div>`).join('')}</div>`;
        break;
      }
      case 'chips': {
        const sel = W.data[f.name] || [];
        const uIni = W.data.ufIni, uFim = W.data.ufFim;
        const full = uIni && uFim ? [uIni, ...sel, uFim] : sel;
        c = `<div class="chips">${UFS.map(u => {
          const isEnd = u === uIni || u === uFim;
          return `<button type="button" class="chip-opt ${sel.includes(u) ? 'on' : ''} ${isEnd ? 'is-endpoint' : ''}" data-chip="${u}" data-cf="${f.name}" ${isEnd ? 'data-tip="UF inicial/final não entra em UFPer (Rej. 663)"' : ''}>${u}${sel.includes(u) ? `<em>${sel.indexOf(u) + 1}</em>` : ''}</button>`;
        }).join('')}</div>
          ${full.length ? `<div class="perc big">${full.map((u, i) => `${i ? '<i></i>' : ''}<span class="${i === 0 || i === full.length - 1 ? 'end' : ''}">${u}</span>`).join('')}</div>` : ''}`;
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
    if (f.type === 'chips') return (v || []).length ? (v || []).join(' › ') : 'Nenhuma UF intermediária (UFs limítrofes)';
    return v ? v + (f.suffix ? ' ' + f.suffix : '') : '—';
  };

  function renderReview() {
    const checks = [
      ['Estrutura do XML validada', `Leiaute oficial ${D.modelo}`],
      ['Certificado digital válido', `${CERT.tipo} · vence em ${fmtDate(CERT.validade)}`],
      [`${D.orgao} disponível`, type === 'cte' ? 'Transmissão síncrona 4.00 ativa' : 'Serviço operando normalmente'],
      ['Regras fiscais conferidas', type === 'mdfe' ? 'UFPer, RNTRC (8 dígitos) e seguro OK' : type === 'ciot' ? 'RNTRC (8 dígitos) e Piso Mínimo ANTT' : 'Alíquotas, CFOP e códigos IBGE OK']
    ];
    return `<div class="review">
      <div class="checks">${checks.map(c => `<div class="chk">${icon('checkCircle', 18)}<div><strong>${c[0]}</strong><small>${c[1]}</small></div></div>`).join('')}</div>
      ${steps.map((s, i) => `<div class="rv-card"><div class="rv-head"><span class="rv-ic">${icon(s.icon, 16)}</span><strong>${s.title}</strong><button class="link-btn" data-goto="${i}">${icon('edit', 14)}Editar</button></div>
        <div class="rv-grid">${s.fields.filter(f => f.type !== 'textarea' || W.data[f.name]).map(f => `<div class="rv-f ${f.span === 12 ? 'full' : ''}"><small>${f.label}</small><span>${esc(displayVal(f, W.data[f.name]))}</span></div>`).join('')}</div></div>`).join('')}
      ${App.ambiente === 'homologacao' ? `<div class="callout info">${icon('info', 18)}<div><strong>Ambiente de homologação (tpAmb=2)</strong><span>Este documento será transmitido sem valor fiscal, apenas para testes e demonstração.</span></div></div>` : ''}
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
    if (type === 'nfe' && name === 'cliente' && val !== '') {
      const cli = CLIENTES[+val];
      W.data.idDest = cli.uf === 'SP' ? '1' : '2';
      W.data.email = cli.email;
      const nat = NATUREZAS.find(n => n.nome === W.data.natureza) || NATUREZAS[0];
      const cfop = cli.uf === 'SP' ? nat.cfop[0] : nat.cfop[1];
      W.data.itens.forEach(it => { it.cfop = cfop; });
    }
    if (type === 'nfse' && name === 'servico' && val) {
      const s = SERVICOS.find(x => x.cTribNac === val);
      if (s) W.data.nbs = s.nbs;
    }
    if (type === 'mdfe' && (name === 'ufIni' || name === 'ufFim') && W.data.ufIni && W.data.ufFim) {
      W.data.percurso = ufPercursoOf(W.data.ufIni, W.data.ufFim);
    }
    if (type === 'mdfe' && name === 'veiculo' && val !== '') {
      const v = VEICULOS[+val];
      W.data.tara = String(v.tara); W.data.tpRod = v.tpRod; W.data.tpCar = v.tpCar;
    }
    if (type === 'mdfe' && name === 'tpEmit') {
      W.data.ctes = [];
    }
    if (type === 'ciot' && name === 'motorista' && val !== '') W.data.rntrcTac = MOTORISTAS[+val].rntrc;
    if (type === 'ciot' && name === 'veiculo' && val !== '') W.data.eixos = String(VEICULOS[+val].eixos);
    if (type === 'cte' && (name === 'origem' || name === 'destino') && W.data.origem && W.data.destino) {
      const ufO = W.data.origem.split('/')[1], ufD = W.data.destino.split('/')[1];
      W.data.cfop = ufO === ufD ? '5353' : '6353';
      W.data.aliqIcms = icmsAliqFromSP(ufD, '0', true) + '%';
    }
    if (name === 'cliente' && val !== '' && 'email' in W.data && type !== 'nfe') W.data.email = CLIENTES[+val].email;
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
    if ((type === 'cte' && i === 3) || (type === 'mdfe' && i === 1)) {
      const r = String(W.data.rntrc || '').replace(/\D/g, '');
      if (r.length !== 8) errs.rntrc = 'RNTRC deve conter exatamente 8 dígitos (XSD SEFAZ)';
    }
    if (type === 'mdfe' && i === 0 && W.data.percurso?.some(u => u === W.data.ufIni || u === W.data.ufFim)) {
      errs.percurso = 'Rejeição 663: UF inicial e UF final não devem constar em UFPer';
    }
    if (type === 'ciot' && i === 0 && String(W.data.rntrcTac || '').replace(/\D/g, '').length !== 8) {
      errs.rntrcTac = 'RNTRC do TAC deve conter 8 dígitos';
    }
    if (type === 'ciot' && i === 1 && String(W.data.ncmCarga || '').replace(/\D/g, '').length !== 4) {
      errs.ncmCarga = 'Informe os 4 primeiros dígitos do NCM';
    }
    if (type === 'ciot' && i === 2 && parseMoney(W.data.adiantamento) > parseMoney(W.data.frete) * .7) {
      errs.adiantamento = 'O adiantamento não pode ultrapassar 70% do frete';
    }
    if (type === 'cte' && i === 0 && W.data.origem && W.data.origem === W.data.destino) {
      errs.destino = 'O término deve ser diferente do início';
    }
    if (!silent) {
      steps[i].fields.forEach(f => delete W.errors[f.name]);
      Object.assign(W.errors, errs);
    }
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
      const totEl = body.querySelector(`[data-total="${t.dataset.item}"]`);
      if (totEl) totEl.textContent = fmtBRL(itemTotal(it));
      const sumEl = body.querySelector('[data-itemsum]');
      if (sumEl) sumEl.textContent = fmtBRL(itemsSum());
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
  body.addEventListener('ui-seg', e => setVal(e.detail.field, e.detail.value, type === 'mdfe' && e.detail.field === 'tpEmit'));
  body.addEventListener('ui-toggle', e => setVal(e.detail.field, e.detail.on, true));
  body.addEventListener('click', e => {
    if (e.target.closest('[data-additem]')) { W.data.itens.push({ cod: '', desc: '', ean: 'SEM GTIN', un: '', ncm: '', cfop: '5101', orig: '0', cst: '00', qtd: '1', preco: '' }); clearErr('itens'); renderBody(); renderSummary(); return; }
    const rm = e.target.closest('[data-rmitem]'); if (rm) { W.data.itens.splice(+rm.dataset.rmitem, 1); renderBody(); renderSummary(); return; }
    const la = e.target.closest('[data-linkall]');
    if (la) { const f = la.dataset.linkall, srcKey = la.dataset.src || (f === 'nfes' ? 'nfe' : 'cte'), src = DB[srcKey].filter(d => isValid(d.status)).slice(0, 8).map(d => d.id); W.data[f] = (W.data[f] || []).length === src.length ? [] : src; clearErr(f); autoFill(f); renderBody(); renderSummary(); return; }
    const lk = e.target.closest('[data-link]');
    if (lk) { const f = lk.dataset.lf, id = lk.dataset.link, arr = W.data[f] = W.data[f] || []; const ix = arr.indexOf(id); ix >= 0 ? arr.splice(ix, 1) : arr.push(id); clearErr(f); autoFill(f); renderBody(); renderSummary(); return; }
    const ch = e.target.closest('[data-chip]');
    if (ch) {
      const f = ch.dataset.cf, u = ch.dataset.chip, arr = W.data[f];
      if (type === 'mdfe' && (u === W.data.ufIni || u === W.data.ufFim)) {
        toast({ title: 'Regra SEFAZ (Rejeição 663)', msg: `A UF ${u} já é origem/destino e não deve constar em UFPer`, tone: 'warning', duration: 3000 });
        return;
      }
      const ix = arr.indexOf(u); ix >= 0 ? arr.splice(ix, 1) : arr.push(u);
      clearErr(f); renderBody(); renderSummary(); return;
    }
    const gt = e.target.closest('[data-goto]'); if (gt) go(+gt.dataset.goto);
  });
  function autoFill(f) {
    if (type === 'cte' && f === 'nfes') {
      const docs = W.data.nfes.map(findDoc).filter(Boolean);
      if (docs.length) { const v = docs.reduce((s, d) => s + d.valor, 0); W.data.valorCarga = moneyStr(v); const peso = docs.reduce((s, d) => s + d.itens.filter(i => i.un === 'TON').reduce((a, i) => a + i.qtd * 1000, 0), 0); if (peso) W.data.peso = fmtNum(peso); if (!W.data.produto) W.data.produto = docs[0].itens[0].desc; }
    }
    if (type === 'mdfe' && f === 'ctes' && !W.data.produtoPred) {
      const d0 = findDoc(W.data.ctes[0]);
      if (d0) W.data.produtoPred = d0.type === 'cte' ? d0.produto : (d0.itens?.[0]?.desc || 'Carga geral');
    }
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
    toast({ title: 'Dados de exemplo preenchidos', msg: 'Campos no padrão oficial prontos para revisão', tone: 'info' });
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
        const msgOk = type === 'ciot' ? 'CIOT gerado com sucesso'
          : (type === 'cte' || type === 'mdfe') ? `${D.sigla} autorizado com sucesso`
          : `${D.sigla} autorizada com sucesso`;
        txSuccess(ref, doc, msgOk, [{ label: 'Nova emissão', icon: 'plus', onClick: () => { W.done = true; Views.wizard(root, type); } }]);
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
  switch (type) {
    case 'nfe': {
      const cli = CLIENTES[+d.cliente], nat = NATUREZAS.find(n => n.nome === d.natureza) || NATUREZAS[0];
      const defCfop = cli.uf === 'SP' ? nat.cfop[0] : nat.cfop[1];
      const aliqIcms = icmsAliqFromSP(cli.uf, d.itens?.[0]?.orig || '0', false);
      const prodSum = itemsSum();
      Object.assign(doc, {
        parte: cli, natureza: nat, cfop: d.itens?.[0]?.cfop || defCfop,
        idDest: d.idDest || (cli.uf === 'SP' ? '1' : '2'), indFinal: d.consumidor ? '1' : '0', indPres: d.presenca || '9',
        modFrete: d.modFrete || '0', tPag: d.pagamento || '15', aliqIcms,
        vProd: prodSum, frete: parseMoney(d.frete), seguro: parseMoney(d.seguro), desconto: parseMoney(d.desconto),
        volumes: d.volumes || '1', especie: d.especie || 'Big Bag',
        pesoLiquido: parseInt(String(d.pesoLiquido || '0').replace(/\D/g, '')) || 0,
        pesoBruto: parseInt(String(d.pesoBruto || '0').replace(/\D/g, '')) || 0,
        veiculo: d.veiculo !== '' ? VEICULOS[+d.veiculo] : null,
        infCpl: d.infCpl || '',
        vencimento: d.vencimento || '',
        vICMS: +(c.total[1] * aliqIcms / 100).toFixed(2),
        itens: d.itens.map(it => { const p = PRODUTOS.find(x => x.cod === it.cod); return { ...p, cfop: it.cfop || defCfop, orig: it.orig || p.orig, cstIcms: it.cst || p.cstIcms, qtd: parseMoney(it.qtd), preco: parseMoney(it.preco), total: itemTotal(it) }; }),
        valor: c.total[1]
      });
      break;
    }
    case 'nfse': {
      const serv = SERVICOS.find(s => s.cTribNac === d.servico) || SERVICOS[0];
      Object.assign(doc, {
        serie: 1, parte: CLIENTES[+d.cliente], servico: serv,
        aliq: parseFloat(d.aliq) || 5, valor: parseMoney(d.valorServ),
        deducoes: parseMoney(d.deducoes), irrf: parseMoney(d.irrf), pis: parseMoney(d.pis),
        cofins: parseMoney(d.cofins), csll: parseMoney(d.csll), inss: parseMoney(d.inss),
        descricao: d.descricao || serv.desc,
        municipio: d.municipio, cLocPrestacao: ibgeOf(d.municipio),
        tribISSQN: d.tribISSQN || '1', tpRetISSQN: d.tpRetISSQN || '1'
      });
      break;
    }
    case 'cte': {
      const vTot = c.total[1];
      const nfeDocs = (d.nfes || []).map(findDoc).filter(Boolean);
      Object.assign(doc, {
        parte: CLIENTES[+d.cliente], remetente: CLIENTES[+d.remetente], destinatario: CLIENTES[+d.cliente],
        origem: cidadeTuple(d.origem), destino: cidadeTuple(d.destino),
        peso: parseInt(String(d.peso).replace(/\D/g, '')) || 0, cUnid: d.cUnid || '01',
        valorCarga: parseMoney(d.valorCarga), valor: vTot, vRec: vTot,
        fretePeso: parseMoney(d.fretePeso), pedagio: parseMoney(d.pedagio),
        gris: parseMoney(d.gris), adValorem: parseMoney(d.adValorem),
        especie: 'A GRANEL', obs: d.obs || '',
        chavesNfe: nfeDocs.map(x => x.chave),
        nfes: nfeDocs.length, produto: d.produto, cfop: d.cfop,
        modal: d.modal || '01', tpCTe: d.tpCTe || '0', tpServ: d.tipoServ || '0',
        toma: d.tomadorTipo || '0', cst: d.cst || '00', aliqIcms: parseFloat(d.aliqIcms) || 12
      });
      break;
    }
    case 'mdfe': {
      const docs = d.ctes.map(findDoc).filter(Boolean);
      const ufPer = (d.percurso || []).filter(u => u !== d.ufIni && u !== d.ufFim);
      const seg = SEGURADORAS.find(s => s.nome === d.seguradora) || SEGURADORAS[0];
      Object.assign(doc, {
        origem: cidadeTuple(d.munCarrega),
        destino: docs[0] && docs[0].destino ? docs[0].destino : [UF_NOMES[d.ufFim], d.ufFim, (UF_CUF[d.ufFim] || '52') + '00000'],
        ufPer, percurso: [d.ufIni, ...ufPer, d.ufFim],
        veiculo: VEICULOS[+d.veiculo], motorista: MOTORISTAS[+d.motorista],
        qtdCte: d.tpEmit === '1' ? docs.length : 0,
        qtdNfe: d.tpEmit === '2' ? docs.length : docs.reduce((s, x) => s + (x.nfes || 0), 0),
        peso: docs.reduce((s, x) => s + (x.peso || 0), 0),
        valor: c.total[1], produto: d.produtoPred || 'Carga geral',
        tpEmit: d.tpEmit || '1', tpTransp: d.tpTransp || '1', tpCarga: d.tipoCarga || '01',
        respSeg: d.respSeg || '1', seguradora: seg, apolice: d.apolice || digits(10), averbacao: d.averbacao || digits(13),
        chavesDoc: docs.map(x => x.chave),
        ciotCod: d.ciotRef ? (findDoc(d.ciotRef) ? docNumber(findDoc(d.ciotRef)) : '') : ''
      });
      break;
    }
    case 'ciot': {
      const m = MOTORISTAS[+d.motorista], v = VEICULOS[+d.veiculo];
      Object.assign(doc, {
        serie: '—', parte: { nome: m.nome, doc: m.cpf, cidade: '', uf: m.uf },
        motorista: { ...m, rntrc: d.rntrcTac || m.rntrc }, veiculo: v,
        origem: cidadeTuple(d.origem), destino: cidadeTuple(d.destino),
        valor: parseMoney(d.frete), adiantamento: parseMoney(d.adiantamento), pedagio: parseMoney(d.pedagio),
        pagamento: d.formaPag, codigo: digits(12), verif: digits(4), tipoTac: d.tipoTac,
        eixos: parseInt(d.eixos) || v.eixos, distanciaKm: parseInt(String(d.distanciaKm).replace(/\D/g, '')) || 0,
        ncmCarga: d.ncmCarga || '1201', tipoCargaAntt: d.tipoCargaAntt || 'Granel sólido',
        peso: parseInt(String(d.peso).replace(/\D/g, '')) || 0
      });
      break;
    }
  }
  doc.protocolo = (type === 'ciot' ? '9' : '1352') + digits(11);
  finalizeDoc(doc);
  list.unshift(doc);
  setTimeout(() => { doc._new = false; }, 8000);
  return doc;
}
