/**
 * Funções auxiliares: cabeçalhos, normalização de texto, datas e horários.
 */

/** Minúsculas, sem acento e sem espaços extras. "Integração " -> "integracao". */
function normalizar(texto) {
  return String(texto == null ? '' : texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function vazio(valor) {
  return String(valor == null ? '' : valor).trim() === '';
}

/** Devolve { chave: índice da coluna (0-based) } a partir da linha de cabeçalho. */
function mapearColunas(cabecalho, colunas) {
  const nomes = cabecalho.map(normalizar);
  const mapa = {};
  const faltando = [];
  Object.keys(colunas).forEach((chave) => {
    const indice = nomes.indexOf(normalizar(colunas[chave]));
    if (indice === -1) faltando.push(colunas[chave]);
    mapa[chave] = indice;
  });
  if (faltando.length) {
    throw new Error(`Colunas não encontradas na linha ${CONFIG.linhaCabecalho}: ${faltando.join(', ')}`);
  }
  return mapa;
}

/** "dd/mm/aaaa" -> Date à meia-noite no fuso do script. Lê o texto exibido na célula. */
function lerData(texto) {
  const m = String(texto).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return null;
  let ano = Number(m[3]);
  if (ano < 100) ano += 2000;
  const data = new Date(ano, Number(m[2]) - 1, Number(m[1]));
  if (data.getDate() !== Number(m[1]) || data.getMonth() !== Number(m[2]) - 1) return null;
  return data;
}

/** "hh:mm" ou "hh:mm:ss" -> { h, min }. */
function lerHorario(texto) {
  const m = String(texto).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return { h, min };
}

function comHorario(data, horario) {
  const d = new Date(data.getTime());
  d.setHours(horario.h, horario.min, 0, 0);
  return d;
}

function somarDias(data, dias) {
  const d = new Date(data.getTime());
  d.setDate(d.getDate() + dias);
  return d;
}

function lerNumero(texto) {
  const n = Number(String(texto).trim().replace(',', '.'));
  return isNaN(n) ? null : n;
}
