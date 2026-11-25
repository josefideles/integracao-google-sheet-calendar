/**
 * Agendamento de transportes da UFAL Penedo -> Google Agenda.
 *
 * As colunas são localizadas pelo NOME do cabeçalho (sem diferenciar acento nem maiúscula).
 * Reordenar colunas não quebra o script; renomear um cabeçalho exige ajustar aqui.
 */
const CONFIG = {
  aba: 'Agendamentos',

  /** Linha do cabeçalho da tabela. As linhas acima (título e instrução) são ignoradas. */
  linhaCabecalho: 4,

  colunas: {
    data: 'Data',
    requisicao: 'Nº da requisição de transporte',
    requisitante: 'Requisitante',
    veiculo: 'Veículo',
    passageiros: 'Nº de passageiros',
    lotacao: 'Lotação máxima',
    vagas: 'Vagas disponíveis',
    destino: 'Destino',
    saida: 'Horário de saída',
    retorno: 'Horário de retorno',
    motorista: 'Motorista',
    observacoes: 'Observações',
    integracao: 'Integração',
    idEvento: 'IdEvento',
  },

  /** Todos os campos são obrigatórios, exceto Observações e as colunas de controle. */
  obrigatorios: [
    'data', 'requisicao', 'requisitante', 'veiculo', 'passageiros', 'lotacao', 'vagas',
    'destino', 'saida', 'retorno', 'motorista',
  ],

  /** Valores da coluna Integração. Vazia = ainda não foi para a agenda. */
  status: {
    integrado: 'Sim',
    atualizar: 'Atualizar',
    cancelar: 'Cancelar',
    cancelado: 'Cancelado',
  },

  /** Nome da agenda criada pelo menu, se nenhuma agenda existente for informada. */
  nomeAgenda: 'Transportes UFAL Penedo',
  corAgenda: '#0B8043',

  tempoMaximoExecucaoMs: 4.5 * 60 * 1000,
};
