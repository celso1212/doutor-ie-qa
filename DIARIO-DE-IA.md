# Diário de uso de IA

Ferramentas que usei:
- **Claude (chat):** exploração inicial, roteiro de `curl`, primeira versão do relatório e primeira versão dos testes, escrita sem rodar contra o app.
- **Claude Code:** executar a suíte contra o app, ajustar seletores, triar falhas, reproduzir os bugs que eu encontrava na tela, coletar evidências e versionar no Git.

## Prompts-chave que mais ajudaram

1. **Enviar o PDF e pedir um roteiro prático de como testar a API**, com `curl` por endpoint e uma tabela de casos por RN01–RN06. Saiu um roteiro com valores-limite que usei na exploração.
2. **Colar a saída crua do terminal e pedir a classificação dos bugs por severidade.** Depois, pedir para documentar todos no formato exigido pelo PDF.
3. **Mandar o print e descrever o bug do jeito que eu vi.** Exemplo: "Mais um bug: quando eu favorito e depois removo, a lista fica vazia, mas o contador lá em cima continua". Com isso, o Claude Code reproduzia o cenário, conferia o que a API respondia, tirava os prints e escrevia o bug no formato do relatório. Assim nasceram o BUG-13 (ordenação), o BUG-14 (contador de favoritos) e o caso do badge chegando a 18 com só 8 carros.
4. **Questionar a severidade com contexto de uso real.** Em vez de aceitar a classificação sugerida, eu explicava quem usa a tela e como, e pedia para reavaliar. Veja o BUG-17 em "Decisões contra a sugestão da IA".

## Onde a IA ajudou bem

- Transformar o PDF num checklist de `curl` (login, veículos, favoritos, revisões).
- Aplicar valores-limite e particionamento de equivalência nas RN01–RN06 (km -1/0/999999/1000000, óleo 0/0.1/10/10.01, observações 300/301).
- Sugerir `codesign --force --sign -` para o `zsh: killed` do executável no Apple Silicon.
- Estruturar o projeto Playwright: projetos `ui` e `api`, page objects e a tag `@known-bug` para testes que descrevem o comportamento correto e falham enquanto o bug existir.
- Reproduzir com evidência os bugs que eu achei na tela, comparando a tela com a resposta da API. Foi assim que ficou claro que o BUG-14 é só do contador: a API devolvia `{"count":0}` enquanto o badge mostrava 2.
- Ao alinhar os seletores com a tela real, o Claude Code encontrou mais três bugs: o tanque exibido 10 vezes menor (BUG-15), o óleo do Argo com 45 L (BUG-16) e a busca que diferencia maiúsculas (BUG-17).

## Onde a IA errou (e como percebi)

Erros do Claude (chat):

1. **Nomes de campos e valores de status inventados.** Os primeiros `curl` usavam `status: "concluida"` e `km`, e a API respondeu `"Status inválido"`. Descobri testando variações de status e olhando o payload no DevTools. Os valores reais são `draft`/`completed`, e o campo é `mileage` (além de `oilChanged`, `oilType` e `oilQuantity`).
2. **Comandos com comentário `#` no zsh interativo** geraram `zsh: no matches found`. Percebi pelo erro no terminal. A correção foi tirar os comentários ou usar um arquivo `.sh`.
3. **Severidade da paginação superestimada.** A IA classificou o BUG-03 como Alta. Eu questionei: a tela nem tem paginação, então seria regra de negócio? Conferimos o PDF. A paginação só aparece na referência da API, não nas RN, e a tela não a usa. A severidade caiu para Média, e o texto do bug passou a dizer isso.
4. **Ano 1000 tratado como bug.** Fui eu que apontei como bug. A IA lembrou que a RN02 só proíbe data futura, então o caso ficou registrado como comportamento questionável (BUG-09, Baixa).
5. **Seletores escritos sem ver a tela.** A primeira suíte de UI foi escrita no chat, só com base em prints. Quando o Claude Code rodou contra o app, trocou todos os seletores pelos `data-testid` que o app expõe. O fluxo também mudou: o caminho até a revisão passa pelo botão "Realizar revisão" dentro do manual.
6. **Valor do tipo "inspeção".** O teste usava `inspeção`, como está no PDF, e a API respondeu `400 "Tipo de revisão inválido"`. O valor aceito é `inspecao`, o mesmo que o `<select>` da tela envia. O teste foi corrigido e a diferença ficou registrada no relatório como observação, não como bug.

Erros do Claude Code (percebidos e corrigidos pelo próprio Claude Code, nesta ordem):

7. **Teste de ordem do histórico que passava por coincidência.** O teste cadastrava as revisões com datas em ordem crescente, e aí a ordem de cadastro e a ordem por data davam o mesmo resultado. Na exploração da Fase 3 ficou claro que o app ordena pelo cadastro. O teste foi reescrito com datas fora de ordem (01/03/2024, 01/01/2023, 01/06/2024) e passou a expor o BUG-24.
8. **Falso positivo nos testes de BUG-22 e BUG-23 pela tela.** Na primeira versão, esses dois testes passavam, mesmo com a exploração já tendo mostrado que a tela permite editar uma revisão concluída e voltá-la para rascunho. O Claude Code rastreou a rede, leu o código do front e achou duas causas:
   - a asserção conferia a lista antiga, antes de o app redesenhar o histórico;
   - o botão "Editar" ainda não estava na tela quando o teste checava se ele existia, então o teste pulava a edição.

   A correção foi um passo `RevisionPage.submit()` que só termina quando aparece o erro ou quando o histórico foi redesenhado. Depois disso, os dois testes falham sempre, em repetições seguidas.

## Decisões contra a sugestão da IA

- **Não rodar o script grande de revisões naquele momento.** No chat, a IA sugeriu rodar um script grande cobrindo as revisões. Recusei e preferi documentar primeiro os bugs que já tinham evidência em mãos, antes de abrir mais frentes de teste.
- **BUG-17 de Média para Alta.** O Claude Code classificou a busca que diferencia maiúsculas como Média. Subi para Alta. A busca é a função principal da tela inicial, e o dono da oficina, na correria do dia a dia, digita "onix" sem reparar em maiúscula ou minúscula. Se a busca não acha, ele pode concluir que o manual não existe.

## Decisões de interpretação (enunciado ambíguo)

Quando a regra permitia mais de uma leitura, o Claude Code me perguntou antes de registrar, e eu decidi:
- **"Mais recentes primeiro" (RN06)** se refere à data da revisão, não à ordem de cadastro. Por isso o BUG-24 existe.
- **Ausência de autenticação na API** é bug (BUG-25), mesmo o PDF só pedindo o `X-Session-Id`. O PDF pede para observar "autenticação", e qualquer pessoa conseguia ler e alterar favoritos e revisões sem login.

## Como conferi o trabalho da IA

- Nenhum bug entrou no relatório sem a resposta real (status e corpo) ou um print obtido contra o app rodando.
- Teste marcado `@known-bug` descreve o comportamento correto e precisa falhar. Se um deles passasse, a investigação era sobre o teste, não sobre o app. Foi o que revelou os falsos positivos dos itens 7 e 8.
- Antes de cada entrega, rodei a suíte estável e a de bugs várias vezes seguidas para descartar instabilidade.
