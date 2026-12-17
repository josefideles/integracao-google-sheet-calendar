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
 * Formulário de avaliação da viagem, vinculado a esta planilha (aba de respostas).
 *
 * - Cada evento enviado à agenda ganha na descrição um link do formulário com os dados da viagem
 *   já preenchidos (CONFIG.avaliacao.perguntas). O avaliador confere e só avalia.
 * - Menu Transportes > Configurar > Atualizar opções do formulário: copia as listas de veículos e
 *   motoristas da aba Listas para as perguntas do formulário. Roda só quando alguém clica.
 *
 * As perguntas são achadas pelo TÍTULO. Renomear uma delas no formulário exige ajustar o CONFIG.
 */

/** Abre o formulário vinculado à planilha e localiza as perguntas. Lança erro legível. */
function abrirAvaliacao_() {
  const url = SpreadsheetApp.getActive().getFormUrl();
  if (!url) throw new Error('a planilha não tem formulário de avaliação vinculado.');
  const form = FormApp.openByUrl(url);
  return { form, itens: indexarPerguntas_(form.getItems(), CONFIG.avaliacao.perguntas) };
}

/** { chave: item do formulário } pelo título da pergunta (sem diferenciar acento nem maiúscula). */
function indexarPerguntas_(itens, perguntas) {
  const porTitulo = {};
  itens.forEach((item) => { porTitulo[normalizar(item.getTitle())] = item; });
  const mapa = {};
  const faltando = [];
  Object.keys(perguntas).forEach((chave) => {
    const item = porTitulo[normalizar(perguntas[chave])];
    if (item) mapa[chave] = item;
    else faltando.push(perguntas[chave]);
  });
  if (faltando.length) throw new Error(`perguntas não encontradas no formulário: ${faltando.join(', ')}.`);
  return mapa;
}

/** Link do formulário com os dados da viagem preenchidos. `valores` = { chave: texto da célula }. */
function linkAvaliacao_(avaliacao, valores, data) {
  let resposta = avaliacao.form.createResponse();
  Object.keys(avaliacao.itens).forEach((chave) => {
    const valor = chave === 'data' ? data : valores[chave];
    resposta = resposta.withItemResponse(respostaDoItem_(avaliacao.itens[chave], valor));
  });
  return resposta.toPrefilledUrl();
}

/** Resposta pré-preenchida de acordo com o tipo da pergunta. */
function respostaDoItem_(item, valor) {
  const tipo = FormApp.ItemType;
  switch (item.getType()) {
    case tipo.TEXT: return item.asTextItem().createResponse(String(valor));
    case tipo.PARAGRAPH_TEXT: return item.asParagraphTextItem().createResponse(String(valor));
    case tipo.DATE: return item.asDateItem().createResponse(valor);
    // Valor fora das opções só é aceito se a pergunta tiver "Outro".
    case tipo.MULTIPLE_CHOICE: return item.asMultipleChoiceItem().createResponse(String(valor));
    case tipo.LIST: return item.asListItem().createResponse(String(valor));
    case tipo.CHECKBOX: return item.asCheckboxItem().createResponse([String(valor)]);
    default:
      throw new Error(`a pergunta "${item.getTitle()}" é de um tipo que o script não preenche.`);
  }
}

/** Acrescenta o link no fim da descrição do evento. */
function comLinkAvaliacao_(descricao, link) {
  return `${descricao}\n\nAvaliar a viagem (depois do retorno): ${link}`;
}

// ---------------------------------------------------------------------------------------------
// Opções de Motorista e Veículo

/** Menu: deixa as opções do formulário iguais às listas da aba Listas, depois de confirmar. */
function atualizarOpcoesFormulario() {
  const ui = SpreadsheetApp.getUi();
  try {
    const aba = SpreadsheetApp.getActive().getSheetByName(CONFIG.avaliacao.abaListas);
    if (!aba) throw new Error(`Aba "${CONFIG.avaliacao.abaListas}" não encontrada.`);
    const opcoes = extrairOpcoes_(aba.getDataRange().getDisplayValues(), CONFIG.avaliacao.listas);
    const { itens } = abrirAvaliacao_();
    const resumo = Object.keys(opcoes)
      .map((chave) => `${CONFIG.avaliacao.perguntas[chave]}: ${opcoes[chave].join(', ')}`);

    const resp = ui.alert(
      'Atualizar opções do formulário',
      'As opções do formulário vão ficar iguais à aba Listas:\n\n' + resumo.join('\n\n') +
      '\n\nA opção "Outro" continua como está. Respostas já enviadas não mudam. Continuar?',
      ui.ButtonSet.YES_NO
    );
    if (resp !== ui.Button.YES) return;

    Object.keys(opcoes).forEach((chave) => definirOpcoes_(itens[chave], opcoes[chave]));
    ui.alert('Opções atualizadas', resumo.join('\n\n'), ui.ButtonSet.OK);
  } catch (err) {
    ui.alert('Não foi possível atualizar o formulário', err.message, ui.ButtonSet.OK);
  }
}

/**
 * Lê as listas pela linha 1 (cabeçalho) da aba Listas: { chave: [opções] }, sem vazias nem
 * repetidas, na ordem da planilha.
 */
function extrairOpcoes_(valores, colunas) {
  const cabecalho = (valores[0] || []).map(normalizar);
  const opcoes = {};
  Object.keys(colunas).forEach((chave) => {
    const indice = cabecalho.indexOf(normalizar(colunas[chave]));
    if (indice === -1) {
      throw new Error(`Coluna "${colunas[chave]}" não encontrada na linha 1 da aba ${CONFIG.avaliacao.abaListas}.`);
    }
    const vistos = {};
    opcoes[chave] = [];
    valores.slice(1).forEach((linha) => {
      const texto = String(linha[indice] == null ? '' : linha[indice]).trim();
      if (texto && !vistos[normalizar(texto)]) {
        vistos[normalizar(texto)] = true;
        opcoes[chave].push(texto);
      }
    });
    if (!opcoes[chave].length) {
      throw new Error(`A coluna "${colunas[chave]}" da aba ${CONFIG.avaliacao.abaListas} está vazia.`);
    }
  });
  return opcoes;
}

function definirOpcoes_(item, opcoes) {
  const tipo = FormApp.ItemType;
  switch (item.getType()) {
    case tipo.MULTIPLE_CHOICE: item.asMultipleChoiceItem().setChoiceValues(opcoes); return;
    case tipo.LIST: item.asListItem().setChoiceValues(opcoes); return;
    case tipo.CHECKBOX: item.asCheckboxItem().setChoiceValues(opcoes); return;
    default:
      throw new Error(`A pergunta "${item.getTitle()}" não é de múltipla escolha, lista ou caixa de seleção.`);
  }
}
