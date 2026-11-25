# Integração Google Planilhas → Google Agenda

Apps Script que transforma cada linha de uma planilha Google em um evento do Google Agenda. Cada
projeto tem a sua própria agenda, com cor própria, e o evento entra na agenda do projeto da linha.
Editar a linha atualiza o evento; trocar o projeto move o evento de agenda; marcar "Excluir" apaga.

Nasceu para organizar a agenda pessoal por frentes (faculdade, trabalho, projetos) e serve de base
para a planilha de agendamento de transportes da UFAL, Unidade Educacional de Penedo
(versão em [transportes-ufal/](transportes-ufal/README.md); plano em
[docs/adaptacao-transportes-ufal.md](docs/adaptacao-transportes-ufal.md)).

## O que faz

- **Uma agenda por projeto.** A aba `Listas` guarda sigla, nome da agenda e cor de cada projeto.
  O menu cria as agendas que faltam e grava o ID de cada uma na planilha.
- **Título padronizado.** O evento aparece como `SIGLA - EVENTO` (ex.: `UFAL - APRESENTAÇÃO AB2 PW1`).
- **Criação, atualização e exclusão.** O ID do evento fica na linha, então a mesma linha nunca gera
  dois eventos.
- **Sincronização automática.** Gatilho de edição (na hora) e gatilho de tempo (a cada 30 minutos,
  para linhas que entraram pela API, que não disparam o de edição).
- **Backup da agenda principal.** Copia os eventos existentes para uma agenda separada antes de
  qualquer reorganização. É retomável: continua sozinho se passar do limite de 6 minutos do Apps Script.
- **Erros visíveis.** Linha que não entra ganha uma nota na célula `Integracao` dizendo o motivo.

## Estrutura da planilha

Aba `Eventos` (as colunas são localizadas pelo nome do cabeçalho, em qualquer ordem):

| Coluna | Uso |
|---|---|
| `DataCadastro` | Preenchida pelo script quando o evento é criado |
| `Projeto` | Sigla do projeto (lista suspensa da aba `Listas`) |
| `Evento` | Nome do evento |
| `DataInicio` / `DataFim` | `dd/mm/aaaa`. Sem `DataFim`, termina no mesmo dia |
| `HorarioInicio` / `HorarioFim` | `hh:mm`. Sem `HorarioInicio`, o evento é de dia inteiro |
| `Local` | Local do evento |
| `Observacoes` | Vai para a descrição do evento |
| `Esforco` | Baixo, Médio ou Alto; vai para a descrição |
| `Integracao` | Estado da linha (abaixo) |
| `IdEvento` / `IdAgenda` | Técnicas, preenchidas pelo script. Não editar |

Estados da coluna `Integracao`:

| Valor | Significado |
|---|---|
| (vazia) | Rascunho. Entra sozinha quando tiver projeto, evento, data e os dois horários |
| `Não` | Pendente. Entra na próxima sincronização (use para eventos de dia inteiro) |
| `Sim` | Já está na agenda |
| `Atualizar` | Mudou e será atualizada. O script marca sozinho quando uma linha `Sim` é editada |
| `Excluir` | O evento é apagado da agenda e a linha fica `Excluído` |

Aba `Listas`: `Sigla`, `Projeto` (descrição), `NomeAgenda`, `Cor`, `CorHex`, `IdAgenda`, e as
listas de `Esforco` e `Integracao`.

## Instalação

### Opção 1: colar no editor (mais simples)

1. Na planilha: **Extensões > Apps Script**.
2. Crie um arquivo para cada `.gs` de `src/` com o mesmo nome e cole o conteúdo.
3. Em **Configurações do projeto**, marque "Mostrar arquivo de manifesto `appsscript.json`" e cole
   o conteúdo de `src/appsscript.json`.
4. Salve, volte à planilha e recarregue. O menu **Agenda** aparece depois de **Ajuda**.
5. **Agenda > Configurar > Criar ou atualizar agendas dos projetos.** Na primeira vez o Google pede
   autorização; revise os acessos e autorize.
6. **Agenda > Sincronizar pendentes.**
7. Opcional: **Agenda > Configurar > Ativar sincronização automática.**

### Opção 2: clasp (versionado)

Ative antes a API do Apps Script em https://script.google.com/home/usersettings.

```bash
npm install
npx clasp login
npx clasp create-script --parentId <ID_DA_PLANILHA> --rootDir src   # sem --type, senão cria planilha nova
git checkout src/appsscript.json   # o create sobrescreve o manifesto
npx clasp push --force
```

## Testes

As funções puras (datas, horários e montagem do evento) rodam no Node, sem o Google:

```bash
npm test
```

## Decisões de projeto

- **Colunas pelo nome, não pela posição.** Reordenar colunas não quebra o script.
- **Datas lidas pelo texto exibido.** Horários lidos como `Date` no Apps Script carregam a data
  base de 1899, cujo fuso histórico desloca alguns minutos. Ler `dd/mm/aaaa` e `hh:mm` evita isso.
- **Cor pela agenda, não pelo evento.** O evento herda a cor da agenda do projeto, e o filtro de
  agendas do Google Agenda passa a funcionar como filtro de projeto.
- **Trava de documento.** O gatilho de edição e o de tempo não rodam ao mesmo tempo, o que evitaria
  eventos duplicados.
- **Escopos mínimos.** `spreadsheets.currentonly` em vez de acesso a todas as planilhas.

## Licença

[MIT](LICENSE).
