/**
 * Testes da versão de transportes (transportes-ufal/src), sem o Google.
 */
process.env.TZ = 'America/Maceio';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// FormApp falso: só os tipos de pergunta, usados por respostaDoItem_ e definirOpcoes_.
const FormApp = { ItemType: { TEXT: 'TEXT', PARAGRAPH_TEXT: 'PARAGRAPH_TEXT', DATE: 'DATE',
  MULTIPLE_CHOICE: 'MULTIPLE_CHOICE', LIST: 'LIST', CHECKBOX: 'CHECKBOX', SCALE: 'SCALE' } };
const ctx = vm.createContext({ console, FormApp });
for (const arquivo of ['Config.gs', 'Utils.gs', 'Transportes.gs', 'Preparacao.gs', 'Avaliacao.gs']) {
  const codigo = fs.readFileSync(path.join(__dirname, '..', 'transportes-ufal', 'src', arquivo), 'utf8');
  vm.runInContext(codigo, ctx, { filename: arquivo });
}
// `const` de topo não vira propriedade do contexto; expõe para o teste.
vm.runInContext('this.CONFIG = CONFIG;', ctx);

// Ordem de colunas que a planilha terá depois dos ajustes pedidos pelo setor.
const cabecalho = [
  'Data', 'Nº da requisição de transporte', 'Requisitante', 'Veículo', 'Nº de passageiros',
  'Lotação máxima', 'Vagas disponíveis', 'Destino', 'Horário de saída', 'Horário de retorno',
  'Motorista', 'Observações', 'Integração', 'IdEvento',
];
const col = ctx.mapearColunas(cabecalho, ctx.CONFIG.colunas);
const linha = (campos) => {
  const v = new Array(cabecalho.length).fill('');
  Object.entries(campos).forEach(([k, val]) => { v[col[k]] = val; });
  return v;
};
const completa = {
  data: '26/11/2026', requisicao: '2681/2026', requisitante: 'ADALBERTO',
  veiculo: 'MERCEDES-BENZ/SPRINTER', passageiros: '10', lotacao: '15', vagas: '5',
  destino: 'Maceió', saida: '06:00', retorno: '18:30', motorista: 'DANIEL LISBOA DOS SANTOS',
};

test('acha as colunas pelo nome, com acento, caixa ou espaço diferentes', () => {
  const m = ctx.mapearColunas(cabecalho.map((c) => ` ${c.toUpperCase()} `), ctx.CONFIG.colunas);
  assert.strictEqual(m.motorista, 10);
  assert.throws(() => ctx.mapearColunas(cabecalho.slice(0, 5), ctx.CONFIG.colunas), /Destino/);
});

test('linha completa vira evento com título, horários e descrição', () => {
  const d = ctx.montarEvento_(col, linha(completa));
  assert.strictEqual(d.titulo, 'Maceió/ADALBERTO');
  assert.strictEqual(d.inicio.getHours(), 6);
  assert.strictEqual(d.fim.getHours(), 18);
  assert.strictEqual(d.fim.getDate(), 26);
  assert.match(d.descricao, /Requisição: 2681\/2026/);
  assert.match(d.descricao, /Local: Maceió/);
  assert.match(d.descricao, /Veículo: MERCEDES-BENZ\/SPRINTER/);
  assert.match(d.descricao, /Motorista: DANIEL LISBOA DOS SANTOS/);
  assert.match(d.descricao, /Passageiros: 10 de 15 \(vagas disponíveis: 5\)/);
  assert.doesNotMatch(d.descricao, /Observações/);
  assert.doesNotMatch(d.descricao, /https?:|Planilha de agendamentos/);
});

test('retorno antes da saída termina no dia seguinte', () => {
  const d = ctx.montarEvento_(col, linha({ ...completa, saida: '20:00', retorno: '02:00' }));
  assert.strictEqual(d.fim.getDate(), 27);
});

test('observações são opcionais e vão para a descrição', () => {
  const d = ctx.montarEvento_(col, linha({ ...completa, observacoes: 'Levar crachás' }));
  assert.match(d.descricao, /Observações: Levar crachás/);
});

test('falta de campo obrigatório lista o que falta', () => {
  assert.throws(() => ctx.montarEvento_(col, linha({ ...completa, motorista: '' })), /Motorista/);
});

test('lotação excedida não vai para a agenda', () => {
  assert.throws(
    () => ctx.montarEvento_(col, linha({ ...completa, passageiros: '18', vagas: '-3' })),
    /lotação excedida/
  );
});

test('veículo sem lotação cadastrada (vagas vazias) não vai para a agenda', () => {
  assert.throws(
    () => ctx.montarEvento_(col, linha({ ...completa, veiculo: 'FIAT MOBI', lotacao: '', vagas: '' })),
    /Lotação máxima, Vagas disponíveis/
  );
});

test('separador de argumentos segue o local da planilha', () => {
  assert.strictEqual(ctx.separadorArgumentos_('pt_BR'), ';');
  assert.strictEqual(ctx.separadorArgumentos_('es_ES'), ';');
  assert.strictEqual(ctx.separadorArgumentos_('en_US'), ',');
  assert.strictEqual(ctx.separadorArgumentos_('en'), ',');
});

test('número da coluna vira letra', () => {
  assert.strictEqual(ctx.colunaParaLetra_(1), 'A');
  assert.strictEqual(ctx.colunaParaLetra_(14), 'N');
  assert.strictEqual(ctx.colunaParaLetra_(27), 'AA');
});

test('título usa destino e requisitante como estão na célula', () => {
  const d = ctx.montarEvento_(col, linha({ ...completa, destino: ' Arapiraca (Campus) ', requisitante: 'MARIA S.' }));
  assert.strictEqual(d.titulo, 'Arapiraca (Campus)/MARIA S.');
});

test('editar Avaliação numa linha enviada não marca Atualizar; editar Destino marca', () => {
  const cab = [...cabecalho, 'Avaliação'];
  const rodar = (colunaEditada) => {
    const status = [['Sim']];
    let gravado = null;
    const aba = {
      getName: () => 'Agendamentos',
      getLastColumn: () => cab.length,
      // Linha 4 = cabeçalho; as outras = célula Integração da linha editada.
      getRange: (l) => (l === 4
        ? { getDisplayValues: () => [cab] }
        : { getValues: () => status, setValues: (v) => { gravado = v; } }),
    };
    ctx.onEdit({ range: {
      getSheet: () => aba, getRow: () => 5, getLastRow: () => 5,
      getColumn: () => cab.indexOf(colunaEditada) + 1, getNumColumns: () => 1,
    } });
    return gravado;
  };
  assert.strictEqual(rodar('Avaliação'), null);
  assert.deepStrictEqual(rodar('Destino'), [['Atualizar']]);
});

// ---------------------------------------------------------------------------------------------
// Avaliação (formulário)

/** Pergunta falsa: guarda o que o script preencheu ou gravou. */
const pergunta = (titulo, tipo) => {
  const item = { titulo, tipo, opcoes: null, getTitle: () => titulo, getType: () => tipo };
  const comResposta = { createResponse: (valor) => ({ titulo, valor }), setChoiceValues: (o) => { item.opcoes = o; } };
  ['asTextItem', 'asParagraphTextItem', 'asDateItem', 'asMultipleChoiceItem', 'asListItem', 'asCheckboxItem']
    .forEach((m) => { item[m] = () => comResposta; });
  return item;
};
const perguntasDoFormulario = () => [
  pergunta('Nº da requisição de transporte', 'TEXT'), pergunta('Data da viagem', 'DATE'),
  pergunta('Destino', 'TEXT'), pergunta('Motorista', 'MULTIPLE_CHOICE'),
  pergunta('Veículo', 'MULTIPLE_CHOICE'), pergunta('Nome do requisitante', 'TEXT'),
  pergunta('Nome do avaliador', 'TEXT'), pergunta('Cordialidade e atendimento do motorista', 'MULTIPLE_CHOICE'),
];

test('acha as perguntas pelo título, sem diferenciar acento nem maiúscula', () => {
  const itens = ctx.indexarPerguntas_(perguntasDoFormulario(), ctx.CONFIG.avaliacao.perguntas);
  assert.deepStrictEqual(Object.keys(itens).sort(),
    ['data', 'destino', 'motorista', 'requisicao', 'requisitante', 'veiculo']);
  const renomeada = perguntasDoFormulario().filter((i) => i.getTitle() !== 'Destino');
  assert.throws(() => ctx.indexarPerguntas_(renomeada, ctx.CONFIG.avaliacao.perguntas), /Destino/);
});

test('link pré-preenche os dados da viagem e deixa o avaliador em branco', () => {
  const preenchido = [];
  const resposta = {
    withItemResponse: (r) => { preenchido.push(r); return resposta; },
    toPrefilledUrl: () => 'https://docs.google.com/forms/d/e/x/viewform?usp=pp_url',
  };
  const avaliacao = {
    form: { createResponse: () => resposta },
    itens: ctx.indexarPerguntas_(perguntasDoFormulario(), ctx.CONFIG.avaliacao.perguntas),
  };
  const v = linha(completa);
  const data = ctx.lerData(completa.data);
  const url = ctx.linkAvaliacao_(avaliacao, ctx.valoresDaLinha_(col, v), data);
  assert.match(url, /viewform\?usp=pp_url/);
  const porTitulo = Object.fromEntries(preenchido.map((r) => [r.titulo, r.valor]));
  assert.strictEqual(porTitulo['Nº da requisição de transporte'], '2681/2026');
  assert.strictEqual(porTitulo['Data da viagem'], data);
  assert.strictEqual(porTitulo['Motorista'], 'DANIEL LISBOA DOS SANTOS');
  assert.strictEqual(porTitulo['Veículo'], 'MERCEDES-BENZ/SPRINTER');
  assert.strictEqual(porTitulo['Nome do requisitante'], 'ADALBERTO');
  assert.ok(!('Nome do avaliador' in porTitulo));
});

test('pergunta de tipo não suportado dá erro legível', () => {
  assert.throws(() => ctx.respostaDoItem_(pergunta('Destino', 'SCALE'), 'x'), /tipo que o script não preenche/);
});

test('link vai para o fim da descrição', () => {
  const d = ctx.comLinkAvaliacao_('Requisição: 1', 'https://f');
  assert.strictEqual(d, 'Requisição: 1\n\nAvaliar a viagem (depois do retorno): https://f');
});

test('opções saem da aba Listas sem vazias nem repetidas', () => {
  const valores = [
    ['Veículo', 'Placa', 'Tipo', '', '', 'Motoristas'],
    ['MITSUBISHI/L200 TRITON', 'ORD', 'Utilitário', '4', '', 'JOSE ANTONIO DE SOUZA'],
    ['FIAT MOBI', '', 'Utilitário', '4', '', ' jose antonio de souza '],
    ['', '', '', '', '', 'DANIEL LISBOA DOS SANTOS'],
    ['FIAT MOBI', '', '', '', '', ''],
  ];
  const o = ctx.extrairOpcoes_(valores, ctx.CONFIG.avaliacao.listas);
  assert.deepStrictEqual([...o.veiculo], ['MITSUBISHI/L200 TRITON', 'FIAT MOBI']);
  assert.deepStrictEqual([...o.motorista], ['JOSE ANTONIO DE SOUZA', 'DANIEL LISBOA DOS SANTOS']);
  assert.throws(() => ctx.extrairOpcoes_([['Veículo'], ['X']], ctx.CONFIG.avaliacao.listas), /Motoristas/);
});

test('opções são gravadas na pergunta; tipo errado dá erro', () => {
  const item = pergunta('Motorista', 'MULTIPLE_CHOICE');
  ctx.definirOpcoes_(item, ['A', 'B']);
  assert.deepStrictEqual(item.opcoes, ['A', 'B']);
  assert.throws(() => ctx.definirOpcoes_(pergunta('Motorista', 'TEXT'), ['A']), /não é de múltipla escolha/);
});
