/**
 * Sincronização linha a linha da aba de eventos com as agendas dos projetos.
 *
 * Coluna Integracao:
 *   (vazia)    rascunho; vira evento sozinho quando tiver os campos de CONFIG.completaParaAutomatico
 *   Não        pendente; entra na próxima sincronização
 *   Atualizar  já existe na agenda e mudou; o evento é atualizado (ou movido de agenda)
 *   Sim        integrado; nada a fazer
 *   Excluir    o evento é apagado da agenda e a linha fica como "Excluído"
 */

/** Sincroniza todas as linhas pendentes. Usada pelo menu e pelo gatilho de tempo. */
function sincronizarPendentes() {
  return comTrava_(() => {
    const ctx = contexto_();
    const resumo = { criados: 0, atualizados: 0, excluidos: 0, erros: [] };
    for (let i = 1; i < ctx.valores.length; i++) {
      if (Date.now() - ctx.inicio > CONFIG.tempoMaximoExecucaoMs) {
        resumo.erros.push('Tempo esgotado; o restante fica para a próxima sincronização.');
        break;
      }
      const status = normalizar(ctx.valores[i][ctx.col.integracao]);
      const vazia = status === '';
      if (vazia && !linhaCompleta_(ctx, i)) continue;
      if (status === normalizar(CONFIG.status.integrado)) continue;
      if (status === normalizar(CONFIG.status.excluido)) continue;
      acumular_(resumo, sincronizarLinha_(ctx, i));
    }
    return resumo;
  });
}

/** Sincroniza só a linha da célula selecionada. */
function sincronizarLinhaSelecionada() {
  const linha = SpreadsheetApp.getActiveRange().getRow();
  return comTrava_(() => {
    const ctx = contexto_();
    if (ctx.aba.getName() !== SpreadsheetApp.getActiveSheet().getName() || linha < 2) {
      throw new Error(`Selecione uma linha de evento na aba "${CONFIG.abaEventos}".`);
    }
    const resumo = { criados: 0, atualizados: 0, excluidos: 0, erros: [] };
    acumular_(resumo, sincronizarLinha_(ctx, linha - 1));
    return resumo;
  });
}

/**
 * Gatilho instalável de edição (instalado pelo menu). Não se chama onEdit de propósito: o
 * gatilho simples onEdit não tem permissão de acessar a agenda.
 */
function aoEditar(e) {
  const aba = e.range.getSheet();
  if (aba.getName() !== CONFIG.abaEventos || e.range.getRow() < 2) return;

  comTrava_(() => {
    const ctx = contexto_();
    const primeira = e.range.getRow();
    const ultima = primeira + e.range.getNumRows() - 1;
    const colunasTecnicas = [ctx.col.dataCadastro, ctx.col.idEvento, ctx.col.idAgenda];
    const editouSoTecnica = e.range.getNumColumns() === 1 &&
      colunasTecnicas.indexOf(e.range.getColumn() - 1) !== -1;
    if (editouSoTecnica) return;

    for (let linha = primeira; linha <= ultima && linha <= ctx.valores.length; linha++) {
      const i = linha - 1;
      const status = normalizar(ctx.valores[i][ctx.col.integracao]);
      const editouIntegracao = e.range.getColumn() - 1 === ctx.col.integracao;

      // Linha já integrada que mudou: marca para atualizar.
      if (status === normalizar(CONFIG.status.integrado) && !editouIntegracao) {
        ctx.aba.getRange(linha, ctx.col.integracao + 1).setValue(CONFIG.status.atualizar);
        ctx.valores[i][ctx.col.integracao] = CONFIG.status.atualizar;
      }

      const atual = normalizar(ctx.valores[i][ctx.col.integracao]);
      const deveSincronizar =
        atual === normalizar(CONFIG.status.pendente) ||
        atual === normalizar(CONFIG.status.atualizar) ||
        atual === normalizar(CONFIG.status.excluir) ||
        (atual === '' && linhaCompleta_(ctx, i));
      if (deveSincronizar) sincronizarLinha_(ctx, i);
    }
  });
}

// ---------------------------------------------------------------------------------------------

function contexto_() {
  const aba = SpreadsheetApp.getActive().getSheetByName(CONFIG.abaEventos);
  if (!aba) throw new Error(`Aba "${CONFIG.abaEventos}" não encontrada.`);
  const col = mapearColunas(aba, CONFIG.colunas);
  return {
    aba,
    col,
    valores: aba.getDataRange().getDisplayValues(),
    projetos: lerProjetos(),
    urlPlanilha: SpreadsheetApp.getActive().getUrl(),
    inicio: Date.now(),
  };
}

function linhaCompleta_(ctx, i) {
  return CONFIG.obrigatorios.concat(CONFIG.completaParaAutomatico)
    .every((campo) => !vazio(ctx.valores[i][ctx.col[campo]]));
}

/**
 * Sincroniza a linha de índice i (0-based, 0 é o cabeçalho). Escreve o resultado na própria
 * linha e devolve 'criado' | 'atualizado' | 'excluido' | { erro }.
 */
function sincronizarLinha_(ctx, i) {
  const linha = i + 1;
  const v = ctx.valores[i];
  const col = ctx.col;
  const celulaStatus = ctx.aba.getRange(linha, col.integracao + 1);
  const status = normalizar(v[col.integracao]);

  try {
    if (status === normalizar(CONFIG.status.excluir)) {
      const evento = buscarEvento_(v[col.idAgenda], v[col.idEvento]);
      if (evento) evento.deleteEvent();
      ctx.aba.getRange(linha, col.idEvento + 1).setValue('');
      ctx.aba.getRange(linha, col.idAgenda + 1).setValue('');
      celulaStatus.setValue(CONFIG.status.excluido).clearNote();
      return 'excluido';
    }

    const dados = montarEvento_(ctx, v);
    const projeto = ctx.projetos[String(v[col.projeto]).trim().toUpperCase()];
    if (!projeto) throw new Error(`Projeto "${v[col.projeto]}" não está na aba ${CONFIG.abaListas}.`);
    if (!projeto.idAgenda) {
      throw new Error(`O projeto ${projeto.sigla} ainda não tem agenda. Rode "Criar ou atualizar agendas".`);
    }
    const agenda = CalendarApp.getCalendarById(projeto.idAgenda);
    if (!agenda) throw new Error(`Agenda do projeto ${projeto.sigla} não encontrada (ID na aba ${CONFIG.abaListas}).`);

    let evento = buscarEvento_(v[col.idAgenda], v[col.idEvento]);
    let resultado = 'atualizado';

    // Mudou de projeto: o evento sai da agenda antiga e nasce na nova.
    if (evento && v[col.idAgenda] !== projeto.idAgenda) {
      evento.deleteEvent();
      evento = null;
    }

    if (evento) {
      aplicarDados_(evento, dados);
    } else {
      evento = criarEvento_(agenda, dados);
      resultado = 'criado';
    }

    ctx.aba.getRange(linha, col.idEvento + 1).setValue(evento.getId());
    ctx.aba.getRange(linha, col.idAgenda + 1).setValue(projeto.idAgenda);
    if (vazio(v[col.dataCadastro])) {
      ctx.aba.getRange(linha, col.dataCadastro + 1).setValue(new Date());
    }
    celulaStatus.setValue(CONFIG.status.integrado).clearNote();
    return resultado;
  } catch (err) {
    celulaStatus.setNote(`Não integrado: ${err.message}`);
    return { erro: `Linha ${linha}: ${err.message}` };
  }
}

/** Valida a linha e monta título, horários e textos do evento. */
function montarEvento_(ctx, v) {
  const col = ctx.col;
  const faltando = CONFIG.obrigatorios.filter((campo) => vazio(v[col[campo]]));
  if (faltando.length) {
    throw new Error(`faltam ${faltando.map((c) => CONFIG.colunas[c]).join(', ')}.`);
  }

  const inicioData = lerData(v[col.dataInicio]);
  if (!inicioData) throw new Error(`DataInicio inválida: "${v[col.dataInicio]}". Use dd/mm/aaaa.`);
  const fimData = vazio(v[col.dataFim]) ? inicioData : lerData(v[col.dataFim]);
  if (!fimData) throw new Error(`DataFim inválida: "${v[col.dataFim]}". Use dd/mm/aaaa.`);
  if (fimData < inicioData) throw new Error('DataFim é anterior à DataInicio.');

  const sigla = String(v[col.projeto]).trim().toUpperCase();
  const titulo = `${sigla} - ${String(v[col.evento]).trim()}`;

  const partes = [];
  if (!vazio(v[col.observacoes])) partes.push(String(v[col.observacoes]).trim());
  if (!vazio(v[col.esforco])) partes.push(`Esforço: ${String(v[col.esforco]).trim()}`);
  partes.push(`Sincronizado pela planilha: ${ctx.urlPlanilha}`);

  const dados = {
    titulo,
    local: String(v[col.local]).trim(),
    descricao: partes.join('\n\n'),
  };

  if (vazio(v[col.horarioInicio])) {
    // Dia inteiro: a data de fim do Google Agenda é exclusiva.
    dados.diaInteiro = true;
    dados.inicio = inicioData;
    dados.fim = somarDias(fimData, 1);
    return dados;
  }

  const hIni = lerHorario(v[col.horarioInicio]);
  if (!hIni) throw new Error(`HorarioInicio inválido: "${v[col.horarioInicio]}". Use hh:mm.`);
  dados.inicio = comHorario(inicioData, hIni);

  if (vazio(v[col.horarioFim])) {
    dados.fim = new Date(dados.inicio.getTime() + CONFIG.duracaoPadraoMinutos * 60 * 1000);
  } else {
    const hFim = lerHorario(v[col.horarioFim]);
    if (!hFim) throw new Error(`HorarioFim inválido: "${v[col.horarioFim]}". Use hh:mm.`);
    dados.fim = comHorario(fimData, hFim);
    // Mesmo dia e fim antes do início (ex.: 22:00 às 02:00): termina no dia seguinte.
    if (dados.fim <= dados.inicio) dados.fim = somarDias(dados.fim, 1);
  }
  dados.diaInteiro = false;
  return dados;
}

function criarEvento_(agenda, d) {
  const opcoes = { description: d.descricao, location: d.local };
  return d.diaInteiro
    ? agenda.createAllDayEvent(d.titulo, d.inicio, d.fim, opcoes)
    : agenda.createEvent(d.titulo, d.inicio, d.fim, opcoes);
}

function aplicarDados_(evento, d) {
  evento.setTitle(d.titulo);
  evento.setDescription(d.descricao);
  evento.setLocation(d.local);
  if (d.diaInteiro) {
    evento.setAllDayDates(d.inicio, d.fim);
  } else {
    evento.setTime(d.inicio, d.fim);
  }
}

function buscarEvento_(idAgenda, idEvento) {
  if (vazio(idAgenda) || vazio(idEvento)) return null;
  const agenda = CalendarApp.getCalendarById(idAgenda);
  if (!agenda) return null;
  return agenda.getEventById(idEvento);
}

function acumular_(resumo, resultado) {
  if (resultado === 'criado') resumo.criados++;
  else if (resultado === 'atualizado') resumo.atualizados++;
  else if (resultado === 'excluido') resumo.excluidos++;
  else if (resultado && resultado.erro) resumo.erros.push(resultado.erro);
}

/** Evita que o gatilho de edição e o de tempo rodem ao mesmo tempo e dupliquem eventos. */
function comTrava_(fn) {
  const trava = LockService.getDocumentLock();
  if (!trava.tryLock(30 * 1000)) throw new Error('Outra sincronização está em andamento. Tente de novo.');
  try {
    return fn();
  } finally {
    trava.releaseLock();
  }
}
