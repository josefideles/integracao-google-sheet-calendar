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
 * Sincronização da aba Agendamentos com a agenda de transportes.
 *
 * Coluna Integração:
 *   (vazia)    ainda não foi para a agenda; entra quando todos os campos obrigatórios estiverem
 *              preenchidos e alguém clicar em Transportes > Enviar para a agenda
 *   Sim        já está na agenda
 *   Atualizar  marcado sozinho quando uma linha "Sim" é editada; atualiza no próximo envio
 *   Cancelar   o evento é apagado da agenda no próximo envio e a linha fica "Cancelado"
 */

/** Menu: envia para a agenda todas as linhas novas, alteradas ou canceladas. */
function enviarParaAgenda() {
  const ui = SpreadsheetApp.getUi();
  const trava = LockService.getDocumentLock();
  if (!trava.tryLock(30 * 1000)) {
    ui.alert('Outra pessoa está enviando agora. Tente de novo em instantes.');
    return;
  }
  try {
    const agenda = abrirAgenda_();
    const r = sincronizar_(agenda);
    const linhas = [
      `Criados: ${r.criados}`,
      `Atualizados: ${r.atualizados}`,
      `Cancelados: ${r.cancelados}`,
    ];
    if (r.avisos.length) {
      linhas.push('', 'Enviados sem o link de avaliação:');
      linhas.push(...r.avisos.slice(0, 10));
      if (r.avisos.length > 10) linhas.push(`... e mais ${r.avisos.length - 10}.`);
    }
    if (r.pendencias.length) {
      linhas.push('', 'Não enviados (passe o mouse na célula Integração para ver o motivo):');
      linhas.push(...r.pendencias.slice(0, 15));
      if (r.pendencias.length > 15) linhas.push(`... e mais ${r.pendencias.length - 15}.`);
    }
    ui.alert('Envio para a agenda', linhas.join('\n'), ui.ButtonSet.OK);
  } catch (err) {
    ui.alert('Não foi possível enviar', err.message, ui.ButtonSet.OK);
  } finally {
    trava.releaseLock();
  }
}

/**
 * Gatilho simples de edição (não precisa de autorização): se alguém muda uma linha que já está
 * na agenda, ela passa para "Atualizar", e o próximo envio leva a mudança.
 */
function onEdit(e) {
  const aba = e.range.getSheet();
  if (aba.getName() !== CONFIG.aba || e.range.getLastRow() <= CONFIG.linhaCabecalho) return;

  const cabecalho = aba.getRange(CONFIG.linhaCabecalho, 1, 1, aba.getLastColumn()).getDisplayValues()[0];
  let col;
  try {
    col = mapearColunas(cabecalho, CONFIG.colunas);
  } catch (err) {
    return;
  }
  const colunaEditada = e.range.getColumn() - 1;
  if (e.range.getNumColumns() === 1 &&
      (colunaEditada === col.integracao || colunaEditada === col.idEvento)) return;
  // Colunas que não vão para a agenda (ex.: Avaliação) não pedem reenvio.
  const ignoradas = CONFIG.ignorarNaEdicao.map(normalizar);
  if (e.range.getNumColumns() === 1 && ignoradas.indexOf(normalizar(cabecalho[colunaEditada])) !== -1) return;

  const primeira = Math.max(e.range.getRow(), CONFIG.linhaCabecalho + 1);
  const ultima = e.range.getLastRow();
  const celulas = aba.getRange(primeira, col.integracao + 1, ultima - primeira + 1, 1);
  const valores = celulas.getValues();
  let mudou = false;
  valores.forEach((linha) => {
    if (normalizar(linha[0]) === normalizar(CONFIG.status.integrado)) {
      linha[0] = CONFIG.status.atualizar;
      mudou = true;
    }
  });
  if (mudou) celulas.setValues(valores);
}

// ---------------------------------------------------------------------------------------------

function sincronizar_(agenda) {
  const planilha = SpreadsheetApp.getActive();
  const aba = planilha.getSheetByName(CONFIG.aba);
  if (!aba) throw new Error(`Aba "${CONFIG.aba}" não encontrada.`);
  const valores = aba.getDataRange().getDisplayValues();
  const col = mapearColunas(valores[CONFIG.linhaCabecalho - 1], CONFIG.colunas);
  const inicio = Date.now();
  const r = { criados: 0, atualizados: 0, cancelados: 0, pendencias: [], avisos: [] };

  // O formulário nunca trava a agenda: se não abrir, os eventos saem sem o link.
  let avaliacao = null;
  let erroAvaliacao = '';
  try {
    avaliacao = abrirAvaliacao_();
  } catch (err) {
    erroAvaliacao = err.message;
  }

  for (let i = CONFIG.linhaCabecalho; i < valores.length; i++) {
    if (Date.now() - inicio > CONFIG.tempoMaximoExecucaoMs) {
      r.pendencias.push('Tempo esgotado: clique de novo para enviar o restante.');
      break;
    }
    const v = valores[i];
    const linha = i + 1;
    const status = normalizar(v[col.integracao]);
    if (status === normalizar(CONFIG.status.integrado)) continue;
    if (status === normalizar(CONFIG.status.cancelado)) continue;
    // Linha em branco da tabela: nada a fazer.
    if (CONFIG.obrigatorios.every((campo) => vazio(v[col[campo]])) && status === '') continue;

    const celulaStatus = aba.getRange(linha, col.integracao + 1);
    const celulaId = aba.getRange(linha, col.idEvento + 1);
    try {
      const existente = vazio(v[col.idEvento]) ? null : agenda.getEventById(String(v[col.idEvento]).trim());

      if (status === normalizar(CONFIG.status.cancelar)) {
        if (existente) existente.deleteEvent();
        celulaId.setValue('');
        celulaStatus.setValue(CONFIG.status.cancelado).clearNote();
        r.cancelados++;
        continue;
      }

      const dados = montarEvento_(col, v);
      let aviso = erroAvaliacao;
      if (avaliacao) {
        try {
          const link = linkAvaliacao_(avaliacao, valoresDaLinha_(col, v), lerData(v[col.data]));
          dados.descricao = comLinkAvaliacao_(dados.descricao, link);
        } catch (err) {
          aviso = err.message;
        }
      }
      if (existente) {
        existente.setTitle(dados.titulo);
        existente.setTime(dados.inicio, dados.fim);
        existente.setLocation(dados.local);
        existente.setDescription(dados.descricao);
        r.atualizados++;
      } else {
        const novo = agenda.createEvent(dados.titulo, dados.inicio, dados.fim, {
          location: dados.local,
          description: dados.descricao,
        });
        celulaId.setValue(novo.getId());
        r.criados++;
      }
      celulaStatus.setValue(CONFIG.status.integrado).clearNote();
      if (aviso) {
        celulaStatus.setNote(`Enviado sem o link de avaliação: ${aviso}`);
        r.avisos.push(`Linha ${linha}: ${aviso}`);
      }
    } catch (err) {
      celulaStatus.setNote(`Não enviado: ${err.message}`);
      r.pendencias.push(`Linha ${linha}: ${err.message}`);
    }
  }
  return r;
}

/** { chave: texto da célula, sem espaços nas pontas } para cada coluna do CONFIG. */
function valoresDaLinha_(col, v) {
  const valores = {};
  Object.keys(col).forEach((chave) => { valores[chave] = String(v[col[chave]]).trim(); });
  return valores;
}

/** Valida a linha e monta o evento. Lança erro com mensagem legível se algo estiver errado. */
function montarEvento_(col, v) {
  const faltando = CONFIG.obrigatorios.filter((campo) => vazio(v[col[campo]]));
  if (faltando.length) {
    throw new Error(`faltam ${faltando.map((c) => CONFIG.colunas[c]).join(', ')}.`);
  }

  const data = lerData(v[col.data]);
  if (!data) throw new Error(`Data inválida: "${v[col.data]}". Use dd/mm/aaaa.`);
  const saida = lerHorario(v[col.saida]);
  if (!saida) throw new Error(`Horário de saída inválido: "${v[col.saida]}". Use hh:mm.`);
  const retorno = lerHorario(v[col.retorno]);
  if (!retorno) throw new Error(`Horário de retorno inválido: "${v[col.retorno]}". Use hh:mm.`);

  const vagas = lerNumero(v[col.vagas]);
  if (vagas === null) throw new Error(`Vagas disponíveis inválidas: "${v[col.vagas]}".`);
  if (vagas < 0) {
    throw new Error(`lotação excedida: ${v[col.passageiros]} passageiros para ${v[col.lotacao]} lugares.`);
  }

  const inicio = comHorario(data, saida);
  let fim = comHorario(data, retorno);
  // Retorno igual ou antes da saída: a viagem volta no dia seguinte.
  if (fim <= inicio) fim = somarDias(fim, 1);

  const texto = (campo) => String(v[col[campo]]).trim();
  const descricao = [
    `Requisição: ${texto('requisicao')}`,
    `Requisitante: ${texto('requisitante')}`,
    `Local: ${texto('destino')}`,
    `Veículo: ${texto('veiculo')}`,
    `Motorista: ${texto('motorista')}`,
    `Passageiros: ${texto('passageiros')} de ${texto('lotacao')} (vagas disponíveis: ${texto('vagas')})`,
  ];
  if (!vazio(v[col.observacoes])) descricao.push('', `Observações: ${texto('observacoes')}`);

  return {
    titulo: `${texto('destino')}/${texto('requisitante')}`,
    inicio,
    fim,
    local: texto('destino'),
    descricao: descricao.join('\n'),
  };
}

// ---------------------------------------------------------------------------------------------
// Agenda

/** Abre a agenda configurada. Erro claro se não houver configuração ou acesso. */
function abrirAgenda_() {
  const id = PropertiesService.getDocumentProperties().getProperty('AGENDA_ID');
  if (!id) throw new Error('Nenhuma agenda configurada. Use Transportes > Configurar > Configurar agenda.');
  const agenda = CalendarApp.getCalendarById(id);
  if (!agenda) {
    throw new Error(
      `Sua conta (${Session.getActiveUser().getEmail() || 'atual'}) não tem acesso à agenda de ` +
      'transportes. Peça ao dono da agenda para compartilhá-la com você com a permissão ' +
      '"Fazer alterações nos eventos".'
    );
  }
  return agenda;
}

/**
 * Menu: liga a planilha a uma agenda. Deixe em branco para criar a agenda "Transportes UFAL
 * Penedo" na conta de quem está clicando, ou cole o ID de uma agenda existente.
 * Deve ser feito uma vez, por quem vai ser o dono da agenda.
 */
function configurarAgenda() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getDocumentProperties();
  const atual = props.getProperty('AGENDA_ID');
  if (atual) {
    const agenda = CalendarApp.getCalendarById(atual);
    const resp = ui.alert(
      'Agenda já configurada',
      `Agenda atual: ${agenda ? agenda.getName() : '(sem acesso)'}\nID: ${atual}\n\nTrocar de agenda?`,
      ui.ButtonSet.YES_NO
    );
    if (resp !== ui.Button.YES) return;
  }

  const resp = ui.prompt(
    'Configurar agenda',
    'Cole o ID de uma agenda existente (Configurações da agenda > Integrar agenda > ID da agenda),\n' +
    'ou digite um nome para criar uma agenda nova na sua conta.\n' +
    `Em branco cria "${CONFIG.nomeAgenda}".`,
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;

  const informado = resp.getResponseText().trim();
  let agenda;
  // ID de agenda sempre tem "@" (ex.: ...@group.calendar.google.com); o resto é nome.
  if (informado.indexOf('@') !== -1) {
    agenda = CalendarApp.getCalendarById(informado);
    if (!agenda) {
      ui.alert('Agenda não encontrada, ou sua conta não tem acesso a ela. Nada foi alterado.');
      return;
    }
  } else {
    agenda = CalendarApp.createCalendar(informado || CONFIG.nomeAgenda, {
      summary: 'Agendamentos de transporte da UFAL, Unidade Educacional de Penedo.',
      color: CONFIG.corAgenda,
    });
    agenda.setTimeZone(Session.getScriptTimeZone());
  }

  // Linhas já enviadas apontam para eventos da agenda antiga.
  if (atual && atual !== agenda.getId()) {
    ui.alert('Atenção: as linhas marcadas "Sim" continuam na agenda antiga. Apague a coluna IdEvento ' +
      'e a coluna Integração delas para reenviar à agenda nova.');
  }

  props.setProperty('AGENDA_ID', agenda.getId());
  ui.alert(
    'Agenda configurada',
    `Agenda: ${agenda.getName()}\n\nPróximo passo: no Google Agenda, compartilhe esta agenda ` +
    '("Ver todos os detalhes do evento" para quem só consulta; "Fazer alterações nos eventos" ' +
    'para quem vai clicar em Enviar para a agenda).',
    ui.ButtonSet.OK
  );
}

function mostrarAgenda() {
  const id = PropertiesService.getDocumentProperties().getProperty('AGENDA_ID');
  const agenda = id ? CalendarApp.getCalendarById(id) : null;
  SpreadsheetApp.getUi().alert(
    id ? `Agenda: ${agenda ? agenda.getName() : '(sua conta não tem acesso)'}\nID: ${id}`
       : 'Nenhuma agenda configurada.'
  );
}
