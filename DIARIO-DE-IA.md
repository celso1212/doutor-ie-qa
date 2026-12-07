# Diário de uso de IA

> RASCUNHO. Os fatos abaixo aconteceram de verdade na conversa. Os trechos marcados
> com `TODO(Celso)` são do Celso e devem ser preenchidos por ele, com as palavras dele.

Ferramentas: Claude (chat) para exploração, curls, relatório e primeira versão dos testes;
Claude Code para executar, ajustar e versionar.

## Prompts-chave que mais ajudaram
1. Enviei o PDF e pedi um resumo prático de **como testar a API** (curls por endpoint e
   uma tabela de casos por RN01–RN06). Resultado: roteiro de curls com valores-limite.
2. Colei a saída crua do terminal e pedi para classificar bugs por severidade.
3. Pedi para "documentar todos os bugs" no formato exigido pelo PDF.
4. `TODO(Celso)`: outros prompts que você achar relevantes (Playwright, Claude Code).

## Onde a IA ajudou bem
- Transformar o PDF num checklist de curls (login, veículos, favoritos, revisões).
- Aplicar valores-limite e particionamento de equivalência nas RN01–RN06.
- Sugerir `codesign --force --sign -` para o `zsh: killed` do executável no Apple Silicon.
- Estruturar o projeto Playwright (UI + API, page objects, tag `@known-bug`).

## Onde a IA errou (e como percebi)
1. **Nomes de campos e valores de status inventados.** Os primeiros curls usavam
   `status: "concluida"` e `km`. A API respondeu `"Status inválido"`. Descobri
   testando variações de status e olhando o payload no DevTools. Os valores reais são
   `draft`/`completed` e o campo é `mileage` (e `oilChanged`, `oilType`, `oilQuantity`).
2. **Comandos com comentário `#` no zsh interativo** geraram `zsh: no matches found`.
   Percebi pelo erro no terminal; a correção foi tirar os comentários ou usar arquivo `.sh`.
3. **Severidade da paginação superestimada.** A IA classificou o BUG-03 como Alta. Eu
   questionei: a tela nem tem paginação, então seria regra de negócio? Verificamos o PDF:
   a paginação só aparece na referência da API, não nas RN, e a UI não a usa. A severidade
   caiu para Média e o texto passou a dizer isso.
4. **Ano 1000 tratado como bug.** Eu tinha apontado como bug. A IA lembrou que a RN02 só
   proíbe data futura; ficou como comportamento questionável (Baixa).
5. `TODO(Celso)`: se o Claude Code errou algo (seletor, comando, etc.), registre aqui.

## Decisões contra a sugestão da IA
- `TODO(Celso)`: ex.: você recusou rodar o script grande de revisões e preferiu documentar
  primeiro os bugs já encontrados. Explique o porquê com suas palavras.
- `TODO(Celso)`: qualquer outra decisão em que você discordou e seguiu seu critério.

## Observação de honestidade
A suíte Playwright foi escrita sem ver o DOM real da tela de login. Os seletores em
`tests/ui/pages.ts` foram validados depois, rodando contra o app. `TODO(Celso)`: confirmar.
