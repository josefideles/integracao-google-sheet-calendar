/**
 * Menu "Agenda" na barra da planilha (aparece depois de "Ajuda").
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Agenda')
    .addItem('Sincronizar pendentes', 'menuSincronizarPendentes')
    .addItem('Sincronizar linha selecionada', 'menuSincronizarLinha')
    .addSeparator()
    .addSubMenu(
      SpreadsheetApp.getUi()
        .createMenu('Configurar')
        .addItem('Criar ou atualizar agendas dos projetos', 'menuCriarAgendas')
        .addItem('Ativar sincronização automática', 'menuAtivarAutomatico')
        .addItem('Desativar sincronização automática', 'menuDesativarAutomatico')
        .addSeparator()
        .addItem('Fazer backup da agenda principal', 'menuBackup')
    )
    .addSeparator()
    .addItem('Como usar', 'menuAjuda')
    .addToUi();
}

function menuSincronizarPendentes() {
  mostrarResumo_(sincronizarPendentes());
}

function menuSincronizarLinha() {
  mostrarResumo_(sincronizarLinhaSelecionada());
}

function menuCriarAgendas() {
  const r = criarOuAtualizarAgendas();
  SpreadsheetApp.getUi().alert(
    'Agendas dos projetos',
    `Criadas: ${r.criadas.join(', ') || 'nenhuma'}\nJá existiam (atualizadas): ${r.atualizadas.join(', ') || 'nenhuma'}`,
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function menuAtivarAutomatico() {
  ativarSincronizacaoAutomatica();
  SpreadsheetApp.getUi().alert(
    'Sincronização automática ativada',
    `Editar uma linha integrada a atualiza na agenda na hora. Linhas novas entram quando ficam ` +
    `completas ou quando a coluna Integracao recebe "Não". As pendentes também são conferidas ` +
    `a cada ${CONFIG.intervaloGatilhoMinutos} minutos.`,
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function menuDesativarAutomatico() {
  desativarSincronizacaoAutomatica();
  SpreadsheetApp.getUi().alert('Sincronização automática desativada. O menu continua funcionando.');
}

function menuBackup() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getDocumentProperties();
  if (props.getProperty('BACKUP_CONCLUIDO')) {
    const resp = ui.alert(
      'Backup já feito',
      `Um backup foi concluído em ${props.getProperty('BACKUP_CONCLUIDO')}. Fazer de novo cria ` +
      'cópias duplicadas na mesma agenda de backup. Continuar?',
      ui.ButtonSet.YES_NO
    );
    if (resp !== ui.Button.YES) return;
    props.deleteProperty('BACKUP_CONCLUIDO');
    props.deleteProperty('BACKUP_COPIADOS');
  }
  const r = fazerBackupAgendaPrincipal();
  ui.alert(
    r.concluido
      ? `Backup concluído: ${r.copiados} eventos copiados para "${CONFIG.backup.nomeAgenda}".`
      : `${r.copiados} eventos copiados até agora. O backup continua sozinho em segundo plano.`
  );
}

function menuAjuda() {
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;font-size:13px;line-height:1.5">' +
    '<p><b>Cada linha da aba Eventos é um evento.</b> O título na agenda fica "SIGLA - EVENTO", ' +
    'na agenda do projeto escolhido.</p>' +
    '<p><b>Obrigatórios:</b> Projeto, Evento e DataInicio. Sem HorarioInicio, o evento é de dia ' +
    'inteiro. Sem DataFim, termina no mesmo dia.</p>' +
    '<p><b>Integracao:</b><br>' +
    'vazia = rascunho (entra sozinho quando tiver os horários)<br>' +
    'Não = pendente, entra na próxima sincronização<br>' +
    'Sim = já está na agenda<br>' +
    'Atualizar = mudou e será atualizado (marcado sozinho ao editar)<br>' +
    'Excluir = apaga o evento da agenda</p>' +
    '<p>Se uma linha não entrar, passe o mouse na célula de Integracao: a nota diz o motivo.</p>' +
    '<p>Projetos, cores e agendas ficam na aba Listas.</p></div>'
  ).setWidth(420).setHeight(360);
  SpreadsheetApp.getUi().showModalDialog(html, 'Como usar');
}

function mostrarResumo_(r) {
  const linhas = [
    `Criados: ${r.criados}`,
    `Atualizados: ${r.atualizados}`,
    `Excluídos: ${r.excluidos}`,
  ];
  if (r.erros.length) linhas.push('', 'Não integrados:', ...r.erros.slice(0, 15));
  if (r.erros.length > 15) linhas.push(`... e mais ${r.erros.length - 15}.`);
  SpreadsheetApp.getUi().alert('Sincronização', linhas.join('\n'), SpreadsheetApp.getUi().ButtonSet.OK);
}
