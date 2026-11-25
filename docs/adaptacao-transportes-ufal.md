# Adaptação: agendamento de transportes da UFAL Penedo

> Implementada em [`transportes-ufal/`](../transportes-ufal/README.md) em 24/11/2026.

Planilha de origem: `AGENDAMENTO - TRANSPORTES - UFAL PENEDO.xlsx` (aba `Agendamentos` e aba
`Listas` com veículos, placas, tipos, lotação máxima e motoristas).

## Pedidos do setor de transportes

1. Campo **Vagas disponíveis**, automático: lotação máxima do veículo menos o nº de passageiros.
2. Coluna **Motorista** depois de **Horário de retorno**.
3. Ao preencher todos os campos, exceto **Observações**, o agendamento vira um evento numa agenda
   compartilhada com quem precisa consultar os transportes.

## O que muda em relação à versão pessoal

| Ponto | Versão pessoal | Transportes |
|---|---|---|
| Agenda | Uma por projeto | Uma só, compartilhada ("Transportes UFAL Penedo"); opcional: uma por veículo, para filtrar |
| Título | `SIGLA - EVENTO` | `VEÍCULO - DESTINO (REQUISITANTE)` |
| Obrigatórios | Projeto, evento, data | Todos, exceto Observações |
| Dia inteiro | Sem horário | Não existe: saída e retorno são obrigatórios |
| Retorno no dia seguinte | Fim antes do início passa para o dia seguinte | Mesma regra |
| Descrição | Observações e esforço | Nº da requisição, motorista, passageiros, vagas, placa e observações |

## Passos

1. **Converter o .xlsx em Planilha Google** (Arquivo > Salvar como Planilhas Google). Apps Script
   vinculado não funciona em arquivo Office.
2. Inserir `Vagas disponíveis` com fórmula sobre as colunas da linha, guardada contra linha vazia:
   `=IF(OR(F4="";G4="");"";G4-F4)`, ajustando às colunas finais.
3. Mover `Motorista` para depois de `Horário de retorno`.
4. Adicionar as colunas técnicas `Integracao`, `IdEvento` e `IdAgenda` no fim.
5. Trocar `CONFIG.colunas` pelos cabeçalhos da planilha de transportes e ajustar `montarEvento_`
   (título e descrição). O cabeçalho dessa planilha fica na linha 4: o script usa a constante `linhaCabecalho`.
6. Criar a agenda "Transportes UFAL Penedo" e compartilhar com as pessoas (Configurações da agenda >
   Compartilhar com pessoas específicas > "Ver todos os detalhes do evento").
7. Testar com dados de simulação antes de usar com dados reais.

## Riscos a combinar com o setor

- **Quem edita a planilha** dispara o gatilho com a própria conta? Não: gatilho instalável roda
  com a conta de quem o instalou. A agenda e o script devem ficar numa conta institucional, não
  na pessoal do bolsista, para não pararem quando a bolsa acabar.
- **Lotação estourada**: vagas negativas devem bloquear a integração ou só avisar? Decidir com o setor.
- **Conflito de veículo** (mesmo veículo em dois agendamentos que se sobrepõem): hoje nada impede.
