# Relatório de Bugs — Doutor-IE (sandbox)

- **Autor:** Celso Ronaldo
- **Data dos testes:** 07/12/2026
- **Ambiente:** macOS (Apple Silicon), executável `Doutor-IE-QA-test-macos-arm64`, `http://localhost:3000`
- **Ferramentas:** navegador + DevTools (UI), `curl` (API)

> Convenção: `BASE=http://localhost:3000/api` e `SID="X-Session-Id: celso-qa-01"`.
> Todos os bugs abaixo foram reproduzidos com evidência. Itens ainda não executados estão em "Pendente de verificação" no final.

## Resumo

| ID | Título | Severidade | Onde |
|---|---|---|---|
| BUG-01 | Login aceita senha errada ou ausente | Crítica | POST /login + tela |
| BUG-02 | Revisão concluída aceita data futura (RN02) | Alta | Tela de revisão + POST/PUT de revisões |
| BUG-03 | Paginação de veículos pula a primeira página | Média | GET /vehicles |
| BUG-04 | Torque da vela do Onix com valor implausível (200 Nm) | Alta | GET /vehicles/:id e /specs |
| BUG-05 | Veículo inexistente ou id inválido retorna 200 `{}` | Média | GET /vehicles/:id |
| BUG-06 | Favoritos aceita veículo duplicado | Média | POST /favorites |
| BUG-07 | Favoritos aceita veículo inexistente, id inválido e body vazio | Média | POST /favorites |
| BUG-08 | `limit` muito alto retorna lista vazia (mesma causa provável do BUG-03) | Média | GET /vehicles |
| BUG-09 | Revisão concluída aceita data muito antiga (ano 1000) | Baixa | Tela de revisão |
| BUG-10 | Parâmetros de paginação inválidos são tratados sem erro | Baixa | GET /vehicles |
| BUG-11 | Remover favorito inexistente retorna 200 e altera o contador | Baixa | DELETE /favorites/:id |
| ~~BUG-12~~ | ~~`/specs` retorna campos fora do contrato documentado~~ (retirado após revisão) | — | GET /vehicles/:id/specs |
| BUG-13 | Ordenação por ano só funciona no primeiro clique (nunca ordena crescente) | Média | Tela de catálogo |
| BUG-14 | Contador de favoritos no menu não diminui ao remover favorito | Média | Navbar (tela de catálogo e de favoritos) |
| BUG-15 | Manual exibe a capacidade do tanque 10 vezes menor que a real | Média | Tela do manual (todos os veículos) |
| BUG-16 | Capacidade de óleo do Fiat Argo com valor implausível (45 L) | Média | GET /vehicles/3/specs + tela do manual |
| BUG-17 | Busca do catálogo diferencia maiúsculas de minúsculas | Alta | Tela de catálogo |
| BUG-18 | Quilometragem fora de 0–999999 é aceita como Concluída (RN01) | Alta | Tela de revisão + POST/PUT de revisões |
| BUG-19 | Data inexistente ou fora do formato é aceita (RN02) | Média | POST de revisões |
| BUG-20 | Troca de óleo marcada sem tipo e/ou quantidade é aceita (RN04) | Alta | Tela de revisão + POST de revisões |
| BUG-21 | Observações acima de 300 caracteres são truncadas em silêncio (RN05) | Alta | Tela de revisão + POST de revisões |
| BUG-22 | Revisão concluída pode ser editada (RN06) | Alta | Tela de revisão (botão Editar) + PUT /revisions/:id |
| BUG-23 | Revisão concluída pode voltar a rascunho (RN06) | Alta | Tela de revisão (botão Editar) + PUT /revisions/:id |
| BUG-24 | Histórico ordena pela ordem de cadastro, não pela data da revisão (RN06) | Média | Tela de revisão + GET /vehicles/:id/revisions |
| BUG-25 | API não exige autenticação e o token do login é fixo | Alta | Todos os endpoints de dados |
| BUG-26 | Rota inexistente da API responde 200 com o HTML do app | Baixa | GET /api/* |

---

### [BUG-01] Login aceita senha errada ou ausente
- Severidade: Crítica
- Onde: `POST /api/login` e tela de login
- Passos para reproduzir:
  1. Enviar `POST /api/login` com `{"email":"qa@doutor-ie.com","password":"errada"}`.
  2. Repetir com `{"email":"qa@doutor-ie.com"}` (sem o campo `password`).
  3. Na tela, entrar com o e-mail e a senha em branco, ou com `lalala`.
- Resultado esperado: `401` com "Credenciais inválidas" (ou `400` quando falta o campo).
- Resultado obtido: `200 OK` com `{"token":"session-token-1","name":"Usuario QA",...}`. Somente e-mail inexistente (`naoexiste@x.com`), body `{}` e e-mail malformado (`abc`) retornam 401. Ou seja, a senha nunca é validada.
- Evidência:
  ```
  curl -si -X POST $BASE/login -H "Content-Type: application/json" -d '{"email":"qa@doutor-ie.com"}'
  HTTP/1.1 200 OK
  {"token":"session-token-1","name":"Usuario QA","email":"qa@doutor-ie.com"}
  ```
  DevTools (Network → login → Payload `{email: "qa@doutor-ie.com", password: "lalala"}`) com status 200.

### [BUG-02] Revisão concluída aceita data futura (viola RN02)
- Severidade: Alta
- Onde: Tela "Realizar revisão" (campo "Data da revisão")
- Passos para reproduzir:
  1. Abrir o manual do Chevrolet Onix → Realizar revisão.
  2. Preencher quilometragem `12`, tipo `Corretiva`, data `12/01/3500`.
  3. Clicar em "Concluir revisão".
- Resultado esperado: validação recusando a conclusão, pois a data nunca pode estar no futuro (RN02).
- Resultado obtido: a revisão é salva como **Concluída** com data 12/01/3500 e aparece no histórico.
- Evidência: print do histórico mostrando "Corretiva · 12/01/3500 · 12 km — Concluída".
- Observação: a validação também falta no back-end, confirmado em 07/12/2026. Tanto o `POST` quanto o `PUT` que conclui um rascunho aceitam data futura:
  ```
  POST /api/vehicles/1/revisions {"status":"completed","mileage":12,"date":"3500-01-12","type":"corretiva",...}
  -> 201 {"id":175,...,"date":"3500-01-12",...,"status":"completed"}
  PUT /api/revisions/111 {"status":"completed","mileage":-5,"date":"2026-12-08","type":"preventiva"}   (data de amanhã)
  -> 200 {...,"date":"2026-12-08",...,"status":"completed"}
  ```

### [BUG-03] Paginação de veículos pula a primeira página
- Severidade: Média
- Onde: `GET /api/vehicles?page=&limit=`
- Passos para reproduzir:
  1. `curl -s "$BASE/vehicles?page=1&limit=5"`
  2. `curl -s "$BASE/vehicles?page=2&limit=5"`
- Resultado esperado: página 1 com os ids 1 a 5 e página 2 com os ids 6 a 8 (`total: 8`).
- Resultado obtido: página 1 retorna só os ids 6, 7 e 8; página 2 retorna `data: []`. Os veículos 1 a 5 nunca aparecem quando se pagina. Indício de deslocamento (offset calculado como `page * limit` em vez de `(page - 1) * limit`).
- Evidência:
  ```
  GET /vehicles?page=1&limit=5 → {"total":8,"page":1,"limit":5,"data":[{"id":6,...},{"id":7,...},{"id":8,...}]}
  GET /vehicles?page=2&limit=5 → {"total":8,"page":2,"limit":5,"data":[]}
  ```
- Observação: a paginação consta apenas na "Referência da API" do PDF (não é uma RN). A tela de catálogo não usa paginação e chama `/vehicles` sem parâmetros, que retorna os 8 veículos corretamente. Por isso o usuário final não percebe o problema hoje, e ele só afeta clientes que consumam a API paginada. É a razão da severidade Média.

### [BUG-04] Torque da vela do Onix com valor implausível (200 Nm)
- Severidade: Alta (aplicação de manual técnico com dado incorreto)
- Onde: `GET /api/vehicles/1` e `GET /api/vehicles/1/specs`
- Passos para reproduzir:
  1. `curl -si "$BASE/vehicles/1/specs"`
- Resultado esperado: torque de vela na faixa típica (o exemplo da referência da API do PDF mostra `25`).
- Resultado obtido: `"sparkPlugTorqueNm":200`. Esse valor está muito acima do normal para velas e pode causar dano ao cabeçote se seguido.
- Evidência: `{"sparkPlugTorqueNm":200,"wheelNutTorqueNm":103,"engineOil":{"type":"5W-30","capacityLiters":3.5},...}`
- Observação: o PDF diz que os valores dos exemplos são ilustrativos, então este bug é uma suspeita forte e vale validar com a tela e os demais veículos.

### [BUG-05] Veículo inexistente ou id inválido retorna 200 com `{}`
- Severidade: Média
- Onde: `GET /api/vehicles/:id`
- Passos para reproduzir:
  1. `curl -si "$BASE/vehicles/99999"`
  2. `curl -si "$BASE/vehicles/abc"`
- Resultado esperado: `404` (inexistente) e `400` ou `404` (id inválido).
- Resultado obtido: `200 OK` com corpo `{}` nos dois casos. É inconsistente com `POST /vehicles/99999/revisions`, que retorna `404 {"error":"Veículo não encontrado"}`.
- Evidência: `HTTP/1.1 200 OK ... Content-Length: 2 ... {}`

### [BUG-06] Favoritos aceita veículo duplicado
- Severidade: Média
- Onde: `POST /api/favorites`
- Passos para reproduzir:
  1. `curl -si -X POST $BASE/favorites -H "$SID" -H "Content-Type: application/json" -d '{"vehicleId":1}'` (duas vezes)
- Resultado esperado: segunda chamada recusada (409) ou tratada de forma idempotente (`count` continua 1).
- Resultado obtido: as duas retornam `201` e o contador sobe de 1 para 2.
- Evidência: `{"vehicleId":1,"count":1}` e depois `{"vehicleId":1,"count":2}`.

### [BUG-07] Favoritos aceita veículo inexistente, id inválido e body vazio
- Severidade: Média
- Onde: `POST /api/favorites`
- Passos para reproduzir:
  1. Enviar `{"vehicleId":99999}`, `{"vehicleId":"abc"}` e `{}`.
- Resultado esperado: `404` para veículo inexistente e `400` para id inválido ou ausente.
- Resultado obtido: `201 Created` nos três casos e o `count` aumenta (3, 4 e 5). O último retorna `{"count":5}` sem `vehicleId`.
- Evidência: `{"vehicleId":99999,"count":3}`, `{"vehicleId":"abc","count":4}`, `{"count":5}`.

### [BUG-08] `limit` muito alto retorna lista vazia
- Severidade: Média
- Onde: `GET /api/vehicles?limit=99999`
- Passos para reproduzir:
  1. `curl -si "$BASE/vehicles?limit=99999"`
- Resultado esperado: retornar todos os 8 veículos, ou limitar a um máximo documentado.
- Resultado obtido: `200` com `data: []` (e `limit:99999` ecoado).
- Evidência: `{"total":8,"page":1,"limit":99999,"data":[]}`
- Observação: provavelmente tem a mesma causa raiz do BUG-03 (offset calculado como `page * limit`, o que com `limit` alto pula todos os itens). Se o time corrigir o offset, vale reexecutar este caso.

### [BUG-09] Revisão concluída aceita data muito antiga (ano 1000)
- Severidade: Baixa
- Onde: Tela "Realizar revisão" (campo "Data da revisão")
- Passos para reproduzir:
  1. Preencher quilometragem `0`, tipo `Inspeção`, data `31/05/1000` e concluir.
- Resultado esperado: idealmente rejeitar datas impossíveis para um veículo (por exemplo, anteriores ao ano de fabricação).
- Resultado obtido: revisão salva como Concluída.
- Evidência: na tela, o histórico mostrou "Inspeção · 31/05/1000 · 0 km — Concluída". Reconfirmado pela API em 07/12/2026:
  ```
  POST /api/vehicles/1/revisions {"status":"completed","mileage":0,"date":"1000-05-31","type":"inspecao","oilChanged":false}
  -> 201 {"id":595,...,"date":"1000-05-31","type":"inspecao",...,"status":"completed"}
  ```
- Observação: a RN02 só proíbe data futura e não define limite mínimo. Registrado como comportamento questionável, a confirmar com o time de produto.

### [BUG-10] Parâmetros de paginação inválidos são tratados sem erro
- Severidade: Baixa
- Onde: `GET /api/vehicles`
- Passos para reproduzir:
  1. `?page=-1`, `?page=0`, `?limit=0`, `?limit=abc`
- Resultado esperado: `400` com mensagem clara, ou comportamento consistente e documentado.
- Resultado obtido: `page=0`, `limit=0` e `limit=abc` caem silenciosamente em `page=1, limit=5`. Já `page=-1` retorna 200 com `page:-1` e `data: []`. O tratamento é inconsistente entre os casos.
- Evidência (reconfirmada em 07/12/2026):
  ```
  ?page=-1   -> 200 {"total":8,"page":-1,"limit":5,"data":[]}
  ?page=0    -> 200 {"total":8,"page":1,"limit":5,...}
  ?limit=0   -> 200 {"total":8,"page":1,"limit":5,...}
  ?limit=abc -> 200 {"total":8,"page":1,"limit":5,...}
  ```

### [BUG-11] Remover favorito inexistente retorna 200 e altera o contador
- Severidade: Baixa
- Onde: `DELETE /api/favorites/:id`
- Passos para reproduzir:
  1. `curl -si -X DELETE $BASE/favorites/1 -H "$SID"` (duas vezes seguidas)
- Resultado esperado: a segunda chamada retorna `404`, ou o contador não muda.
- Resultado obtido: as duas retornam `200` e o contador cai de 4 para 3. Isso é consequência do BUG-06 (duplicados), mas a API também não diferencia "removido" de "não existia".
- Evidência: `{"count":4}` e depois `{"count":3}`.

### [BUG-12] (retirado após revisão) `/specs` retorna campos fora do contrato documentado
- Situação: **retirado**. Não é considerado bug. O número foi mantido para não quebrar as referências do restante do relatório e dos testes.
- Registro original: `GET /api/vehicles/:id/specs` retornava `wheelNutTorqueNm` e o array `electrical`, que não aparecem no exemplo de `/specs` do PDF.
- Por que foi retirado (07/12/2026):
  1. O PDF avisa que "os valores dos exemplos são ilustrativos", então o exemplo não fecha a lista de campos.
  2. `wheelNutTorqueNm` também faz parte de `specs` em `GET /api/vehicles/:id`, então é uma especificação técnica legítima.
  3. O único campo a mais é `electrical`, que a própria tela do manual exibe. Sem um contrato formal, não há resultado esperado que prove defeito.

### [BUG-13] Ordenação por ano só funciona no primeiro clique (nunca ordena crescente)
- Severidade: Média
- Onde: Tela de catálogo, botão "Ano ↑" (`data-testid="sort-year"`)
- Passos para reproduzir:
  1. Fazer login e ficar no catálogo.
  2. Clicar no botão "Ano ↑".
  3. Clicar no mesmo botão mais uma vez (agora com o rótulo "Ano ↓").
- Resultado esperado: cada clique alterna a direção da ordenação. Um sentido mostra do mais novo para o mais antigo (2023 → 2018) e o outro do mais antigo para o mais novo (2018 → 2023), coerente com a seta do botão.
- Resultado obtido: o primeiro clique ordena do mais novo para o mais antigo. Do segundo clique em diante, só a seta do rótulo alterna (↓ / ↑). A lista continua sempre na mesma ordem decrescente, e a ordem crescente nunca é exibida.
- Evidência (lida da tela com Playwright, em 07/12/2026):
  ```
  inicial   "Ano ↑"  Onix 2022, Cruze 2021, Argo 2023, Gol 2019, Ka 2018, HB20 2022, Corolla 2023, Kwid 2021
  clique 1  "Ano ↓"  Argo 2023, Corolla 2023, Onix 2022, HB20 2022, Cruze 2021, Kwid 2021, Gol 2019, Ka 2018
  clique 2  "Ano ↑"  Argo 2023, Corolla 2023, Onix 2022, HB20 2022, Cruze 2021, Kwid 2021, Gol 2019, Ka 2018
  clique 3  "Ano ↓"  (mesma ordem decrescente)
  ```
  Prints: `evidencias/bug-ordenacao-clique-1.png` e `evidencias/bug-ordenacao-clique-2.png`.
- Observação: a ordenação é feita só no front. Clicar no botão não gera nenhuma chamada à API (o Network mostra apenas o `GET /api/vehicles` do carregamento).

### [BUG-14] Contador de favoritos no menu não diminui ao remover favorito
- Severidade: Média
- Onde: Badge "Favoritos" na navbar (`data-testid="favorites-count"`)
- Passos para reproduzir:
  1. Fazer login. O contador mostra `0`.
  2. Favoritar o Chevrolet Onix e o Chevrolet Cruze pela estrela do card. O contador vai para `2`.
  3. Abrir "Favoritos" e remover os dois veículos pelo botão "✕".
  4. Voltar ao catálogo.
- Resultado esperado: o contador acompanha a lista e volta para `0` quando não há favoritos.
- Resultado obtido: a lista fica vazia ("Você ainda não favoritou nenhum veículo.") e as estrelas do catálogo ficam vazias, mas o contador continua em `2`. O mesmo acontece ao desfavoritar pela estrela do catálogo: favoritar o Ford Ka leva o contador a `1`, e desfavoritar mantém `1`. O contador só aumenta, nunca diminui.
- Evidência: a API responde certo e o defeito está só na atualização do badge.
  ```
  POST   /api/favorites {"vehicleId":1}  -> 201 {"vehicleId":1,"count":1}
  POST   /api/favorites {"vehicleId":2}  -> 201 {"vehicleId":2,"count":2}
  DELETE /api/favorites/1                -> 200 {"count":1}
  DELETE /api/favorites/2                -> 200 {"count":0}
  GET    /api/favorites                  -> 200 {"count":0,"data":[]}
  badge na tela: 2
  ```
  Prints: `evidencias/bug-contador-favoritos-1-com-favoritos.png` (2 favoritos, badge 2) e `evidencias/bug-contador-favoritos-2-lista-vazia.png` (lista vazia, badge 2).
- Consequência: como o contador só aumenta, ciclos de favoritar e desfavoritar fazem o número passar do total de veículos que existem. O catálogo tem 8 veículos. Favoritar os 8, desfavoritar os 8 e favoritar os 8 de novo deixa o badge em `16`, com 8 estrelas cheias. A API devolveu `count` correto em toda a sequência: `1..8`, depois `7..0`, depois `1..8`. Na exploração manual, o badge chegou a `18`. Print: `evidencias/bug-contador-favoritos-3-maior-que-catalogo.png`.

### [BUG-15] Manual exibe a capacidade do tanque 10 vezes menor que a real
- Severidade: Média
- Onde: Tela do manual, linha "Capacidade do tanque" (`data-testid="spec-fuel-tank"`)
- Passos para reproduzir:
  1. Fazer login e clicar em "Ver manual" no Chevrolet Onix.
  2. Ver a seção "Fluidos", linha "Capacidade do tanque".
- Resultado esperado: exibir o valor retornado pela API, `44 L`.
- Resultado obtido: exibe `4,4 L`. O valor aparece dividido por 10 em todos os 8 veículos.
- Evidência: `GET /api/vehicles/:id/specs` comparado com a tela, em 07/12/2026.
  ```
  veículo          API fuelTankLiters   tela
  Chevrolet Onix   44                   4,4 L
  Chevrolet Cruze  52                   5,2 L
  Fiat Argo        48                   4,8 L
  Volkswagen Gol   55                   5,5 L
  Ford Ka          42                   4,2 L
  Hyundai HB20     50                   5 L
  Toyota Corolla   50                   5 L
  Renault Kwid     38                   3,8 L
  ```
  Print: `evidencias/manual-onix.png`.
- Observação: a API está correta, então o defeito é só de exibição. Um tanque de 4,4 L é implausível para qualquer carro de passeio.

### [BUG-16] Capacidade de óleo do Fiat Argo com valor implausível (45 L)
- Severidade: Média
- Onde: `GET /api/vehicles/3/specs` (`engineOil.capacityLiters`) e tela do manual do Fiat Argo
- Passos para reproduzir:
  1. `curl -s "$BASE/vehicles/3/specs"`
  2. Na tela, abrir "Ver manual" do Fiat Argo e ver a linha "Óleo do motor".
- Resultado esperado: capacidade coerente com um motor 1.3, na faixa dos outros veículos do catálogo (3,2 L a 4,5 L).
- Resultado obtido: `"engineOil":{"type":"5W-40","capacityLiters":45}`. A tela exibe "5W-40 · 45 L". Os outros 7 veículos ficam entre 3.2 e 4.5. O valor parece ter perdido a casa decimal (4.5).
- Evidência: resposta da API acima e print `evidencias/manual-argo.png`.
- Observação: é o mesmo tipo de defeito do BUG-04 (dado técnico implausível no manual). Este fica como Média porque o erro é grosseiro demais para passar despercebido por um mecânico. O torque de 200 Nm, por outro lado, pode ser aplicado e danificar a peça.

### [BUG-17] Busca do catálogo diferencia maiúsculas de minúsculas
- Severidade: Alta. A busca é a função principal da tela inicial. Na correria da oficina, quem procura um Onix digita sem se preocupar com maiúsculas ("onix"), recebe "Nenhum veículo encontrado." e pode concluir que o manual não existe no catálogo.
- Onde: Tela de catálogo, campo "Buscar por marca ou modelo..." (`data-testid="search-input"`)
- Passos para reproduzir:
  1. Fazer login.
  2. Digitar `onix` na busca.
  3. Repetir com `Onix`.
- Resultado esperado: a busca ignora maiúsculas e minúsculas, e `onix`, `Onix` e `ONIX` encontram o Chevrolet Onix.
- Resultado obtido: só a grafia exata funciona. `onix` mostra "Nenhum veículo encontrado.".
- Evidência (lida da tela com Playwright, em 07/12/2026):
  ```
  "Onix" -> Chevrolet Onix       "onix" / "ONIX"  -> nenhum
  "Chevrolet" -> Onix, Cruze     "chevrolet"      -> nenhum
  "Argo" -> Fiat Argo            "argo"           -> nenhum
  "HB20" -> Hyundai HB20         "hb20"           -> nenhum
  "Onix " (espaço no fim) -> nenhum
  ```
  Prints: `evidencias/bug-busca-minusculas-onix.png` (sem resultado) e `evidencias/bug-busca-Onix-ok.png` (com resultado).
- Observação: a busca é feita só no front, sem nenhuma chamada à API ao digitar. O espaço no fim do termo também não é removido.

### [BUG-18] Quilometragem fora de 0–999999 é aceita como Concluída (viola RN01)
- Severidade: Alta
- Onde: Tela "Realizar revisão", `POST /api/vehicles/:id/revisions` e `PUT /api/revisions/:id` (ao concluir)
- Passos para reproduzir:
  1. `POST $BASE/vehicles/1/revisions` com `{"status":"completed","date":"2024-05-10","type":"preventiva","oilChanged":false,"mileage":-1}`.
  2. Repetir com `mileage` igual a `1000000`, `99999999` e `true`.
  3. Criar um rascunho e concluí-lo via `PUT` com `"mileage":-5`.
- Resultado esperado: `4xx` com erro de validação. A RN01 exige um inteiro de 0 a 999999.
- Resultado obtido: todas as chamadas são aceitas e a revisão fica Concluída. O booleano `true` é convertido em `1`.
- Evidência (07/12/2026):
  ```
  mileage=-1        -> 201 {"id":97,"mileage":-1,...,"status":"completed"}
  mileage=1000000   -> 201 {"id":98,"mileage":1000000,...,"status":"completed"}
  mileage=99999999  -> 201 {"id":99,"mileage":99999999,...,"status":"completed"}
  mileage=true      -> 201 {"id":100,"mileage":1,...,"status":"completed"}
  PUT /revisions/112 {"status":"completed","mileage":-5,"date":"2024-05-10","type":"preventiva"} -> 200 {...,"mileage":-5,"status":"completed"}
  ```
- Pela tela (07/12/2026): com data 10/05/2024 e tipo Preventiva, digitar `-1` ou `1000000` e clicar em "Concluir revisão" salva sem nenhuma mensagem. O histórico mostra "Preventiva 10/05/2024 · -1 km Concluída". Print: `evidencias/ui-rn01-km-negativo.png`. Já `1.5` é bloqueado com "Quilometragem deve ser um número inteiro".
- Exploração manual (07/12/2026): também reproduzi o defeito à mão. Numa nova revisão pela tela, informei a quilometragem `-90` e a revisão foi salva com a quilometragem negativa, sem nenhuma mensagem de validação.
- Observação: `1.5`, `"abc"`, `null` e `""` são recusados corretamente (`400`). Ou seja, a API valida o tipo, mas não a faixa.

### [BUG-19] Data inexistente ou fora do formato é aceita (viola RN02)
- Severidade: Média
- Onde: `POST /api/vehicles/:id/revisions`
- Passos para reproduzir:
  1. `POST` de revisão concluída válida com `"date":"2024-02-30"`.
  2. Repetir com `"2023-02-29"` (2023 não é bissexto) e `"10/05/2024"`.
- Resultado esperado: `400` com erro de data inválida. A data precisa ser uma data real para que a regra "nunca no futuro" faça sentido.
- Resultado obtido: `201`, e a string é gravada como veio.
- Evidência (07/12/2026):
  ```
  date=2024-02-30  -> 201 {"id":102,...,"date":"2024-02-30",...,"status":"completed"}
  date=2023-02-29  -> 201 {"id":103,...,"date":"2023-02-29",...,"status":"completed"}
  date=10/05/2024  -> 201 {"id":104,...,"date":"10/05/2024",...,"status":"completed"}
  ```
- Observação: `"abc"`, `"2024-13-45"` e `""` são recusados. A validação parece checar só o padrão, sem conferir se o dia existe naquele mês. Pela tela, o `<input type="date">` impede essas datas, então o defeito aparece pela API.

### [BUG-20] Troca de óleo marcada sem tipo e/ou quantidade é aceita (viola RN04)
- Severidade: Alta
- Onde: Tela "Realizar revisão" e `POST /api/vehicles/:id/revisions`
- Passos para reproduzir:
  1. `POST` de revisão concluída válida com `"oilChanged":true,"oilType":"5W-30","oilQuantity":null`.
  2. Repetir com `"oilType":"","oilQuantity":3.5`, depois com os dois vazios e depois sem os campos.
- Resultado esperado: `400`. A RN04 exige tipo e quantidade quando há troca de óleo.
- Resultado obtido: `201` em todos os casos, com a revisão Concluída.
- Evidência (07/12/2026):
  ```
  oilType "5W-30", oilQuantity null -> 201 {"id":105,"oilChanged":true,"oilType":"5W-30","oilQuantity":null,...,"status":"completed"}
  oilType "",      oilQuantity 3.5  -> 201 {"id":106,"oilChanged":true,"oilType":"","oilQuantity":3.5,...}
  oilType "",      oilQuantity null -> 201 {"id":107,"oilChanged":true,"oilType":"","oilQuantity":null,...}
  sem oilType/oilQuantity           -> 201 {"id":108,"oilChanged":true,"oilType":"","oilQuantity":null,...}
  ```
- Pela tela (07/12/2026): marcar "Houve troca de óleo", deixar tipo e/ou quantidade vazios e clicar em "Concluir revisão" salva sem mensagem. O histórico exibe "Óleo: não informado · — L" com status Concluída. Print: `evidencias/ui-rn04-oleo-sem-tipo-qtd.png`.
- Observação: os limites de quantidade funcionam. `0`, `-1`, `10.01`, `11` e `"abc"` são recusados, e `0.1` e `10` são aceitos. Só a obrigatoriedade falha.

### [BUG-21] Observações acima de 300 caracteres são truncadas em silêncio (viola RN05)
- Severidade: Alta
- Onde: Tela "Realizar revisão" (campo Observações) e `POST /api/vehicles/:id/revisions`
- Passos para reproduzir:
  1. `POST` de revisão concluída válida com `notes` de 301 caracteres.
  2. Repetir com 5000 caracteres.
- Resultado esperado: `400` com erro de validação. A RN05 diz explicitamente que o texto nunca deve ser truncado em silêncio.
- Resultado obtido: `201` sem nenhum aviso, e o texto gravado tem exatamente 300 caracteres. O restante é descartado.
- Evidência (07/12/2026):
  ```
  notes com 301 caracteres  -> 201 id 109, len(notes) = 300, sem "errors"
  notes com 5000 caracteres -> 201 id 110, len(notes) = 300, sem "errors"
  ```
- Pela tela (07/12/2026): o campo Observações não tem limite (`maxlength`) e aceita os 301 caracteres digitados. Ao concluir, nenhuma mensagem aparece, e o registro gravado tem 300 caracteres (conferido via `GET /vehicles/1/revisions` da mesma sessão).
- Observação: com 299 e 300 caracteres o texto é preservado. O defeito é perda de dado sem aviso ao usuário.

### [BUG-22] Revisão concluída pode ser editada (viola RN06)
- Severidade: Alta
- Onde: Tela "Realizar revisão" (botão "Editar" do histórico) e `PUT /api/revisions/:id`
- Passos para reproduzir:
  1. Criar uma revisão concluída válida com `mileage` 50000.
  2. `PUT $BASE/revisions/:id` com `{"mileage":123}`.
  3. `GET $BASE/vehicles/1/revisions`.
- Resultado esperado: `4xx`, e o registro permanece inalterado. A RN06 diz que uma revisão concluída não pode ser editada.
- Resultado obtido: `200`, e a quilometragem passa a ser 123.
- Evidência (07/12/2026):
  ```
  PUT /api/revisions/113 {"mileage":123} -> 200 {"id":113,"mileage":123,...,"status":"completed","updatedAt":"2026-12-07T17:16:53.892Z"}
  ```
- Pela tela (07/12/2026): concluir uma revisão com 50000 km e clicar em "Editar" no item. O formulário entra em "Editando revisão #232". Trocar o km para 123 e clicar em "Concluir revisão" salva sem aviso, e o histórico passa a mostrar "Preventiva 10/05/2024 · 123 km Concluída". Print: `evidencias/ui-rn06-concluida-editada.png`.

### [BUG-23] Revisão concluída pode voltar a rascunho (viola RN06)
- Severidade: Alta
- Onde: Tela "Realizar revisão" (botão "Editar" do histórico) e `PUT /api/revisions/:id`
- Passos para reproduzir:
  1. Criar uma revisão concluída válida.
  2. `PUT $BASE/revisions/:id` com `{"status":"draft"}`.
  3. `GET $BASE/vehicles/1/revisions`.
- Resultado esperado: `4xx`, e o status continua `completed`.
- Resultado obtido: `200`, e o status passa a `draft`. A partir daí ela pode ser editada livremente e concluída de novo com outros dados.
- Pela tela (07/12/2026): clicar em "Editar" numa revisão Concluída e depois em "Salvar rascunho" muda o item para "Rascunho". A API confirma `{"id":232,"status":"draft","mileage":123}`. Print: `evidencias/ui-rn06-concluida-virou-rascunho.png`.
- Evidência (07/12/2026):
  ```
  PUT /api/revisions/113 {"status":"draft"} -> 200 {"id":113,...,"status":"draft",...}
  GET /api/vehicles/1/revisions             -> item 113: status "draft", mileage 123
  ```

### [BUG-24] Histórico ordena pela ordem de cadastro, não pela data da revisão (viola RN06)
- Severidade: Média
- Onde: Tela "Realizar revisão", seção "Histórico de revisões", e `GET /api/vehicles/:id/revisions`
- Passos para reproduzir:
  1. No Chevrolet Onix, concluir três revisões nesta ordem: data 01/03/2024, depois 01/01/2023, depois 01/06/2024.
  2. Ver o histórico.
- Resultado esperado: "mais recentes primeiro" pela data da revisão, ou seja, 01/06/2024 → 01/03/2024 → 01/01/2023.
- Resultado obtido: a lista segue a ordem de cadastro, da mais nova para a mais antiga: 01/06/2024 → **01/01/2023** → 01/03/2024. A API devolve a mesma ordem.
- Evidência (07/12/2026):
  ```
  tela: ["Preventiva 01/06/2024 · 3 km", "Preventiva 01/01/2023 · 2 km", "Preventiva 01/03/2024 · 1 km"]
  API : ["2024-06-01", "2023-01-01", "2024-03-01"]
  ```
  Print: `evidencias/ui-rn06-ordem-historico.png`.
- Observação: explica o item de 12/01/3500 aparecendo antes do de 31/05/1000 no print original. Os dois tinham sido cadastrados nessa ordem. Interpretei "mais recentes" como data da revisão, que é a informação que o mecânico consulta.

### [BUG-25] API não exige autenticação e o token do login é fixo
- Severidade: Alta
- Onde: `GET/POST/DELETE /api/favorites`, `GET/POST /api/vehicles/:id/revisions`, `PUT /api/revisions/:id` e demais endpoints
- Passos para reproduzir:
  1. `POST $BASE/login` duas vezes com as credenciais válidas, e uma vez com senha errada.
  2. Sem fazer login, chamar `GET $BASE/favorites`, `POST $BASE/favorites` e `POST $BASE/vehicles/1/revisions` sem header `Authorization`.
  3. Repetir com `Authorization: Bearer token-falso`.
  4. Repetir sem `X-Session-Id`.
- Resultado esperado: os endpoints de dados do usuário exigem um token válido emitido pelo login (`401` sem token ou com token inválido), e cada login gera um token próprio.
- Resultado obtido: o login devolve sempre o mesmo token (`session-token-1`), que nenhum endpoint exige nem valida. Todas as chamadas respondem `200`/`201` sem login, sem token e com token falso. Sem `X-Session-Id`, os dados caem num espaço compartilhado por todos os clientes. O próprio front nunca envia `Authorization`: a "sessão" é só o `die_sid` gerado no navegador.
- Evidência (07/12/2026):
  ```
  POST /api/login (2x, senha certa)  -> {"token":"session-token-1",...}
  POST /api/login (senha "qualquer") -> {"token":"session-token-1",...}
  GET  /api/favorites  (sem login/token/sid)     -> 200
  POST /api/favorites  {"vehicleId":3} (idem)    -> 201 {"vehicleId":3,"count":1}
  POST /api/vehicles/1/revisions {"status":"draft","mileage":1} (idem) -> 201 {"id":224,...}
  GET  /api/favorites  Authorization: Bearer token-falso -> 200
  ```
- Observação: o PDF manda enviar `X-Session-Id` nas chamadas externas, mas não diz que os endpoints dispensam o token. Somado ao BUG-01, qualquer pessoa lê e altera favoritos e revisões de qualquer sessão cujo `X-Session-Id` conheça ou adivinhe.

### [BUG-26] Rota inexistente da API responde 200 com o HTML do app
- Severidade: Baixa
- Onde: `GET /api/*` (qualquer rota não mapeada)
- Passos para reproduzir:
  1. `curl -si $BASE/naoexiste`
  2. `curl -si $BASE/vehicles/1/naoexiste`
- Resultado esperado: `404` em JSON (`{"error":"..."}`), como o resto da API.
- Resultado obtido: `200` com `Content-Type: text/html`, devolvendo o `index.html` da tela. Um cliente da API recebe "sucesso" com um corpo que não é JSON.
- Evidência (07/12/2026):
  ```
  GET /api/naoexiste            -> 200 text/html; charset=UTF-8  <!doctype html><html lang="pt-BR">...
  GET /api/vehicles/1/naoexiste -> 200 text/html; charset=UTF-8  <!doctype html>...
  POST /api/logout              -> 404 text/html  "Cannot POST /api/logout"
  ```
- Observação: em `POST` a rota inexistente dá `404`, mas em HTML (página padrão do Express). Em `GET` o fallback da SPA captura até as rotas de `/api`.

---

## Observações (não são bugs)

- **Grafia do tipo "inspeção":** o PDF escreve `inspeção`, mas o valor aceito pela API é `inspecao`, sem acento. É o mesmo valor enviado pelo `<select>` da tela, que exibe o rótulo "Inspeção". `inspeção` com acento recebe `400 {"errors":["Tipo de revisão inválido"]}`. Tratei `inspecao` como o valor do contrato e não como defeito, porque tela e API são coerentes entre si.
- **"4e" no histórico:** era o texto das observações. O item do histórico exibe as observações abaixo da data (ex.: "Concluída obs visível?"). Não é defeito de exibição.
- **Recarregar a página (F5) volta para o login:** o front não guarda nenhum estado de login, só o `die_sid` em `localStorage`. Depois do novo login, favoritos e revisões continuam lá. É incômodo de usabilidade, mas o enunciado não define persistência de sessão, então não registrei como bug.
- **"Sair" não chama a API:** o logout só troca de tela e limpa os campos. O `die_sid` continua no navegador, e quem entrar de novo naquele navegador vê os mesmos favoritos. É consequência direta do BUG-25 (não há sessão no servidor para invalidar).
- **"← Voltar" do manual aberto pela tela de Favoritos leva ao Catálogo**, não de volta a Favoritos. É uma pequena inconsistência de navegação, mas não viola nenhuma regra do enunciado.
- **Busca com acentos:** nenhum veículo do catálogo tem acento na marca ou no modelo, então o caso não se aplica. Os casos de maiúsculas/minúsculas e espaços estão no BUG-17.
- **Quilometragem como string:** `"mileage":"500"` é aceito e convertido para `500`. A própria tela envia os números como string (`"mileage":"45000"`), então isso é o comportamento esperado do contrato.

---

## Pendente de verificação

Nada pendente. Os itens desta seção foram verificados em 07/12/2026:
- Autenticação nos demais endpoints → BUG-25.
- RN01 a RN06 pela UI → confirmados na tela os BUG-18, BUG-20, BUG-21, BUG-22 e BUG-23. A tela bloqueia km decimal e quantidade de óleo fora de 0–10.
- Ordem do histórico → BUG-24.
- Recarregar a página desloga e texto "4e" → ver "Observações (não são bugs)".
