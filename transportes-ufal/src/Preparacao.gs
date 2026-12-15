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
 * Prepara a planilha convertida do .xlsx para a integração. Roda uma vez pelo menu
 * Transportes > Configurar > Preparar planilha, e pode ser rodada de novo sem estragar nada:
 * só cria o que falta e reescreve fórmulas, listas suspensas e formatos.
 *
 * Aba Agendamentos: cria Integração e IdEvento, fórmulas de Lotação máxima e Vagas disponíveis
 * em todas as linhas, listas suspensas de Veículo, Motorista e Integração, formatos de data,
 * hora e número.
 *
 * Aba Listas: completa o FIAT MOBI, cria a lista de opções da Integração e move a orientação
 * para o lado, liberando as colunas de veículos e motoristas até a última linha.
 */

const LISTAS = {
  aba: 'Listas',
  // Colunas da aba Listas (1-based).
  veiculo: 1,        // A
  placa: 2,          // B
  tipo: 3,           // C
  lotacao: 4,        // D
  motoristas: 6,     // F
  integracao: 8,     // H
  orientacao: 10,    // J
};

const TEXTO_ORIENTACAO = [
  'Orientação',
  'Veículos: um por linha nas colunas A a D (veículo, placa, tipo e lotação máxima), a partir da ' +
    'linha 2. Pode usar todas as linhas da coluna. A lotação da aba Agendamentos é buscada aqui ' +
    'pelo nome do veículo, então escreva o nome igual ao da lista suspensa.',
  'Motoristas: um por linha na coluna F, a partir da linha 2. Qualquer motorista pode ser ' +
    'escolhido para qualquer veículo.',
  'Integração (coluna H): opções usadas pelo script que envia os agendamentos para a agenda. ' +
    'Não altere nem apague.',
  'Agendamentos: preencha todos os campos (Observações é opcional) e use o menu Transportes > ' +
    'Enviar para a agenda. Lotação máxima e Vagas disponíveis são calculadas sozinhas.',
];

function prepararPlanilha() {
  const ui = SpreadsheetApp.getUi();
  const feitos = [];
  const avisos = [];
  prepararListas_(feitos, avisos);
  prepararAgendamentos_(feitos, avisos);
  ui.alert(
    'Planilha preparada',
    feitos.map((f) => `- ${f}`).join('\n') +
      (avisos.length ? `\n\nAtenção:\n${avisos.map((a) => `- ${a}`).join('\n')}` : ''),
    ui.ButtonSet.OK
  );
}

function prepararListas_(feitos, avisos) {
  const aba = SpreadsheetApp.getActive().getSheetByName(LISTAS.aba);
  if (!aba) throw new Error(`Aba "${LISTAS.aba}" não encontrada.`);

  // Orientação antiga na coluna A (abaixo dos veículos): sai daqui para liberar a coluna.
  const ultima = aba.getLastRow();
  if (ultima > 1) {
    const colA = aba.getRange(1, 1, ultima, 1).getDisplayValues().map((l) => l[0]);
    const inicio = colA.findIndex((t) => normalizar(t) === 'orientacao');
    if (inicio > 0) {
      const fim = colA.length;
      // Desfaz cada mesclagem inteira que toca a faixa (desfazer só parte dela dá erro).
      aba.getRange(inicio + 1, 1, fim - inicio, aba.getMaxColumns())
        .getMergedRanges()
        .forEach((m) => m.breakApart());
      aba.getRange(inicio + 1, 1, fim - inicio, LISTAS.orientacao - 1).clear();
      feitos.push(`Orientação tirada da coluna A (linhas ${inicio + 1} a ${fim})`);
    }
  }

  // Cabeçalhos com o mesmo estilo do cabeçalho de Veículo.
  const estilo = aba.getRange(1, LISTAS.veiculo);
  const cabecalho = (coluna, texto) => {
    const celula = aba.getRange(1, coluna);
    if (normalizar(celula.getDisplayValue()) !== normalizar(texto)) celula.setValue(texto);
    estilo.copyTo(celula, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  };
  cabecalho(LISTAS.lotacao, 'Lotação máxima');
  cabecalho(LISTAS.motoristas, 'Motoristas');
  cabecalho(LISTAS.integracao, 'Integração');
  cabecalho(LISTAS.orientacao, TEXTO_ORIENTACAO[0]);

  // Opções da coluna Integração.
  const s = CONFIG.status;
  aba.getRange(2, LISTAS.integracao, 4, 1)
    .setValues([[s.integrado], [s.atualizar], [s.cancelar], [s.cancelado]]);
  feitos.push('Opções de Integração em Listas!H2:H5');

  // Orientação ao lado (coluna J), com quebra de linha.
  aba.getRange(2, LISTAS.orientacao, TEXTO_ORIENTACAO.length - 1, 1)
    .setValues(TEXTO_ORIENTACAO.slice(1).map((t) => [t]))
    .setWrap(true)
    .setVerticalAlignment('top');
  aba.setColumnWidth(LISTAS.orientacao, 420);
  feitos.push('Orientação em Listas!J1:J5');

  // FIAT MOBI: tipo e lotação (placa fica com o setor).
  const veiculos = aba.getRange(2, 1, Math.max(aba.getLastRow() - 1, 1), LISTAS.lotacao).getValues();
  veiculos.forEach((linha, i) => {
    if (normalizar(linha[0]) !== 'fiat mobi') return;
    const r = i + 2;
    if (vazio(linha[LISTAS.tipo - 1])) aba.getRange(r, LISTAS.tipo).setValue('Utilitário');
    if (vazio(linha[LISTAS.lotacao - 1])) aba.getRange(r, LISTAS.lotacao).setValue(4);
    if (vazio(linha[LISTAS.placa - 1])) avisos.push(`Placa do FIAT MOBI vazia (Listas!B${r}): preencher.`);
    feitos.push('FIAT MOBI: Utilitário, lotação 4');
  });
  aba.getRange(2, LISTAS.lotacao, aba.getMaxRows() - 1, 1).setNumberFormat('0');
}

function prepararAgendamentos_(feitos, avisos) {
  const aba = SpreadsheetApp.getActive().getSheetByName(CONFIG.aba);
  if (!aba) throw new Error(`Aba "${CONFIG.aba}" não encontrada.`);
  const lc = CONFIG.linhaCabecalho;

  // Cria Integração e IdEvento à direita da última coluna, se faltarem.
  ['integracao', 'idEvento'].forEach((chave) => {
    const cab = aba.getRange(lc, 1, 1, aba.getLastColumn()).getDisplayValues()[0].map(normalizar);
    if (cab.indexOf(normalizar(CONFIG.colunas[chave])) !== -1) return;
    const nova = aba.getLastColumn() + 1;
    if (nova > aba.getMaxColumns()) aba.insertColumnAfter(aba.getMaxColumns());
    aba.getRange(lc, nova).setValue(CONFIG.colunas[chave]);
    aba.getRange(lc, nova - 1).copyTo(aba.getRange(lc, nova), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    feitos.push(`Coluna "${CONFIG.colunas[chave]}" criada`);
  });

  const cab = aba.getRange(lc, 1, 1, aba.getLastColumn()).getDisplayValues()[0];
  const col = mapearColunas(cab, CONFIG.colunas);
  const letra = (chave) => colunaParaLetra_(col[chave] + 1);
  const primeira = lc + 1;
  const total = aba.getMaxRows() - lc;
  const faixa = (chave) => aba.getRange(primeira, col[chave] + 1, total, 1);

  // Fórmulas em todas as linhas. Lotação vem da aba Listas pelo nome do veículo (sem número fixo).
  const v = letra('veiculo');
  const p = letra('passageiros');
  const l = letra('lotacao');
  // Fórmulas A1 linha a linha. Planilha em pt_BR (vírgula decimal) separa argumentos com ";".
  const s = separadorArgumentos_(aba.getParent().getSpreadsheetLocale());
  const listasMaxLinhas = aba.getParent().getSheetByName(LISTAS.aba).getMaxRows();
  const tabelaVeiculos = `${LISTAS.aba}!$${colunaParaLetra_(LISTAS.veiculo)}$2:` +
    `$${colunaParaLetra_(LISTAS.lotacao)}$${listasMaxLinhas}`;
  const formulasLotacao = [];
  const formulasVagas = [];
  for (let r = primeira; r < primeira + total; r++) {
    formulasLotacao.push([
      `=IF(${v}${r}=""${s}""${s}IFERROR(VLOOKUP(${v}${r}${s}${tabelaVeiculos}${s}` +
      `${LISTAS.lotacao}${s}FALSE)${s}""))`,
    ]);
    formulasVagas.push([`=IF(OR(${p}${r}=""${s}${l}${r}="")${s}""${s}${l}${r}-${p}${r})`]);
  }
  faixa('lotacao').setFormulas(formulasLotacao);
  faixa('vagas').setFormulas(formulasVagas);
  feitos.push(`Fórmulas de ${CONFIG.colunas.lotacao} (${l}, pelo veículo em ${v}) e ` +
    `${CONFIG.colunas.vagas} (${letra('vagas')} = ${l} - ${p}) nas linhas ${primeira} a ${lc + total}`);

  // Listas suspensas.
  const listas = aba.getParent().getSheetByName(LISTAS.aba);
  const suspensa = (chave, coluna, linhas) => {
    const origem = linhas
      ? listas.getRange(2, coluna, linhas, 1)
      : listas.getRange(2, coluna, listas.getMaxRows() - 1, 1);
    const regra = SpreadsheetApp.newDataValidation()
      .requireValueInRange(origem, true)
      .setAllowInvalid(false)
      .build();
    try {
      faixa(chave).setDataValidation(regra);
      feitos.push(`Lista suspensa em ${CONFIG.colunas[chave]}`);
    } catch (err) {
      avisos.push(`Lista suspensa de ${CONFIG.colunas[chave]} não aplicada: ${err.message}`);
    }
  };
  suspensa('veiculo', LISTAS.veiculo);
  suspensa('motorista', LISTAS.motoristas);
  suspensa('integracao', LISTAS.integracao, 4);

  // Formatos.
  faixa('data').setNumberFormat('dd/MM/yyyy');
  faixa('saida').setNumberFormat('HH:mm');
  faixa('retorno').setNumberFormat('HH:mm');
  faixa('passageiros').setNumberFormat('0');
  faixa('lotacao').setNumberFormat('0');
  faixa('vagas').setNumberFormat('0');
  faixa('requisicao').setNumberFormat('@');
  feitos.push('Formatos: data dd/mm/aaaa, horários hh:mm, números inteiros, requisição como texto');

  // Vagas negativas em vermelho.
  const regras = aba.getConditionalFormatRules()
    .filter((r) => !r.getRanges().some((g) => g.getColumn() === col.vagas + 1));
  regras.push(SpreadsheetApp.newConditionalFormatRule()
    .whenNumberLessThan(0)
    .setBackground('#F4CCCC')
    .setFontColor('#990000')
    .setRanges([faixa('vagas')])
    .build());
  aba.setConditionalFormatRules(regras);

  // IdEvento: discreto e protegido com aviso (é o que liga a linha ao evento).
  faixa('idEvento').setFontColor('#999999').setFontSize(8);
  aba.setColumnWidth(col.idEvento + 1, 120);
  aba.setColumnWidth(col.integracao + 1, 110);
  const descricao = 'IdEvento: preenchido pelo script';
  aba.getProtections(SpreadsheetApp.ProtectionType.RANGE)
    .filter((pr) => pr.getDescription() === descricao)
    .forEach((pr) => pr.remove());
  faixa('idEvento').protect().setDescription(descricao).setWarningOnly(true);
  feitos.push('IdEvento protegido (só aviso ao editar)');

  // Linhas incompletas que já existiam viram aviso, para ninguém estranhar a nota.
  avisos.push('Linhas já preenchidas só vão para a agenda quando completas e ao clicar em Enviar.');
}

/**
 * Separador de argumentos das fórmulas conforme o local da planilha: "," em locais com ponto
 * decimal (en, ja, zh, ko, he, th...), ";" nos de vírgula decimal (pt_BR, es, fr, de...).
 */
function separadorArgumentos_(local) {
  return /^(en|ja|zh|ko|he|iw|th|hi|ms|fil|tl)(_|$)/i.test(String(local)) ? ',' : ';';
}

function colunaParaLetra_(n) {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
