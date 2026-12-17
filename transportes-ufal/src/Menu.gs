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
        .addItem('Criar/recriar aba Relatório', 'criarRelatorio')
        .addItem('Atualizar opções do formulário (veículos e motoristas)', 'atualizarOpcoesFormulario')
    )
    .addItem('Como usar', 'mostrarAjuda')
    .addToUi();
}

function mostrarAjuda() {
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;font-size:13px;line-height:1.5">' +
    '<p><b>Cada linha da aba Agendamentos vira um evento</b> na agenda de transportes, com o título ' +
    '"DESTINO/REQUISITANTE". Requisição, veículo, motorista e vagas ficam na descrição do evento.</p>' +
    '<p><b>Para enviar:</b> preencha todos os campos (Observações é opcional) e clique em ' +
    'Transportes &gt; Enviar para a agenda.</p>' +
    '<p><b>Coluna Integração:</b><br>' +
    'vazia = ainda não está na agenda<br>' +
    'Sim = já está na agenda<br>' +
    'Atualizar = a linha mudou depois do envio (marcado sozinho); clique em Enviar<br>' +
    'Cancelar = escolha esta opção e clique em Enviar para apagar o evento da agenda</p>' +
    '<p><b>Avaliação:</b> a descrição de cada evento traz um link do formulário de avaliação com os ' +
    'dados da viagem já preenchidos. Mudou a lista de veículos ou motoristas na aba Listas? Use ' +
    'Transportes &gt; Configurar &gt; Atualizar opções do formulário.</p>' +
    '<p><b>Relatório:</b> a aba Relatório resume viagens e avaliações, com filtros na linha 7 ' +
    '(Todos = sem filtro; datas vazias = todo o período). Se a aba quebrar, use Transportes &gt; ' +
    'Configurar &gt; Criar/recriar aba Relatório.</p>' +
    '<p>Retorno antes do horário de saída é entendido como volta no dia seguinte.</p>' +
    '<p>Se uma linha não for enviada, passe o mouse na célula Integração: a nota diz o motivo.</p>' +
    '<p><b>Não edite a coluna IdEvento.</b> Ela liga a linha ao evento.</p>' +
    '<p style="margin-top:14px;font-size:11px;color:#888">Desenvolvido por José Gabriel Fideles Silva, ' +
    'bolsista do NTI, UFAL Campus Arapiraca - U. E. Penedo (2026). ' +
    '<a href="mailto:jose.fideles@arapiraca.ufal.br" style="color:#888">E-mail</a> · ' +
    '<a href="https://github.com/josefideles" target="_blank" style="color:#888">GitHub</a> · ' +
    '<a href="https://www.linkedin.com/in/jos%C3%A9-gabriel-fideles-silva-066a0a350/" target="_blank" ' +
    'style="color:#888">LinkedIn</a></p></div>'
  ).setWidth(440).setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(html, 'Como usar');
}
