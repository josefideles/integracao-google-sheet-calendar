/**
 * Agendas: uma por projeto, cadastradas na aba de listas, e o backup da agenda principal.
 */

/**
 * Lê a tabela de projetos da aba de listas.
 * Devolve { SIGLA: { linha, sigla, descricao, nomeAgenda, corHex, idAgenda } }.
 */
function lerProjetos() {
  const aba = SpreadsheetApp.getActive().getSheetByName(CONFIG.abaListas);
  if (!aba) throw new Error(`Aba "${CONFIG.abaListas}" não encontrada.`);
  const col = mapearColunas(aba, CONFIG.colunasProjetos);
  const valores = aba.getDataRange().getDisplayValues();
  const projetos = {};
  for (let i = 1; i < valores.length; i++) {
    const sigla = String(valores[i][col.sigla]).trim();
    if (!sigla) continue;
    projetos[sigla.toUpperCase()] = {
      linha: i + 1,
      sigla,
      descricao: String(valores[i][col.descricao]).trim(),
      nomeAgenda: String(valores[i][col.nomeAgenda]).trim() || sigla,
      corHex: String(valores[i][col.corHex]).trim(),
      idAgenda: String(valores[i][col.idAgenda]).trim(),
    };
  }
  return projetos;
}

/**
 * Cria a agenda de cada projeto que ainda não tem uma e atualiza nome, cor e descrição das que
 * já existem. Grava o ID de cada agenda na aba de listas. Pode ser rodada várias vezes.
 */
function criarOuAtualizarAgendas() {
  const aba = SpreadsheetApp.getActive().getSheetByName(CONFIG.abaListas);
  const col = mapearColunas(aba, CONFIG.colunasProjetos);
  const projetos = lerProjetos();
  const criadas = [];
  const atualizadas = [];

  Object.keys(projetos).forEach((chave) => {
    const p = projetos[chave];
    let agenda = p.idAgenda ? CalendarApp.getCalendarById(p.idAgenda) : null;

    if (!agenda) {
      // Reaproveita uma agenda própria com o mesmo nome antes de criar outra.
      agenda = CalendarApp.getOwnedCalendarsByName(p.nomeAgenda)[0] || null;
    }

    if (agenda) {
      if (agenda.getName() !== p.nomeAgenda) agenda.setName(p.nomeAgenda);
      atualizadas.push(p.nomeAgenda);
    } else {
      agenda = CalendarApp.createCalendar(p.nomeAgenda, { summary: p.descricao });
      criadas.push(p.nomeAgenda);
    }

    if (p.corHex) agenda.setColor(p.corHex);
    if (p.descricao) agenda.setDescription(p.descricao);
    // createCalendar cria a agenda em UTC; quem recebe a agenda compartilhada veria o fuso errado.
    if (agenda.getTimeZone() !== Session.getScriptTimeZone()) {
      agenda.setTimeZone(Session.getScriptTimeZone());
    }
    aba.getRange(p.linha, col.idAgenda + 1).setValue(agenda.getId());
  });

  return { criadas, atualizadas };
}

/**
 * Copia os eventos da agenda principal para uma agenda de backup, mês a mês.
 *
 * A cópia é retomável: se o tempo de execução acabar, o próximo mês a copiar fica salvo e a
 * função agenda a si mesma para continuar. Nada é apagado ou alterado na agenda principal.
 */
function fazerBackupAgendaPrincipal() {
  const props = PropertiesService.getDocumentProperties();
  const inicioExecucao = Date.now();
  const cfg = CONFIG.backup;

  let agendaBackup = props.getProperty('BACKUP_ID')
    ? CalendarApp.getCalendarById(props.getProperty('BACKUP_ID'))
    : null;
  if (!agendaBackup) {
    agendaBackup = CalendarApp.createCalendar(cfg.nomeAgenda, {
      summary: `Cópia dos eventos da agenda principal feita em ${Utilities.formatDate(
        new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy')}. Pode ser apagada depois da conferência.`,
      color: cfg.cor,
    });
    agendaBackup.setTimeZone(Session.getScriptTimeZone());
    props.setProperty('BACKUP_ID', agendaBackup.getId());
    props.deleteProperty('BACKUP_CURSOR');
  }

  const principal = CalendarApp.getDefaultCalendar();
  const [ai, mi, di] = cfg.inicio.split('-').map(Number);
  const [af, mf, df] = cfg.fim.split('-').map(Number);
  const fimTotal = new Date(af, mf - 1, df + 1);
  let mes = props.getProperty('BACKUP_CURSOR')
    ? new Date(Number(props.getProperty('BACKUP_CURSOR')))
    : new Date(ai, mi - 1, di);
  let copiados = Number(props.getProperty('BACKUP_COPIADOS') || 0);

  while (mes < fimTotal) {
    if (Date.now() - inicioExecucao > CONFIG.tempoMaximoExecucaoMs) {
      props.setProperty('BACKUP_CURSOR', String(mes.getTime()));
      props.setProperty('BACKUP_COPIADOS', String(copiados));
      agendarContinuacaoBackup_();
      return { concluido: false, copiados, ate: mes };
    }

    const proximoMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1);
    const ehPrimeiroMes = mes.getTime() === new Date(ai, mi - 1, di).getTime();
    principal.getEvents(mes, proximoMes).forEach((ev) => {
      // Um evento que atravessa meses aparece em todos eles; copia só no mês em que começa.
      const comeco = ev.isAllDayEvent() ? ev.getAllDayStartDate() : ev.getStartTime();
      if (comeco < mes && !ehPrimeiroMes) return;
      copiarEvento_(ev, agendaBackup);
      copiados++;
    });
    mes = proximoMes;
  }

  props.deleteProperty('BACKUP_CURSOR');
  props.setProperty('BACKUP_COPIADOS', String(copiados));
  props.setProperty('BACKUP_CONCLUIDO', new Date().toISOString());
  removerGatilhos_('continuarBackup');
  return { concluido: true, copiados };
}

/** Chamada pelo gatilho de continuação do backup. */
function continuarBackup() {
  removerGatilhos_('continuarBackup');
  fazerBackupAgendaPrincipal();
}

function agendarContinuacaoBackup_() {
  removerGatilhos_('continuarBackup');
  ScriptApp.newTrigger('continuarBackup').timeBased().after(60 * 1000).create();
}

function copiarEvento_(ev, destino) {
  const opcoes = {
    description: ev.getDescription(),
    location: ev.getLocation(),
  };
  const copia = ev.isAllDayEvent()
    ? destino.createAllDayEvent(ev.getTitle(), ev.getAllDayStartDate(), ev.getAllDayEndDate(), opcoes)
    : destino.createEvent(ev.getTitle(), ev.getStartTime(), ev.getEndTime(), opcoes);
  const cor = ev.getColor();
  if (cor) copia.setColor(cor);
  copia.removeAllReminders();
}
