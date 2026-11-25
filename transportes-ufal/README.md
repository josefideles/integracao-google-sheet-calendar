# Transportes UFAL Penedo: planilha de agendamentos → Google Agenda

Versão da integração para a planilha `AGENDAMENTO - TRANSPORTES - UFAL PENEDO`. Cada linha da
aba `Agendamentos` vira um evento numa agenda compartilhada. O envio é manual, pelo menu
**Transportes > Enviar para a agenda**. Não há backup nem gatilho de tempo.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `src/Config.gs` | Nome da aba, linha do cabeçalho (4), nomes das colunas, campos obrigatórios, nome da agenda |
| `src/Utils.gs` | Normalização de texto, leitura de datas e horários |
| `src/Transportes.gs` | Envio para a agenda, marcação automática de "Atualizar" ao editar, configuração da agenda |
| `src/Menu.gs` | Menu "Transportes" e a janela "Como usar" |
| `src/appsscript.json` | Fuso (America/Maceio) e permissões |

## Colunas esperadas (linha 4, em qualquer ordem)

`Data`, `Nº da requisição de transporte`, `Requisitante`, `Veículo`, `Nº de passageiros`,
`Lotação máxima`, `Vagas disponíveis`, `Destino`, `Horário de saída`, `Horário de retorno`,
`Motorista`, `Observações`, `Integração`, `IdEvento`.

Acento, maiúsculas e espaços extras não importam. Grafia diferente (ex.: "Nº passageiros") faz o
script parar com a mensagem "Colunas não encontradas", dizendo qual falta.

## Regras

- Obrigatórios: todos, exceto `Observações`. Linha incompleta não é enviada e ganha uma nota na
  célula `Integração` dizendo o que falta.
- Vagas disponíveis negativas (lotação excedida) bloqueiam o envio da linha.
- Retorno igual ou antes da saída = volta no dia seguinte. Viagem de mais de um dia não cabe numa
  linha só (há uma única coluna `Data`).
- Título: `VEÍCULO - DESTINO (REQUISITANTE)`. Local: destino. Descrição: requisição, requisitante,
  motorista, passageiros e vagas, observações e link da planilha.
- Editar uma linha já enviada marca `Atualizar` sozinho (gatilho simples, sem autorização); o
  próximo envio atualiza o evento. `Cancelar` apaga o evento no próximo envio.

## Quem é dono do quê

- O script fica **dentro da planilha**: vai junto com ela e o dono da planilha manda nele.
- O código roda **com a conta de quem clica no menu**. Por isso o script não usa a "agenda padrão"
  de ninguém: ele usa a agenda cujo ID está salvo na planilha (menu Configurar agenda).
- A agenda é de quem roda **Configurar agenda** deixando o campo em branco. Esse passo deve ser
  feito pelo dono definitivo (o setor de transportes), não pelo bolsista.
- Quem clica em **Enviar para a agenda** precisa ter permissão "Fazer alterações nos eventos" na
  agenda. Quem só consulta precisa de "Ver todos os detalhes do evento".
