/**
 * Funções auxiliares: leitura de cabeçalhos, normalização de texto e conversão de datas.
 */

/** Minúsculas, sem acento e sem espaços nas pontas. "Não " -> "nao". */
function normalizar(texto) {
  return String(texto == null ? '' : texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Lê a linha de cabeçalho e devolve { chave: índiceDaColuna (0-based) } para cada chave de
 * `colunas`. Lança erro se algum cabeçalho não existir.
 */
function mapearColunas(aba, colunas) {
  const cabecalho = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(normalizar);
  const mapa = {};
  const faltando = [];
  Object.keys(colunas).forEach((chave) => {
    const indice = cabecalho.indexOf(normalizar(colunas[chave]));
    if (indice === -1) faltando.push(colunas[chave]);
    mapa[chave] = indice;
  });
  if (faltando.length) {
    throw new Error(`Aba "${aba.getName()}" sem as colunas: ${faltando.join(', ')}`);
  }
  return mapa;
}

/**
 * Converte "dd/MM/yyyy" em Date local (meia-noite no fuso do script).
 * Usa o texto exibido na célula, e não o valor bruto, para não depender do formato da coluna.
 */
function lerData(texto) {
  const m = String(texto).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return null;
  let ano = Number(m[3]);
  if (ano < 100) ano += 2000;
  const data = new Date(ano, Number(m[2]) - 1, Number(m[1]));
  // Rejeita datas impossíveis como 31/02.
  if (data.getDate() !== Number(m[1]) || data.getMonth() !== Number(m[2]) - 1) return null;
  return data;
}

/**
 * Converte "HH:mm" (ou "HH:mm:ss") em { h, min }.
 * Lê o texto exibido porque horários lidos como Date em Apps Script carregam a data base de
 * 1899, cujo fuso histórico desloca alguns minutos.
 */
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

function vazio(valor) {
  return String(valor == null ? '' : valor).trim() === '';
}
