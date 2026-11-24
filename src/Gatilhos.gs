/**
 * Gatilhos instaláveis: edição (integra na hora) e tempo (integra o que entrou por fora da
 * interface, como linhas escritas pela API, que não disparam o gatilho de edição).
 */

function ativarSincronizacaoAutomatica() {
  desativarSincronizacaoAutomatica();
  const planilha = SpreadsheetApp.getActive();
  ScriptApp.newTrigger('aoEditar').forSpreadsheet(planilha).onEdit().create();
  ScriptApp.newTrigger('sincronizarPendentesAgendado')
    .timeBased()
    .everyMinutes(CONFIG.intervaloGatilhoMinutos)
    .create();
}

function desativarSincronizacaoAutomatica() {
  removerGatilhos_('aoEditar');
  removerGatilhos_('sincronizarPendentesAgendado');
}

/** Versão do gatilho de tempo: não abre janela (não há interface quando roda sozinho). */
function sincronizarPendentesAgendado() {
  const r = sincronizarPendentes();
  if (r.erros.length) console.warn(r.erros.join('\n'));
}

function removerGatilhos_(nomeFuncao) {
  ScriptApp.getProjectTriggers()
    .filter((g) => g.getHandlerFunction() === nomeFuncao)
    .forEach((g) => ScriptApp.deleteTrigger(g));
}
