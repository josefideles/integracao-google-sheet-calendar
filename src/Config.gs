/**
 * Configuração da integração Planilha -> Google Agenda.
 *
 * As colunas são localizadas pelo NOME do cabeçalho, não pela posição. Dá para reordenar
 * colunas na planilha sem mexer no código; renomear um cabeçalho exige ajustar aqui.
 */
const CONFIG = {
  /** Aba com um evento por linha. */
  abaEventos: 'Eventos',

  /** Aba com os projetos (uma agenda por projeto) e as listas suspensas. */
  abaListas: 'Listas',

  /** Cabeçalhos da aba de eventos. */
  colunas: {
    dataCadastro: 'DataCadastro',
    projeto: 'Projeto',
    evento: 'Evento',
    dataInicio: 'DataInicio',
    dataFim: 'DataFim',
    horarioInicio: 'HorarioInicio',
    horarioFim: 'HorarioFim',
    local: 'Local',
    observacoes: 'Observacoes',
    esforco: 'Esforco',
    integracao: 'Integracao',
    idEvento: 'IdEvento',
    idAgenda: 'IdAgenda',
  },

  /** Cabeçalhos da tabela de projetos na aba de listas. */
  colunasProjetos: {
    sigla: 'Sigla',
    descricao: 'Projeto',
    nomeAgenda: 'NomeAgenda',
    corHex: 'CorHex',
    idAgenda: 'IdAgenda',
  },

  /** Campos sem os quais a linha não vira evento. */
  obrigatorios: ['projeto', 'evento', 'dataInicio'],

  /**
   * Campos que, preenchidos junto com os obrigatórios, fazem a linha ser integrada sozinha ao
   * ser editada. Sem horário a linha pode ser um evento de dia inteiro; nesse caso ela só vai
   * para a agenda quando a coluna Integracao recebe "Não" (pendente) ou pelo menu.
   */
  completaParaAutomatico: ['horarioInicio', 'horarioFim'],

  /** Valores da coluna Integracao. */
  status: {
    pendente: 'Não',
    integrado: 'Sim',
    atualizar: 'Atualizar',
    excluir: 'Excluir',
    excluido: 'Excluído',
  },

  /** Duração usada quando há horário de início e não há horário de fim. */
  duracaoPadraoMinutos: 60,

  /** Intervalo do gatilho que integra as linhas pendentes (minutos: 1, 5, 10, 15 ou 30). */
  intervaloGatilhoMinutos: 30,

  /** Para antes do limite de 6 minutos de execução do Apps Script. */
  tempoMaximoExecucaoMs: 4.5 * 60 * 1000,

  /** Backup da agenda principal. */
  backup: {
    nomeAgenda: 'Backup - agenda principal',
    cor: '#9E9E9E',
    inicio: '2024-01-01',
    fim: '2027-12-31',
  },
};
