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

  /**
   * Colunas fora da agenda: editar uma delas numa linha já enviada não marca "Atualizar".
   * Não são obrigatórias; se não existirem na planilha, nada muda.
   */
  ignorarNaEdicao: ['Avaliação', 'IdAvaliacao'],

  /** Todos os campos são obrigatórios, exceto Observações e as colunas de controle. */
  obrigatorios: [
    'data', 'requisicao', 'requisitante', 'veiculo', 'passageiros', 'lotacao', 'vagas',
    'destino', 'saida', 'retorno', 'motorista',
  ],

  /**
   * Formulário de avaliação vinculado à planilha. `perguntas`: título de cada pergunta que o link
   * da agenda preenche, com as mesmas chaves de `colunas`. `listas`: cabeçalho (linha 1 da aba
   * Listas) de onde saem as opções de Veículo e Motorista.
   */
  avaliacao: {
    perguntas: {
      requisicao: 'Nº da requisição de transporte',
      data: 'Data da viagem',
      destino: 'Destino',
      motorista: 'Motorista',
      veiculo: 'Veículo',
      requisitante: 'Nome do requisitante',
    },
    abaListas: 'Listas',
    listas: {
      veiculo: 'Veículo',
      motorista: 'Motoristas',
    },
  },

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
