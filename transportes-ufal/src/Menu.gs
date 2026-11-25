/**
 * Menu "Transportes" na barra da planilha (aparece depois de "Ajuda").
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Transportes')
    .addItem('Enviar para a agenda', 'enviarParaAgenda')
    .addSeparator()
    .addSubMenu(
      SpreadsheetApp.getUi()
        .createMenu('Configurar')
        .addItem('Configurar agenda', 'configurarAgenda')
        .addItem('Ver agenda configurada', 'mostrarAgenda')
        .addSeparator()
        .addItem('Preparar planilha (colunas, fórmulas e listas)', 'prepararPlanilha')
    )
    .addItem('Como usar', 'mostrarAjuda')
    .addToUi();
}

function mostrarAjuda() {
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;font-size:13px;line-height:1.5">' +
    '<p><b>Cada linha da aba Agendamentos vira um evento</b> na agenda de transportes, com o título ' +
    '"VEÍCULO - DESTINO (REQUISITANTE)".</p>' +
    '<p><b>Para enviar:</b> preencha todos os campos (Observações é opcional) e clique em ' +
    'Transportes &gt; Enviar para a agenda.</p>' +
    '<p><b>Coluna Integração:</b><br>' +
    'vazia = ainda não está na agenda<br>' +
    'Sim = já está na agenda<br>' +
    'Atualizar = a linha mudou depois do envio (marcado sozinho); clique em Enviar<br>' +
    'Cancelar = escolha esta opção e clique em Enviar para apagar o evento da agenda</p>' +
    '<p>Retorno antes do horário de saída é entendido como volta no dia seguinte.</p>' +
    '<p>Se uma linha não for enviada, passe o mouse na célula Integração: a nota diz o motivo.</p>' +
    '<p><b>Não edite a coluna IdEvento.</b> Ela liga a linha ao evento.</p></div>'
  ).setWidth(440).setHeight(380);
  SpreadsheetApp.getUi().showModalDialog(html, 'Como usar');
}
