/**
 * Transportes UFAL Penedo: planilha de agendamentos -> Google Agenda.
 *
 * Autor: José Gabriel Fideles Silva
 * Bolsista do NTI, UFAL Campus Arapiraca - U. E. Penedo (2026)
 * E-mail: jose.fideles@arapiraca.ufal.br
 * GitHub: https://github.com/josefideles
 * LinkedIn: https://www.linkedin.com/in/jos%C3%A9-gabriel-fideles-silva-066a0a350/
 *
 * Copyright (c) 2026 José Gabriel Fideles Silva. Licença MIT: o uso, a cópia e a modificação
 * são livres, desde que este aviso de autoria seja mantido.
 */

/**
 * Aba Relatório: painel com filtros (listas suspensas na linha 7), bloco de agendamentos à
 * esquerda, bloco de avaliações à direita e três gráficos no fim.
 *
 * O script só MONTA a aba (menu Transportes > Configurar > Criar/recriar aba Relatório). Depois
 * disso tudo é fórmula: mudar um filtro ou entrar uma resposta nova atualiza sozinho.
 *
 * Como funciona por dentro: duas fórmulas nas colunas ocultas (AI e AS) montam as bases já
 * filtradas, uma de agendamentos e outra de avaliações. Cartões e tabelas só contam e fazem média
 * nessas bases. As listas dos filtros também ficam nas colunas ocultas (AC a AG).
 *
 * Regras:
 * - Destino e requisitante são agrupados sem diferença de maiúscula, acento e espaços.
 * - Avaliação válida = nº da requisição existe em Agendamentos. As outras ficam fora de tudo e
 *   aparecem na lista "Requisições não encontradas", para correção.
 * - Cargo/Vínculo só existe nas respostas: filtra só o bloco de avaliações.
 */

const REL = {
  linhaFiltro: 7,
  filtros: {
    motorista: 'B7', veiculo: 'E7', destino: 'H7', requisitante: 'K7',
    cargo: 'O7', inicio: 'R7', fim: 'U7',
  },
  todos: 'Todos',
  // Colunas ocultas (1-based).
  ocultasDe: 28,    // AB
  ocultasAte: 62,   // BJ
  listas: { motorista: 29, veiculo: 30, destino: 31, requisitante: 32, cargo: 33 }, // AC..AG
  baseAg: 35,       // AI: dia, req, mot, vei, dest, reqte, pass, lot, aval
  baseAv: 45,       // AS: carimbo, req, dia, mot, vei, dest, reqte, cargo, avaliador, 8 notas, relato
  linhaBase: 11,
  // Tabelas (linha do cabeçalho; os dados começam na linha seguinte).
  tabMotorista: { cab: 18, linhas: 8 },
  tabVeiculo: { cab: 29, linhas: 8 },
  tabDestino: { cab: 40, linhas: 10 },
  tabRequisitante: { cab: 53, linhas: 10 },
  tabCriterios: { cab: 18 },          // 8 critérios + 3 médias (linhas 19 a 29)
  tabRelatos: { cab: 32, linhas: 8 },
  tabNaoEncontradas: { cab: 43, linhas: 10 },
  linhaGraficos: 65,
  cor: '#980000',
  corFaixa: '#CC0000',
  fonte: 'Montserrat',
};

/** Trocas de acento, usadas na fórmula de agrupamento (e nos testes). */
const REL_ACENTOS = [
  ['[áàâãä]', 'a'], ['[éèêë]', 'e'], ['[íìîï]', 'i'], ['[óòôõö]', 'o'], ['[úùûü]', 'u'], ['ç', 'c'],
];

function criarRelatorio() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActive();
  const cfg = CONFIG.relatorio;

  // Confere as colunas ANTES de mexer em qualquer coisa.
  const ag = ss.getSheetByName(CONFIG.aba);
  if (!ag) throw new Error(`Aba "${CONFIG.aba}" não encontrada.`);
  const rs = ss.getSheetByName(cfg.abaRespostas);
  if (!rs) throw new Error(`Aba "${cfg.abaRespostas}" não encontrada.`);
  const colAg = mapearColunas(
    ag.getRange(CONFIG.linhaCabecalho, 1, 1, ag.getLastColumn()).getDisplayValues()[0], CONFIG.colunas
  );
  const colRs = mapearRespostas_(rs.getRange(1, 1, 1, rs.getLastColumn()).getDisplayValues()[0]);

  const existente = ss.getSheetByName(cfg.aba);
  if (existente) {
    const r = ui.alert(
      'Recriar a aba Relatório?',
      `A aba "${cfg.aba}" já existe e será apagada e montada de novo (os filtros voltam para ` +
        '"Todos"). Os dados das outras abas não mudam. Continuar?',
      ui.ButtonSet.YES_NO
    );
    if (r !== ui.Button.YES) return;
    ss.deleteSheet(existente);
  }

  const aba = ss.insertSheet(cfg.aba, 0);
  if (aba.getMaxColumns() < REL.ocultasAte) {
    aba.insertColumnsAfter(aba.getMaxColumns(), REL.ocultasAte - aba.getMaxColumns());
  }
  const s = separadorArgumentos_(ss.getSpreadsheetLocale());
  const navegacao = [CONFIG.aba, cfg.abaRespostas, LISTAS.aba, 'ComoUsar']
    .map((nome) => ss.getSheetByName(nome))
    .filter((a) => a)
    .map((a) => ({ nome: a.getName(), gid: a.getSheetId() }));

  const plano = planoRelatorio_({
    ag: letrasDe_(colAg), rs: letrasDe_(colRs),
    abaAg: CONFIG.aba, abaRs: cfg.abaRespostas, linhaCabecalho: CONFIG.linhaCabecalho,
    criterios: cfg.criteriosMotorista.concat(cfg.criteriosVeiculo), navegacao,
  });

  formatarRelatorio_(aba, navegacao.length);
  plano.forEach(([a1, conteudo]) => {
    const celula = aba.getRange(a1);
    if (String(conteudo).charAt(0) === '=') celula.setFormula(formulaLocal_(conteudo, s));
    else celula.setValue(conteudo);
  });
  validacoesRelatorio_(aba);
  graficosRelatorio_(aba);
  protegerRelatorio_(aba);
  SpreadsheetApp.flush();
  ss.setActiveSheet(aba);

  ui.alert(
    'Aba Relatório criada',
    'Use os filtros da linha 7 (Todos = sem filtro; datas vazias = todo o período). ' +
      'Tudo se atualiza sozinho. Rode este item de novo só se o layout quebrar ou se uma ' +
      'pergunta do formulário mudar de nome.',
    ui.ButtonSet.OK
  );
}

/** { chave: índice } da linha 1 da aba de respostas; inclui crit0..crit7. Erro diz o que falta. */
function mapearRespostas_(cabecalho) {
  const cfg = CONFIG.relatorio;
  const colunas = Object.assign({}, cfg.respostas);
  cfg.criteriosMotorista.concat(cfg.criteriosVeiculo).forEach((t, i) => { colunas[`crit${i}`] = t; });
  const nomes = cabecalho.map(normalizar);
  const mapa = {};
  const faltando = [];
  Object.keys(colunas).forEach((chave) => {
    mapa[chave] = nomes.indexOf(normalizar(colunas[chave]));
    if (mapa[chave] === -1) faltando.push(colunas[chave]);
  });
  if (faltando.length) {
    throw new Error(`Colunas não encontradas na linha 1 da aba "${cfg.abaRespostas}": ` +
      `${faltando.join(', ')}. Se a pergunta mudou de nome no formulário, ajuste CONFIG.relatorio.`);
  }
  return mapa;
}

function letrasDe_(mapa) {
  const letras = {};
  Object.keys(mapa).forEach((k) => { letras[k] = colunaParaLetra_(mapa[k] + 1); });
  return letras;
}

/** Fórmulas escritas com ";" viram "," em planilhas de local inglês. Texto entre aspas não muda. */
function formulaLocal_(formula, s) {
  if (s === ';') return formula;
  let dentro = false;
  let saida = '';
  for (const c of formula) {
    if (c === '"') dentro = !dentro;
    saida += (!dentro && c === ';') ? s : c;
  }
  return saida;
}

/** Texto em maiúsculas, sem acento e sem espaços sobrando (fórmula, funciona em intervalo). */
function formulaSemAcento_(expr) {
  let f = `LOWER(TO_TEXT(${expr}))`;
  REL_ACENTOS.forEach(([de, para]) => { f = `REGEXREPLACE(${f};"${de}";"${para}")`; });
  return `UPPER(TRIM(${f}))`;
}

/** Nota numérica: aceita 4 ou "4 – Bom". Vazio ou texto sem número vira "". */
function formulaNota_(expr) {
  return `IFERROR(VALUE(REGEXEXTRACT(TO_TEXT(${expr});"^\\s*(\\d+)"));"")`;
}

/**
 * Tudo o que vai nas células: lista de [A1, valor ou fórmula]. Fórmulas com nomes em inglês e
 * separador ";" (formulaLocal_ ajusta). Função pura: é o que os testes conferem.
 */
function planoRelatorio_(o) {
  const L = colunaParaLetra_;
  const f = REL.filtros;
  const abs = (a1) => a1.replace(/^([A-Z]+)(\d+)$/, '$$$1$$$2');
  const F = {}; Object.keys(f).forEach((k) => { F[k] = abs(f[k]); });
  const ag = (k) => `'${o.abaAg}'!$${o.ag[k]}:$${o.ag[k]}`;
  const rs = (k) => `'${o.abaRs}'!$${o.rs[k]}:$${o.rs[k]}`;
  const T = REL.todos;
  const lb = REL.linhaBase;
  const base = (inicio, i) => `$${L(inicio + i)}$${lb}:$${L(inicio + i)}`;
  const A = {}; ['dia', 'req', 'mot', 'vei', 'dest', 'reqte', 'pass', 'lot', 'aval']
    .forEach((k, i) => { A[k] = base(REL.baseAg, i); });
  const V = {}; ['carimbo', 'req', 'dia', 'mot', 'vei', 'dest', 'reqte', 'cargo', 'avaliador']
    .forEach((k, i) => { V[k] = base(REL.baseAv, i); });
  const nota = (i) => base(REL.baseAv, 9 + i);
  const notas = (de, ate) => `$${L(REL.baseAv + 9 + de)}$${lb}:$${L(REL.baseAv + 9 + ate)}`;
  V.relato = base(REL.baseAv, 17);
  const baseAgFaixa = `$${L(REL.baseAg)}$${lb}:$${L(REL.baseAg + 8)}`;
  const baseAvFaixa = `$${L(REL.baseAv)}$${lb}:$${L(REL.baseAv + 17)}`;
  const filtro = (campo, valor) => `(${F[campo]}="${T}")+(${valor}=${F[campo]})`;
  const periodo = (dia) => `(${F.inicio}="")+(${dia}>=${F.inicio});(${F.fim}="")+(${dia}<=${F.fim})`;
  const achouNaAgenda = (req) => `ISNUMBER(MATCH(${req};TRIM(${ag('requisicao')});0))`;

  const p = [];
  const put = (a1, v) => p.push([a1, v]);

  // ---- Cabeçalho e navegação
  put('B1', 'RELATÓRIO DE TRANSPORTES · UFAL PENEDO');
  const posNav = ['O2', 'R2', 'U2', 'X2'];
  o.navegacao.slice(0, 4).forEach((n, i) => {
    put(posNav[i], `=HYPERLINK("#gid=${n.gid}";"${n.nome === 'ComoUsar' ? 'Como usar' : n.nome}")`);
  });

  // ---- Filtros
  const rotulos = {
    motorista: 'Motorista', veiculo: 'Veículo', destino: 'Destino', requisitante: 'Requisitante',
    cargo: 'Cargo / Vínculo (só avaliações)', inicio: 'Data início', fim: 'Data fim',
  };
  Object.keys(f).forEach((k) => {
    put(f[k].replace(/\d+$/, String(REL.linhaFiltro - 1)), rotulos[k]);
    put(f[k], k === 'inicio' || k === 'fim' ? '' : T);
  });
  put('X6', 'Período exibido');
  put('X7', `=IF(AND(${F.inicio}="";${F.fim}="");"Todo o período";` +
    `IF(${F.inicio}="";"Até "&TEXT(${F.fim};"dd/mm/yyyy");IF(${F.fim}="";"Desde "&TEXT(${F.inicio};"dd/mm/yyyy");` +
    `TEXT(${F.inicio};"dd/mm/yyyy")&" a "&TEXT(${F.fim};"dd/mm/yyyy"))))`);
  put('B8', 'Todos = sem filtro. Datas vazias = todo o período. Cargo / Vínculo filtra só as ' +
    'avaliações. Avaliações com nº de requisição que não existe em Agendamentos ficam de fora ' +
    'e aparecem na lista "Requisições não encontradas", para correção.');

  // ---- Listas dos filtros (ocultas)
  const lista = (col, cabecalho, exprAg, exprRs) => {
    const partes = [];
    if (exprAg) partes.push(`FILTER(${exprAg};ROW(${ag('requisicao')})>${o.linhaCabecalho})`);
    if (exprRs) partes.push(`FILTER(${exprRs};ROW(${rs('requisicao')})>1)`);
    put(`${L(col)}${lb - 1}`, cabecalho);
    put(`${L(col)}${lb}`, `=ARRAYFORMULA(LET(x;VSTACK(${partes.join(';')});` +
      `VSTACK("${T}";IFERROR(SORT(UNIQUE(FILTER(x;LEN(x)>0)));""))))`);
  };
  lista(REL.listas.motorista, 'Lista motoristas', `TRIM(${ag('motorista')})`, `TRIM(${rs('motorista')})`);
  lista(REL.listas.veiculo, 'Lista veículos', `TRIM(${ag('veiculo')})`, `TRIM(${rs('veiculo')})`);
  lista(REL.listas.destino, 'Lista destinos', formulaSemAcento_(ag('destino')), formulaSemAcento_(rs('destino')));
  lista(REL.listas.requisitante, 'Lista requisitantes',
    formulaSemAcento_(ag('requisitante')), formulaSemAcento_(rs('requisitante')));
  lista(REL.listas.cargo, 'Lista cargos', null, `TRIM(${rs('cargo')})`);

  // ---- Base filtrada de agendamentos (oculta, AI)
  ['Data', 'Requisição', 'Motorista', 'Veículo', 'Destino', 'Requisitante', 'Passageiros',
    'Lotação', 'Avaliada'].forEach((t, i) => put(`${L(REL.baseAg + i)}${lb - 1}`, t));
  put(`${L(REL.baseAg)}${lb}`, '=IFERROR(ARRAYFORMULA(LET(' +
    `linha;ROW(${ag('requisicao')});req;TRIM(${ag('requisicao')});dia;${ag('data')};` +
    `mot;TRIM(${ag('motorista')});vei;TRIM(${ag('veiculo')});` +
    `dest;${formulaSemAcento_(ag('destino'))};reqte;${formulaSemAcento_(ag('requisitante'))};` +
    `aval;IF(ISNUMBER(MATCH(req;TRIM(${rs('requisicao')});0));"Sim";"Não");` +
    `FILTER(HSTACK(dia;req;mot;vei;dest;reqte;${ag('passageiros')};${ag('lotacao')};aval);` +
    `linha>${o.linhaCabecalho};LEN(req)>0;` +
    `${filtro('motorista', 'mot')};${filtro('veiculo', 'vei')};${filtro('destino', 'dest')};` +
    `${filtro('requisitante', 'reqte')};${periodo('dia')})));"")`);

  // ---- Base filtrada de avaliações válidas (oculta, AS)
  ['Enviada em', 'Requisição', 'Data', 'Motorista', 'Veículo', 'Destino', 'Requisitante', 'Cargo',
    'Avaliador'].concat(o.criterios.map((c, i) => `Nota ${i + 1}`), ['Relato'])
    .forEach((t, i) => put(`${L(REL.baseAv + i)}${lb - 1}`, t));
  const colNotas = o.criterios.map((c, i) => formulaNota_(rs(`crit${i}`))).join(';');
  put(`${L(REL.baseAv)}${lb}`, '=IFERROR(ARRAYFORMULA(LET(' +
    `linha;ROW(${rs('requisicao')});req;TRIM(${rs('requisicao')});achou;${achouNaAgenda('req')};` +
    `dia;${rs('data')};mot;TRIM(${rs('motorista')});vei;TRIM(${rs('veiculo')});` +
    `dest;${formulaSemAcento_(rs('destino'))};reqte;${formulaSemAcento_(rs('requisitante'))};` +
    `cargo;TRIM(${rs('cargo')});` +
    `FILTER(HSTACK(${rs('carimbo')};req;dia;mot;vei;dest;reqte;cargo;TRIM(${rs('avaliador')});` +
    `${colNotas};TRIM(${rs('relato')}));` +
    `linha>1;LEN(req)>0;achou;` +
    `${filtro('motorista', 'mot')};${filtro('veiculo', 'vei')};${filtro('destino', 'dest')};` +
    `${filtro('requisitante', 'reqte')};${filtro('cargo', 'cargo')};${periodo('dia')})));"")`);

  // ---- Seções
  put('B9', 'AGENDAMENTOS');
  put('O9', 'AVALIAÇÕES');

  // ---- Cartões
  const cartao = (col, linha, titulo, formula) => { put(`${col}${linha}`, titulo); put(`${col}${linha + 1}`, formula); };
  cartao('B', 11, 'Viagens', `=SUMPRODUCT(--(LEN(${A.req})>0))`);
  cartao('E', 11, 'Com avaliação', `=COUNTIF(${A.aval};"Sim")`);
  cartao('H', 11, 'Sem avaliação', '=B12-E12');
  cartao('K', 11, '% avaliadas', '=IF(B12=0;"-";E12/B12)');
  cartao('B', 14, 'Passageiros transportados', `=SUM(${A.pass})`);
  cartao('E', 14, 'Ocupação média', `=IFERROR(SUM(${A.pass})/SUM(${A.lot});"-")`);
  cartao('H', 14, 'Destinos atendidos', `=IF(B12=0;0;COUNTUNIQUE(${A.dest}))`);
  cartao('K', 14, 'Requisitantes', `=IF(B12=0;0;COUNTUNIQUE(${A.reqte}))`);

  const tc = REL.tabCriterios.cab;
  const faixaMedias = `$S$${tc + 1}:$S$${tc + 8}`;
  const faixaNomes = `$O$${tc + 1}:$O$${tc + 8}`;
  const naoEncontradas = `FILTER(HSTACK(${rs('carimbo')};${rs('requisicao')};${rs('data')};` +
    `${rs('motorista')};${rs('avaliador')});ROW(${rs('requisicao')})>1;` +
    `LEN(TRIM(${rs('requisicao')}))>0;NOT(${achouNaAgenda(`TRIM(${rs('requisicao')})`)}))`;
  cartao('O', 11, 'Avaliações válidas', `=SUMPRODUCT(--(LEN(${V.req})>0))`);
  cartao('R', 11, 'Nota geral (1 a 5)', `=IFERROR(AVERAGE(${notas(0, 7)});"-")`);
  cartao('U', 11, 'Média do motorista', `=IFERROR(AVERAGE(${notas(0, 3)});"-")`);
  cartao('X', 11, 'Média do veículo', `=IFERROR(AVERAGE(${notas(4, 7)});"-")`);
  cartao('O', 14, 'Avaliações com relato', `=SUMPRODUCT(--(LEN(${V.relato})>0))`);
  cartao('R', 14, 'Requisição não encontrada', `=IFERROR(ROWS(ARRAYFORMULA(${naoEncontradas}));0)`);
  cartao('U', 14, 'Critério mais bem avaliado',
    `=IF(COUNT(${faixaMedias})=0;"-";INDEX(${faixaNomes};MATCH(MAX(${faixaMedias});${faixaMedias};0)))`);
  cartao('X', 14, 'Critério pior avaliado',
    `=IF(COUNT(${faixaMedias})=0;"-";INDEX(${faixaNomes};MATCH(MIN(${faixaMedias});${faixaMedias};0)))`);

  // ---- Tabelas da esquerda: nome (B:D) e quatro números (E:F, G:H, I:J, K:M), uma fórmula por linha.
  const ranking = (colBase, top) => `QUERY(${baseAgFaixa};"select ${colBase}, count(${L(REL.baseAg + 1)}) ` +
    `where ${L(REL.baseAg + 1)} <> '' group by ${colBase} order by count(${L(REL.baseAg + 1)}) desc, ` +
    `${colBase} asc limit ${top} label count(${L(REL.baseAg + 1)}) ''";0)`;
  const tabela = (tab, titulo, cabecalhos, campoBase, colunasNumero) => {
    put(`B${tab.cab - 1}`, titulo);
    ['B', 'E', 'G', 'I', 'K'].forEach((c, i) => put(`${c}${tab.cab}`, cabecalhos[i]));
    const colBase = L(REL.baseAg + campoBase);
    for (let k = 1; k <= tab.linhas; k++) {
      const r = tab.cab + k;
      put(`B${r}`, `=IFERROR(INDEX(${ranking(colBase, tab.linhas)};${k};1);"")`);
      ['E', 'G', 'I', 'K'].forEach((c, i) => put(`${c}${r}`, `=IF($B${r}="";"";${colunasNumero[i](`$B${r}`, r)})`));
    }
  };
  const viagensDe = (campo) => (nome) => `COUNTIF(${A[campo]};${nome})`;
  const avaliadasDe = (campo) => (nome) => `COUNTIFS(${A[campo]};${nome};${A.aval};"Sim")`;
  const notaDe = (campoAv, de, ate) => (nome) =>
    `IFERROR(AVERAGE(FILTER(${notas(de, ate)};${V[campoAv]}=${nome}));"-")`;
  const pctDe = (campo) => (nome) => `IFERROR(COUNTIF(${A[campo]};${nome})/$B$12;0)`;
  const passDe = (campo) => (nome) => `SUMIF(${A[campo]};${nome};${A.pass})`;

  tabela(REL.tabMotorista, 'Por motorista',
    ['Motorista', 'Viagens', 'Avaliadas', 'Sem avaliação', 'Nota média (critérios do motorista)'], 2,
    [viagensDe('mot'), avaliadasDe('mot'), (n, r) => `E${r}-G${r}`, notaDe('mot', 0, 3)]);
  tabela(REL.tabVeiculo, 'Por veículo',
    ['Veículo', 'Viagens', 'Avaliadas', 'Sem avaliação', 'Nota média (critérios do veículo)'], 3,
    [viagensDe('vei'), avaliadasDe('vei'), (n, r) => `E${r}-G${r}`, notaDe('vei', 4, 7)]);
  tabela(REL.tabDestino, `Destinos mais solicitados (${REL.tabDestino.linhas} primeiros)`,
    ['Destino', 'Viagens', '% das viagens', 'Passageiros', 'Com avaliação'], 4,
    [viagensDe('dest'), pctDe('dest'), passDe('dest'), avaliadasDe('dest')]);
  tabela(REL.tabRequisitante, `Requisitantes que mais solicitam (${REL.tabRequisitante.linhas} primeiros)`,
    ['Requisitante', 'Viagens', '% das viagens', 'Passageiros', 'Com avaliação'], 5,
    [viagensDe('reqte'), pctDe('reqte'), passDe('reqte'), avaliadasDe('reqte')]);

  // ---- Critérios (direita)
  put(`O${tc - 1}`, 'Os 8 critérios (nota de 1 a 5)');
  [['O', 'Critério'], ['S', 'Média'], ['T', '1'], ['U', '2'], ['V', '3'], ['W', '4'], ['X', '5'],
    ['Y', 'Mais votada']].forEach(([c, t]) => put(`${c}${tc}`, t));
  const maisVotada = (r) => `=IF(SUM(T${r}:X${r})=0;"-";MATCH(MAX(T${r}:X${r});T${r}:X${r};0)&" · "&` +
    `TEXT(MAX(T${r}:X${r})/SUM(T${r}:X${r});"0%"))`;
  o.criterios.forEach((titulo, i) => {
    const r = tc + 1 + i;
    put(`O${r}`, titulo);
    put(`S${r}`, `=IFERROR(AVERAGE(${nota(i)});"-")`);
    ['T', 'U', 'V', 'W', 'X'].forEach((c, n) => put(`${c}${r}`, `=COUNTIF(${nota(i)};${n + 1})`));
    put(`Y${r}`, maisVotada(r));
  });
  [['Média dos critérios do motorista', 0, 3], ['Média dos critérios do veículo', 4, 7],
    ['Média geral', 0, 7]].forEach(([titulo, de, ate], i) => {
    const r = tc + 9 + i;
    put(`O${r}`, titulo);
    put(`S${r}`, `=IFERROR(AVERAGE(${notas(de, ate)});"-")`);
    ['T', 'U', 'V', 'W', 'X'].forEach((c) => put(`${c}${r}`, `=SUM(${c}${tc + 1 + de}:${c}${tc + 1 + ate})`));
    put(`Y${r}`, maisVotada(r));
  });

  // ---- Últimos relatos (filtrados) e requisições não encontradas (todas)
  const tr = REL.tabRelatos;
  put(`O${tr.cab - 1}`, `Últimos relatos (${tr.linhas} mais recentes)`);
  [['O', 'Data da viagem'], ['Q', 'Motorista'], ['T', 'Veículo'], ['V', 'Relato']]
    .forEach(([c, t]) => put(`${c}${tr.cab}`, t));
  const relatos = `SORT(FILTER(HSTACK(${V.dia};${V.mot};${V.vei};${V.relato};${V.carimbo});` +
    `LEN(${V.relato})>0);5;0)`;
  for (let k = 1; k <= tr.linhas; k++) {
    ['O', 'Q', 'T', 'V'].forEach((c, i) => put(`${c}${tr.cab + k}`, `=IFERROR(INDEX(${relatos};${k};${i + 1});"")`));
  }
  const tn = REL.tabNaoEncontradas;
  put(`O${tn.cab - 1}`, 'Requisições não encontradas: corrija o nº na aba de respostas ou peça nova resposta');
  [['O', 'Enviada em'], ['Q', 'Nº digitado'], ['S', 'Data da viagem'], ['U', 'Motorista'], ['X', 'Avaliador']]
    .forEach(([c, t]) => put(`${c}${tn.cab}`, t));
  for (let k = 1; k <= tn.linhas; k++) {
    ['O', 'Q', 'S', 'U', 'X'].forEach((c, i) => put(`${c}${tn.cab + k}`,
      `=IFERROR(INDEX(SORT(ARRAYFORMULA(${naoEncontradas});1;0);${k};${i + 1});"")`));
  }

  put(`B${REL.linhaGraficos}`, 'GRÁFICOS');
  return p;
}

/** Larguras, mesclagens, cores e formatos. Não escreve conteúdo. */
function formatarRelatorio_(aba, botoes) {
  const max = aba.getMaxRows();
  aba.getRange(1, 1, max, REL.ocultasAte).setFontFamily(REL.fonte).setVerticalAlignment('middle');
  aba.setHiddenGridlines(true);
  aba.setColumnWidth(1, 20);
  for (let c = 2; c <= 26; c++) aba.setColumnWidth(c, 88);
  aba.setColumnWidth(14, 24); // N: espaço entre os blocos
  aba.setColumnWidth(27, 20);
  aba.setRowHeights(1, 3, 24);
  aba.setRowHeight(4, 8);

  // Mescla só faixas de mais de uma célula (mesclar uma célula sozinha dá erro).
  const mesclar = (a1) => {
    const r = aba.getRange(a1);
    return r.getNumRows() * r.getNumColumns() > 1 ? r.merge() : r;
  };
  const vermelho = (a1, tamanho) => mesclar(a1).setBackground(REL.cor).setFontColor('#ffffff')
    .setFontWeight('bold').setFontSize(tamanho || 11).setHorizontalAlignment('center').setWrap(true);
  const valor = (a1, tamanho) => mesclar(a1).setBackground('#ffffff').setFontStyle('italic')
    .setFontSize(tamanho || 11).setHorizontalAlignment('center')
    .setBorder(true, true, true, true, null, null, '#000000', SpreadsheetApp.BorderStyle.SOLID);

  // Cabeçalho
  aba.getRange('B1:M3').merge().setFontSize(18).setFontWeight('bold').setFontColor(REL.cor);
  ['O2:Q2', 'R2:T2', 'U2:W2', 'X2:Z2'].slice(0, botoes).forEach((a1) => aba.getRange(a1).merge()
    .setHorizontalAlignment('center').setFontWeight('bold').setFontColor(REL.cor)
    .setBorder(true, true, true, true, null, null, REL.cor, SpreadsheetApp.BorderStyle.SOLID));
  aba.getRange('A4:AA4').setBackground(REL.corFaixa);

  // Filtros
  ['B6:D6', 'E6:G6', 'H6:J6', 'K6:M6', 'O6:Q6', 'R6:T6', 'U6:W6', 'X6:Z6'].forEach((a1) => vermelho(a1, 10));
  ['B7:D7', 'E7:G7', 'H7:J7', 'K7:M7', 'O7:Q7', 'R7:T7', 'U7:W7', 'X7:Z7'].forEach((a1) => valor(a1, 11));
  aba.getRange('R7:W7').setNumberFormat('dd/MM/yyyy');
  aba.setRowHeight(6, 30);
  aba.setRowHeight(7, 30);
  aba.getRange('B8:Z8').merge().setFontSize(9).setFontStyle('italic').setFontColor('#666666').setWrap(true);
  aba.setRowHeight(8, 30);
  aba.setFrozenRows(REL.linhaFiltro);

  // Seções e cartões
  vermelho('B9:M9', 16);
  vermelho('O9:Z9', 16);
  aba.setRowHeight(9, 34);
  [11, 14].forEach((l) => {
    ['B', 'E', 'H', 'K', 'O', 'R', 'U', 'X'].forEach((c) => {
      const fim = colunaParaLetra_(aba.getRange(`${c}1`).getColumn() + 2);
      vermelho(`${c}${l}:${fim}${l}`, 10);
      valor(`${c}${l + 1}:${fim}${l + 1}`, 16);
    });
    aba.setRowHeight(l, 34);
    aba.setRowHeight(l + 1, 40);
  });
  aba.getRange('B12:H12').setNumberFormat('0');
  aba.getRange('K12').setNumberFormat('0%');
  aba.getRange('B15').setNumberFormat('0');
  aba.getRange('E15').setNumberFormat('0%');
  aba.getRange('H15:K15').setNumberFormat('0');
  aba.getRange('O12').setNumberFormat('0');
  aba.getRange('R12:X12').setNumberFormat('0.0');
  aba.getRange('O15:R15').setNumberFormat('0');
  aba.getRange('U15:Z15').setFontSize(10).setWrap(true);

  // Tabelas da esquerda
  const subtitulo = (a1) => aba.getRange(a1).merge().setFontWeight('bold').setFontColor(REL.cor).setFontSize(12)
    .setBorder(null, null, true, null, null, null, REL.cor, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  const grade = (a1) => aba.getRange(a1)
    .setBorder(true, true, true, true, true, true, '#999999', SpreadsheetApp.BorderStyle.SOLID);
  [REL.tabMotorista, REL.tabVeiculo, REL.tabDestino, REL.tabRequisitante].forEach((t, i) => {
    subtitulo(`B${t.cab - 1}:M${t.cab - 1}`);
    ['B:D', 'E:F', 'G:H', 'I:J', 'K:M'].forEach((par) => {
      const [c1, c2] = par.split(':');
      vermelho(`${c1}${t.cab}:${c2}${t.cab}`, 10);
      for (let k = 1; k <= t.linhas; k++) {
        aba.getRange(`${c1}${t.cab + k}:${c2}${t.cab + k}`).merge()
          .setHorizontalAlignment(c1 === 'B' ? 'left' : 'center');
      }
    });
    aba.setRowHeight(t.cab, 34);
    const dados = `B${t.cab + 1}:M${t.cab + t.linhas}`;
    grade(dados);
    aba.getRange(`E${t.cab + 1}:J${t.cab + t.linhas}`).setNumberFormat('0');
    aba.getRange(`K${t.cab + 1}:K${t.cab + t.linhas}`).setNumberFormat(i < 2 ? '0.0' : '0');
    if (i >= 2) aba.getRange(`G${t.cab + 1}:G${t.cab + t.linhas}`).setNumberFormat('0%');
  });

  // Critérios
  const tc = REL.tabCriterios.cab;
  subtitulo(`O${tc - 1}:Z${tc - 1}`);
  vermelho(`O${tc}:R${tc}`, 10);
  ['S', 'T', 'U', 'V', 'W', 'X'].forEach((c) => vermelho(`${c}${tc}`, 10));
  vermelho(`Y${tc}:Z${tc}`, 10);
  aba.setRowHeight(tc, 34);
  for (let r = tc + 1; r <= tc + 11; r++) {
    aba.getRange(`O${r}:R${r}`).merge().setWrap(true).setFontSize(9);
    aba.getRange(`Y${r}:Z${r}`).merge().setHorizontalAlignment('center');
    aba.getRange(`S${r}:X${r}`).setHorizontalAlignment('center');
    aba.setRowHeight(r, 30);
  }
  grade(`O${tc + 1}:Z${tc + 11}`);
  aba.getRange(`S${tc + 1}:S${tc + 11}`).setNumberFormat('0.0').setFontWeight('bold');
  aba.getRange(`O${tc + 9}:Z${tc + 11}`).setBackground('#F3F3F3').setFontWeight('bold');

  // Relatos e não encontradas
  const tr = REL.tabRelatos;
  subtitulo(`O${tr.cab - 1}:Z${tr.cab - 1}`);
  [['O', 'P'], ['Q', 'S'], ['T', 'U'], ['V', 'Z']].forEach(([c1, c2]) => {
    vermelho(`${c1}${tr.cab}:${c2}${tr.cab}`, 10);
    for (let k = 1; k <= tr.linhas; k++) {
      aba.getRange(`${c1}${tr.cab + k}:${c2}${tr.cab + k}`).merge().setWrap(true).setFontSize(9)
        .setHorizontalAlignment(c1 === 'V' ? 'left' : 'center');
    }
  });
  aba.getRange(`O${tr.cab + 1}:O${tr.cab + tr.linhas}`).setNumberFormat('dd/MM/yyyy');
  for (let k = 1; k <= tr.linhas; k++) aba.setRowHeight(tr.cab + k, 36);
  grade(`O${tr.cab + 1}:Z${tr.cab + tr.linhas}`);

  const tn = REL.tabNaoEncontradas;
  subtitulo(`O${tn.cab - 1}:Z${tn.cab - 1}`);
  [['O', 'P'], ['Q', 'R'], ['S', 'T'], ['U', 'W'], ['X', 'Z']].forEach(([c1, c2]) => {
    vermelho(`${c1}${tn.cab}:${c2}${tn.cab}`, 10);
    for (let k = 1; k <= tn.linhas; k++) {
      aba.getRange(`${c1}${tn.cab + k}:${c2}${tn.cab + k}`).merge().setFontSize(9).setHorizontalAlignment('center');
    }
  });
  aba.getRange(`O${tn.cab + 1}:O${tn.cab + tn.linhas}`).setNumberFormat('dd/MM/yyyy HH:mm');
  aba.getRange(`S${tn.cab + 1}:S${tn.cab + tn.linhas}`).setNumberFormat('dd/MM/yyyy');
  aba.getRange(`Q${tn.cab + 1}:Q${tn.cab + tn.linhas}`).setNumberFormat('@');
  grade(`O${tn.cab + 1}:Z${tn.cab + tn.linhas}`);

  vermelho(`B${REL.linhaGraficos}:Z${REL.linhaGraficos}`, 14);
  aba.setRowHeight(REL.linhaGraficos, 30);

  // Cores das notas: abaixo de 3 vermelho, 4 ou mais verde.
  const faixasNota = [
    aba.getRange(`K${REL.tabMotorista.cab + 1}:K${REL.tabMotorista.cab + REL.tabMotorista.linhas}`),
    aba.getRange(`K${REL.tabVeiculo.cab + 1}:K${REL.tabVeiculo.cab + REL.tabVeiculo.linhas}`),
    aba.getRange(`S${tc + 1}:S${tc + 11}`),
    aba.getRange('R12:Z12'),
  ];
  const regra = () => SpreadsheetApp.newConditionalFormatRule().setRanges(faixasNota);
  aba.setConditionalFormatRules([
    regra().whenNumberLessThan(3).setBackground('#F4CCCC').setFontColor('#990000').build(),
    regra().whenNumberGreaterThanOrEqualTo(4).setBackground('#D9EAD3').setFontColor('#274E13').build(),
    SpreadsheetApp.newConditionalFormatRule().setRanges([aba.getRange('R15:T15')])
      .whenNumberGreaterThan(0).setBackground('#F4CCCC').setFontColor('#990000').build(),
  ]);

  aba.hideColumns(REL.ocultasDe, REL.ocultasAte - REL.ocultasDe + 1);
}

function validacoesRelatorio_(aba) {
  const lista = (col) => SpreadsheetApp.newDataValidation()
    .requireValueInRange(aba.getRange(REL.linhaBase, col, 300, 1), true)
    .setAllowInvalid(false).build();
  const f = REL.filtros;
  aba.getRange(f.motorista).setDataValidation(lista(REL.listas.motorista));
  aba.getRange(f.veiculo).setDataValidation(lista(REL.listas.veiculo));
  aba.getRange(f.destino).setDataValidation(lista(REL.listas.destino));
  aba.getRange(f.requisitante).setDataValidation(lista(REL.listas.requisitante));
  aba.getRange(f.cargo).setDataValidation(lista(REL.listas.cargo));
  const data = SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false)
    .setHelpText('Digite uma data (dd/mm/aaaa) ou deixe vazio.').build();
  aba.getRange(f.inicio).setDataValidation(data);
  aba.getRange(f.fim).setDataValidation(data);
}

/** Três gráficos de barras, lado a lado, a partir das tabelas da esquerda. */
function graficosRelatorio_(aba) {
  const grafico = (tab, titulo, coluna) => {
    const de = tab.cab + 1;
    const ate = tab.cab + tab.linhas;
    aba.insertChart(aba.newChart()
      .setChartType(Charts.ChartType.BAR)
      .addRange(aba.getRange(`B${de}:B${ate}`))
      .addRange(aba.getRange(`E${de}:E${ate}`))
      .setPosition(REL.linhaGraficos + 2, coluna, 0, 0)
      .setOption('title', titulo)
      .setOption('legend', { position: 'none' })
      .setOption('colors', [REL.cor])
      .setOption('hAxis', { format: '0', minValue: 0 })
      .setOption('width', 640)
      .setOption('height', 340)
      .build());
  };
  grafico(REL.tabMotorista, 'Viagens por motorista', 2);   // B
  grafico(REL.tabVeiculo, 'Viagens por veículo', 10);      // J
  grafico(REL.tabDestino, 'Viagens por destino', 19);      // S
}

/** Proteção só com aviso: quem editar uma fórmula sem querer é avisado. Filtros ficam livres. */
function protegerRelatorio_(aba) {
  const protecao = aba.protect().setDescription('Relatório: só os filtros da linha 7 são editáveis')
    .setWarningOnly(true);
  protecao.setUnprotectedRanges(Object.values(REL.filtros).map((a1) => aba.getRange(a1)));
}
