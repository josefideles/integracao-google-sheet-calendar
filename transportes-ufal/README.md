# Transportes UFAL Penedo: planilha de agendamentos → Google Agenda

Versão da integração para a planilha `AGENDAMENTO - TRANSPORTES - UFAL PENEDO`. Cada linha da
aba `Agendamentos` vira um evento numa agenda compartilhada. O envio é manual, pelo menu
**Transportes > Enviar para a agenda**. Não há backup nem gatilho de tempo.

Testado em 25/11/2026 numa cópia convertida da planilha: preparação, criação, atualização,
cancelamento, bloqueio de lotação excedida e recusa de linha incompleta.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `src/Config.gs` | Nome da aba, linha do cabeçalho (4), nomes das colunas, campos obrigatórios, nome da agenda |
| `src/Utils.gs` | Normalização de texto, leitura de datas e horários |
| `src/Transportes.gs` | Envio para a agenda, marcação automática de "Atualizar" ao editar, configuração da agenda |
| `src/Preparacao.gs` | Prepara a planilha convertida: colunas, fórmulas, listas suspensas, formatos e aba Listas |
| `src/Avaliacao.gs` | Link pré-preenchido do formulário de avaliação na descrição do evento e atualização das opções de Veículo e Motorista |
| `src/Relatorio.gs` | Monta a aba Relatório: filtros, cartões, tabelas, critérios da avaliação e gráficos (depois disso, tudo é fórmula) |
| `src/Menu.gs` | Menu "Transportes" e a janela "Como usar" |
| `src/appsscript.json` | Fuso (America/Maceio) e permissões |

## Passo a passo na planilha do setor

1. **Converter** (dono da planilha): abrir o .xlsx no Drive e usar Arquivo > Salvar como Planilhas
   Google. O arquivo novo pertence a quem converteu, por isso o dono deve fazer. Renomear ou
   arquivar o .xlsx antigo para ninguém continuar preenchendo nele.
2. **Compartilhar** a planilha nova com quem vai instalar o script, como editor.
3. **Instalar o script**: Extensões > Apps Script. Renomear o projeto para "Integração Transportes
   Agenda". Criar um arquivo para cada `.gs` de `src/` com o mesmo nome e colar o conteúdo (o
   `Código.gs` inicial pode ser apagado). Em Configurações do projeto, marcar "Mostrar arquivo de
   manifesto appsscript.json" e colar o conteúdo de `src/appsscript.json`. Salvar.
4. **Recarregar a planilha.** O menu **Transportes** aparece depois de Ajuda (pode levar alguns
   segundos).
5. **Transportes > Configurar > Preparar planilha.** Na primeira vez o Google pede autorização
   (tela "app não verificado": Avançado > Acessar). Depois de autorizar, clicar de novo. O que faz:
   - Agendamentos: cria `Integração` e `IdEvento`; fórmulas de `Lotação máxima` (busca na aba
     Listas pelo veículo) e `Vagas disponíveis` (lotação menos passageiros) em todas as linhas;
     listas suspensas de Veículo, Motorista e Integração; formatos de data, hora e número;
     vagas negativas em vermelho; IdEvento protegido com aviso.
   - Listas: FIAT MOBI como Utilitário com lotação 4; opções de Integração em H2:H5; orientação
     movida para a coluna J, liberando as colunas de veículos (A a D) e motoristas (F).
   - Pode ser rodado de novo sem estragar nada.
6. **Transportes > Configurar > Configurar agenda**, feito pelo **dono definitivo da agenda**
   (o setor). Em branco cria "Transportes UFAL Penedo" na conta de quem clicou; também aceita um
   nome ou o ID de uma agenda existente.
7. **Compartilhar a agenda** no Google Agenda: "Fazer alterações nos eventos" para quem vai clicar
   em Enviar; "Ver todos os detalhes do evento" para quem só consulta.
8. Testar com uma linha de simulação, enviar, conferir na agenda e cancelar (Integração =
   Cancelar, Enviar).

## Colunas esperadas (linha 4, em qualquer ordem)

`Data`, `Nº da requisição de transporte`, `Requisitante`, `Veículo`, `Nº de passageiros`,
`Lotação máxima`, `Vagas disponíveis`, `Destino`, `Horário de saída`, `Horário de retorno`,
`Motorista`, `Observações`, `Integração`, `IdEvento` (as duas últimas são criadas pelo
Preparar planilha).

Acento, maiúsculas e espaços extras não importam. Grafia diferente faz o script parar com a
mensagem "Colunas não encontradas", dizendo qual falta.

## Regras

- Obrigatórios: todos, exceto `Observações`. Linha incompleta não é enviada e ganha uma nota na
  célula `Integração` dizendo o que falta.
- Vagas disponíveis negativas (lotação excedida) bloqueiam o envio da linha.
- Retorno igual ou antes da saída = volta no dia seguinte.
- Título: `DESTINO/REQUISITANTE`, com cada valor exatamente como está na célula (formato pedido
  pelo setor de transportes em 12/2026). Local: destino. Descrição: requisição, requisitante,
  local, veículo, motorista, passageiros e vagas, e observações. O link da planilha não vai para o evento: quem
  vê a agenda não precisa chegar à planilha.
- Eventos enviados antes de uma mudança de título só mudam quando a linha é reenviada: marque
  `Atualizar` na coluna `Integração` e clique em Enviar para a agenda.
- Colunas `Avaliação` e `IdAvaliacao` (opcionais) ficam fora da agenda: editar uma delas não marca
  `Atualizar`.
- Viagem de mais de um dia vira dois eventos (duas linhas): a ida e a volta.
- Editar uma linha já enviada marca `Atualizar` sozinho (gatilho simples, sem autorização); o
  próximo envio atualiza o evento. `Cancelar` apaga o evento no próximo envio.
- Na lista suspensa de Veículo e Motorista, escolha a opção sugerida: digitar e apertar Tab pega
  a primeira opção da lista, não necessariamente a digitada.

## Formulário de avaliação

O formulário de avaliação fica **vinculado à planilha** (as respostas caem na aba
`Respostas Avaliacao`). O script acha o formulário sozinho (`getFormUrl`), sem ID para configurar.

- **Link na agenda:** cada evento enviado ganha no fim da descrição o link "Avaliar a viagem",
  com requisição, data, destino, motorista, veículo e requisitante já preenchidos. O avaliador
  confere, preenche o nome dele e avalia. Eventos enviados antes só ganham o link depois de
  `Atualizar` + Enviar.
- **Se o formulário falhar** (desvinculado, pergunta renomeada, sem permissão), o evento sai mesmo
  assim, sem o link. A célula `Integração` ganha uma nota e o resumo do envio avisa.
- **Opções de Veículo e Motorista:** menu **Transportes > Configurar > Atualizar opções do
  formulário**. Copia as colunas `Veículo` e `Motoristas` (linha 1 da aba Listas) para o
  formulário, depois de pedir confirmação. Só roda quando alguém clica. A opção "Outro" do
  formulário continua como está (serve para veículo ou motorista de fora da frota).
- **O que exige mexer no script:** renomear no formulário uma pergunta pré-preenchida (os títulos
  ficam em `CONFIG.avaliacao.perguntas`) ou renomear os cabeçalhos da aba Listas. Mudar opções,
  descrição ou perguntas de avaliação não exige nada.
- **Na planilha:** pergunta nova no formulário vira coluna nova na aba de respostas, inserida antes
  das colunas extras (a `Status da Requisição` anda para a direita sozinha). As fórmulas que leem
  a aba de respostas usam a coluna inteira (`'Respostas Avaliacao'!C:C`), porque cada resposta
  insere uma linha e empurraria uma referência como `C2:C`. Na aba de respostas a fórmula é por
  linha, sem `ARRAYFORMULA`: a tabela repete a fórmula a cada resposta.
- **Permissão:** o envio passa a usar o formulário. Quem clica em Enviar precisa ser editor do
  formulário e autorizar de novo na primeira vez.

## Aba Relatório

**Transportes > Configurar > Criar/recriar aba Relatório** monta a aba como a primeira da planilha.
Depois disso não precisa rodar de novo: tudo é fórmula e se atualiza sozinho. Rodar de novo apaga
e remonta a aba (pede confirmação; os filtros voltam para "Todos").

- **Filtros (linha 7, fixa no topo):** Motorista, Veículo, Destino, Requisitante, Cargo / Vínculo,
  Data início e Data fim. "Todos" = sem filtro; datas vazias = todo o período. Cargo só existe nas
  respostas, então filtra só o bloco de avaliações.
- **Agendamentos (esquerda):** viagens, com e sem avaliação, % avaliadas, passageiros, ocupação
  média, destinos e requisitantes; tabelas por motorista e por veículo (com nota média) e os 10
  destinos e requisitantes que mais aparecem.
- **Avaliações (direita):** avaliações válidas, nota geral, média do motorista e do veículo; os 8
  critérios com média, quantas notas 1 a 5 e a mais votada com percentual; últimos relatos.
- **Gráficos:** viagens por motorista, por veículo e por destino.
- Destino e requisitante são agrupados sem diferença de maiúscula, acento e espaços ("Maceió",
  "MACEIO" e "maceio " contam juntos e aparecem como MACEIO).
- Avaliação válida = o nº da requisição existe em Agendamentos. As outras ficam fora de todos os
  números e aparecem em "Requisições não encontradas", para corrigir o nº na aba de respostas ou
  pedir nova resposta.
- As notas são lidas como número (escala linear 1 a 5) ou como texto que começa pelo número
  ("4 – Bom").
- As colunas AB a BJ ficam ocultas: são as listas dos filtros e as bases filtradas. Não apague.
- A aba tem proteção só com aviso: editar fora dos filtros mostra um alerta.
- Renomear uma pergunta do formulário ou um cabeçalho de Agendamentos exige ajustar `CONFIG`
  (`colunas` e `relatorio`) e recriar a aba.

## Quem é dono do quê

- O script fica **dentro da planilha**: vai junto com ela e o dono da planilha manda nele.
- O código roda **com a conta de quem clica no menu**. Por isso o script não usa a "agenda padrão"
  de ninguém: ele usa a agenda cujo ID está salvo na planilha (menu Configurar agenda).
- A agenda é de quem roda **Configurar agenda** criando uma nova. Esse passo deve ser feito pelo
  dono definitivo (o setor de transportes), não pelo bolsista.

## Detalhes técnicos

- Fórmulas escritas pelo script usam `;` como separador em planilhas com vírgula decimal (pt_BR)
  e `,` nas demais (`separadorArgumentos_`). Em pt_BR, a vírgula dá "Erro de análise de fórmula".
- Mesclagens que tocam a orientação antiga são desfeitas inteiras (desfazer só parte dá erro).

## Autoria

Desenvolvido por **José Gabriel Fideles Silva**, bolsista do NTI, UFAL Campus Arapiraca - U. E.
Penedo (2026). E-mail institucional: jose.fideles@arapiraca.ufal.br ·
[GitHub](https://github.com/josefideles) ·
[LinkedIn](https://www.linkedin.com/in/jos%C3%A9-gabriel-fideles-silva-066a0a350/).
Licença MIT: uso, cópia e modificação livres, mantendo o aviso de autoria.
