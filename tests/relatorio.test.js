/**
 * Testes da aba Relatório (transportes-ufal/src/Relatorio.gs), sem o Google: conferem o plano de
 * células e fórmulas que o script grava.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({ console });
for (const arquivo of ['Config.gs', 'Utils.gs', 'Preparacao.gs', 'Relatorio.gs']) {
  const codigo = fs.readFileSync(path.join(__dirname, '..', 'transportes-ufal', 'src', arquivo), 'utf8');
  vm.runInContext(codigo, ctx, { filename: arquivo });
}
vm.runInContext('this.CONFIG = CONFIG; this.REL = REL; this.REL_ACENTOS = REL_ACENTOS;', ctx);

// Cabeçalhos reais das duas abas (17/12/2026).
const cabAg = ['Data', 'Nº da requisição de transporte', 'Requisitante', 'Veículo', 'Nº de passageiros',
  'Lotação máxima', 'Vagas disponíveis', 'Destino', 'Horário de saída', 'Horário de retorno', 'Motorista',
  'Observações', 'Avaliação', 'Integração', 'IdEvento'];
const cabRs = ['Carimbo de data/hora', 'Endereço de e-mail', 'Nº da requisição de transporte',
  'Data da viagem', 'Destino', 'Motorista', 'Veículo', 'Nome do requisitante', 'Nome do avaliador',
  'Cargo / Vínculo', 'Cordialidade e atendimento do motorista', 'Respeito às leis de trânsito',
  'Atenção ao volante', 'Prudência e segurança na condução',
  'Limpeza e higienização interna e externa do veículo', 'Conforto do veículo',
  'Funcionamento do ar-condicionado',
  'Estado aparente de conservação e segurança mecânica (pneus, freios, ruídos)',
  'Relatos de problemas mecânicos, ocorrências ou sugestões', 'Status da Requisição'];

const plano = () => ctx.planoRelatorio_({
  ag: ctx.letrasDe_(ctx.mapearColunas(cabAg, ctx.CONFIG.colunas)),
  rs: ctx.letrasDe_(ctx.mapearRespostas_(cabRs)),
  abaAg: 'Agendamentos', abaRs: 'Respostas Avaliacao', linhaCabecalho: 4,
  criterios: ctx.CONFIG.relatorio.criteriosMotorista.concat(ctx.CONFIG.relatorio.criteriosVeiculo),
  navegacao: [{ nome: 'Agendamentos', gid: 849671039 }, { nome: 'Respostas Avaliacao', gid: 1105277214 },
    { nome: 'Listas', gid: 1 }, { nome: 'ComoUsar', gid: 2 }],
});
const celulas = () => Object.fromEntries(plano());

/** Tira o texto entre aspas, para olhar só a estrutura da fórmula. */
const semTexto = (f) => f.replace(/"[^"]*"/g, '""');

test('acha as colunas da aba de respostas; critério renomeado dá erro legível', () => {
  const m = ctx.mapearRespostas_(cabRs);
  assert.strictEqual(m.crit0, 10);  // K
  assert.strictEqual(m.crit7, 17);  // R
  assert.strictEqual(m.relato, 18); // S
  const renomeado = cabRs.map((c) => (c === 'Conforto do veículo' ? 'Conforto' : c));
  assert.throws(() => ctx.mapearRespostas_(renomeado), /Conforto do veículo.*CONFIG\.relatorio/);
});

test('nenhuma célula é escrita duas vezes', () => {
  const vistos = new Set();
  plano().forEach(([a1]) => {
    assert.ok(!vistos.has(a1), `célula repetida: ${a1}`);
    vistos.add(a1);
  });
});

test('fórmulas com parênteses e aspas fechados', () => {
  plano().filter(([, v]) => String(v).startsWith('=')).forEach(([a1, f]) => {
    assert.strictEqual((f.match(/"/g) || []).length % 2, 0, `aspas em ${a1}`);
    let nivel = 0;
    for (const c of semTexto(f)) {
      if (c === '(') nivel++;
      if (c === ')') nivel--;
      assert.ok(nivel >= 0, `parêntese fechado antes de abrir em ${a1}`);
    }
    assert.strictEqual(nivel, 0, `parênteses em ${a1}`);
  });
});

test('separador: ";" em pt_BR, "," em inglês, sem mexer no texto entre aspas', () => {
  const f = '=QUERY(A:B;"select A, count(B) group by A";0)';
  assert.strictEqual(ctx.formulaLocal_(f, ';'), f);
  assert.strictEqual(ctx.formulaLocal_(f, ','), '=QUERY(A:B,"select A, count(B) group by A",0)');
  plano().filter(([, v]) => String(v).startsWith('=')).forEach(([a1, f]) => {
    assert.ok(!semTexto(ctx.formulaLocal_(f, ',')).includes(';'), `";" sobrando em ${a1}`);
    assert.ok(!semTexto(f).includes(','), `"," fora de aspas em ${a1} (quebraria em pt_BR)`);
  });
});

test('destino e requisitante agrupados sem acento, maiúscula nem espaço sobrando', () => {
  // Mesmas trocas da fórmula, aplicadas em JS. TRIM do Sheets também junta espaços repetidos.
  const comoNaFormula = (t) => {
    let s = String(t).toLowerCase();
    ctx.REL_ACENTOS.forEach(([de, para]) => { s = s.replace(new RegExp(de, 'g'), para); });
    return s.trim().replace(/ +/g, ' ').toUpperCase();
  };
  assert.strictEqual(comoNaFormula('  Maceió '), 'MACEIO');
  assert.strictEqual(comoNaFormula('MACEIO'), 'MACEIO');
  assert.strictEqual(comoNaFormula('São  Miguel dos Campos'), 'SAO MIGUEL DOS CAMPOS');
  assert.strictEqual(comoNaFormula('Igreja Nova (Coruripe)'), 'IGREJA NOVA (CORURIPE)');
  assert.strictEqual(comoNaFormula('Açúcar'), 'ACUCAR');
  const f = ctx.formulaSemAcento_('X:X');
  ctx.REL_ACENTOS.forEach(([de]) => assert.ok(f.includes(`"${de}"`)));
  assert.match(f, /^UPPER\(TRIM\(/);
});

test('nota aceita número (escala linear) e texto que começa pelo número', () => {
  const f = ctx.formulaNota_('K:K');
  const regex = new RegExp(f.match(/"(\^[^"]+)"/)[1]);
  const nota = (v) => { const m = String(v).match(regex); return m ? Number(m[1]) : ''; };
  assert.strictEqual(nota('4 – Bom'), 4);
  assert.strictEqual(nota(5), 5);
  assert.strictEqual(nota(' 3 - Regular'), 3);
  assert.strictEqual(nota(''), '');
  assert.strictEqual(nota('Excelente'), '');
});

test('base de agendamentos usa as colunas certas e todos os filtros, menos cargo', () => {
  const f = celulas().AI11;
  assert.match(f, /TRIM\('Agendamentos'!\$K:\$K\)/);   // Motorista
  assert.match(f, /'Agendamentos'!\$A:\$A/);            // Data
  assert.match(f, /linha>4/);
  ['$B$7', '$E$7', '$H$7', '$K$7', '$R$7', '$U$7'].forEach((c) => assert.ok(f.includes(c), c));
  assert.ok(!f.includes('$O$7'), 'cargo não filtra agendamentos');
});

test('base de avaliações: só requisição encontrada, filtros incluindo cargo, 8 notas K a R', () => {
  const f = celulas().AS11;
  assert.match(f, /achou;ISNUMBER\(MATCH\(req;TRIM\('Agendamentos'!\$B:\$B\);0\)\)/);
  assert.match(f, /linha>1;LEN\(req\)>0;achou;/);
  ['$B$7', '$E$7', '$H$7', '$K$7', '$O$7', '$R$7', '$U$7'].forEach((c) => assert.ok(f.includes(c), c));
  ['K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'].forEach((c) =>
    assert.ok(f.includes(`TO_TEXT('Respostas Avaliacao'!$${c}:$${c})`), `nota ${c}`));
});

test('filtros começam em Todos (datas vazias) e cada um tem rótulo', () => {
  const c = celulas();
  ['B7', 'E7', 'H7', 'K7', 'O7'].forEach((a1) => assert.strictEqual(c[a1], 'Todos'));
  ['R7', 'U7'].forEach((a1) => assert.strictEqual(c[a1], ''));
  ['B6', 'E6', 'H6', 'K6', 'O6', 'R6', 'U6', 'X6'].forEach((a1) => assert.ok(c[a1], a1));
});

test('critérios: 8 linhas com contagem de 1 a 5, mais votada e médias de motorista, veículo e geral', () => {
  const c = celulas();
  assert.strictEqual(c.O19, 'Cordialidade e atendimento do motorista');
  assert.strictEqual(c.O26, 'Estado aparente de conservação e segurança mecânica (pneus, freios, ruídos)');
  assert.match(c.T19, /COUNTIF\(\$BB\$11:\$BB;1\)/);
  assert.match(c.X26, /COUNTIF\(\$BI\$11:\$BI;5\)/);
  assert.match(c.Y19, /MATCH\(MAX\(T19:X19\);T19:X19;0\)&" · "&TEXT\(/);
  assert.strictEqual(c.O27, 'Média dos critérios do motorista');
  assert.match(c.S27, /AVERAGE\(\$BB\$11:\$BE\)/);
  assert.match(c.S28, /AVERAGE\(\$BF\$11:\$BI\)/);
  assert.match(c.T29, /SUM\(T19:T26\)/);
});

test('tabelas da esquerda: ranking pela base e nota do motorista só com critérios do motorista', () => {
  const c = celulas();
  assert.match(c.B19, /group by AK order by count\(AJ\) desc/);
  assert.match(c.B19, /;1;1\);""\)$/);
  assert.match(c.B26, /;8;1\);""\)$/);
  assert.match(c.K19, /FILTER\(\$BB\$11:\$BE;\$AV\$11:\$AV=\$B19\)/);
  assert.match(c.K30, /FILTER\(\$BF\$11:\$BI;\$AW\$11:\$AW=\$B30\)/);
  assert.match(c.B41, /group by AM/);
  assert.match(c.B54, /group by AN/);
});

test('requisições não encontradas: todas as respostas, sem filtro', () => {
  const c = celulas();
  assert.match(c.R15, /NOT\(ISNUMBER\(MATCH\(TRIM\('Respostas Avaliacao'!\$C:\$C\)/);
  assert.ok(!c.R15.includes('$B$7'));
  assert.match(c.O44, /;1;1\);""\)$/);
});

test('navegação aponta para as abas pelo gid', () => {
  const c = celulas();
  assert.strictEqual(c.O2, '=HYPERLINK("#gid=849671039";"Agendamentos")');
  assert.strictEqual(c.X2, '=HYPERLINK("#gid=2";"Como usar")');
});
