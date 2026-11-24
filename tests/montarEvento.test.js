/**
 * Testes das funções puras (datas, horários e montagem do evento), rodando no Node sem o
 * Google. Os arquivos .gs são carregados num contexto isolado com o fuso do Apps Script.
 *
 *   npm test
 */
process.env.TZ = 'America/Maceio';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctxGlobal = vm.createContext({ console });
for (const arquivo of ['Config.gs', 'Utils.gs', 'Sincronizacao.gs']) {
  const codigo = fs.readFileSync(path.join(__dirname, '..', 'src', arquivo), 'utf8');
  vm.runInContext(codigo, ctxGlobal, { filename: arquivo });
}
const { lerData, lerHorario, normalizar } = ctxGlobal;
const montarEvento = ctxGlobal.montarEvento_;

const col = {
  dataCadastro: 0, projeto: 1, evento: 2, dataInicio: 3, dataFim: 4, horarioInicio: 5,
  horarioFim: 6, local: 7, observacoes: 8, esforco: 9, integracao: 10, idEvento: 11, idAgenda: 12,
};
const ctx = { col, urlPlanilha: 'https://planilha' };
const linha = (campos) => {
  const v = new Array(13).fill('');
  Object.entries(campos).forEach(([k, val]) => { v[col[k]] = val; });
  return v;
};

test('normalizar tira acento e caixa', () => {
  assert.strictEqual(normalizar(' Não '), 'nao');
  assert.strictEqual(normalizar('Excluído'), 'excluido');
});

test('lerData aceita dd/mm/aaaa e rejeita datas impossíveis', () => {
  const d = lerData('25/11/2026');
  assert.deepStrictEqual([d.getFullYear(), d.getMonth(), d.getDate()], [2026, 10, 25]);
  assert.strictEqual(lerData('31/02/2026'), null);
  assert.strictEqual(lerData('2026-11-25'), null);
});

test('lerHorario aceita hh:mm e hh:mm:ss', () => {
  assert.deepStrictEqual({ ...lerHorario('7:45') }, { h: 7, min: 45 });
  assert.deepStrictEqual({ ...lerHorario('19:00:00') }, { h: 19, min: 0 });
  assert.strictEqual(lerHorario('25:00'), null);
});

test('evento com horário gera título SIGLA - EVENTO', () => {
  const d = montarEvento(ctx, linha({
    projeto: 'ufal', evento: 'APRESENTAÇÃO AB2 PW1', dataInicio: '25/11/2026',
    horarioInicio: '19:00', horarioFim: '21:30', esforco: 'Alto', observacoes: 'Levar notebook',
  }));
  assert.strictEqual(d.titulo, 'UFAL - APRESENTAÇÃO AB2 PW1');
  assert.strictEqual(d.diaInteiro, false);
  assert.strictEqual(d.inicio.getHours(), 19);
  assert.strictEqual(d.fim.getHours(), 21);
  assert.strictEqual(d.fim.getMinutes(), 30);
  assert.match(d.descricao, /Levar notebook\n\nEsforço: Alto/);
});

test('sem horário vira dia inteiro com fim exclusivo', () => {
  const d = montarEvento(ctx, linha({
    projeto: 'TLC', evento: 'CURSO CORURIPE', dataInicio: '14/01/2027', dataFim: '17/01/2027',
  }));
  assert.strictEqual(d.diaInteiro, true);
  assert.strictEqual(d.fim.getDate(), 18);
});

test('fim antes do início no mesmo dia passa para o dia seguinte', () => {
  const d = montarEvento(ctx, linha({
    projeto: 'TLC', evento: 'VIGÍLIA', dataInicio: '12/12/2026', horarioInicio: '22:00', horarioFim: '02:00',
  }));
  assert.strictEqual(d.fim.getDate(), 13);
  assert.strictEqual(d.fim.getHours(), 2);
});

test('sem horário de fim usa a duração padrão', () => {
  const d = montarEvento(ctx, linha({
    projeto: 'NTI', evento: 'REUNIÃO', dataInicio: '25/11/2026', horarioInicio: '10:00',
  }));
  assert.strictEqual(d.fim.getHours(), 11);
});

test('campos obrigatórios e datas inválidas viram erro legível', () => {
  assert.throws(() => montarEvento(ctx, linha({ projeto: 'UFAL', dataInicio: '25/11/2026' })), /Evento/);
  assert.throws(() => montarEvento(ctx, linha({
    projeto: 'UFAL', evento: 'X', dataInicio: '25/11/2026', dataFim: '20/11/2026',
  })), /anterior/);
});
