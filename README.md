# Doutor-IE · Teste técnico de QA (Playwright + TypeScript)

Relatório de bugs e automação de UI (E2E) e API do sandbox **Doutor-IE**, um app de manuais técnicos de veículos.

| Entrega | Onde |
|---|---|
| Parte 1 · Relatório de bugs | [`RELATORIO-DE-BUGS.md`](RELATORIO-DE-BUGS.md): 25 bugs ativos e 1 retirado após revisão, com evidência real e prints em [`evidencias/`](evidencias) |
| Parte 2 · Automação Playwright | [`tests/`](tests): UI (obrigatório) e API (bônus) |
| Parte 3 · RN01–RN06 (revisões) | `tests/ui/revisions.spec.ts` (pela tela) e `tests/api/revisions.rn.spec.ts` (pela API) |
| Uso de IA | [`DIARIO-DE-IA.md`](DIARIO-DE-IA.md) |

## Pré-requisitos

- Node.js 20 ou mais novo (testado com Node 24).
- O executável do Doutor-IE **rodando** em `http://localhost:3000`, com a janela aberta durante os testes.

### Como subir o app (macOS Apple Silicon)

```bash
chmod +x ./Doutor-IE-QA-test-macos-arm64
xattr -d com.apple.quarantine ./Doutor-IE-QA-test-macos-arm64
./Doutor-IE-QA-test-macos-arm64
```

Se o terminal mostrar `zsh: killed`, assine o binário localmente com `codesign --force --sign - ./Doutor-IE-QA-test-macos-arm64` e rode de novo. Para Windows e Linux, siga o PDF do desafio.

> Os dados ficam em memória. Reiniciar o executável zera favoritos e revisões.

## Como executar

```bash
npm install
npx playwright install chromium

npm run test:stable   # suíte estável: deve terminar 100% verde
npm run test:bugs     # só os testes @known-bug: devem falhar (um por defeito)
npm test              # tudo
npm run test:ui       # só UI
npm run test:api      # só API
npm run test:headed   # UI com o navegador visível
npm run report        # abre o relatório HTML da última execução
```

Para apontar para outra URL: `BASE_URL=http://localhost:4000 npm test`.

**Números atuais:** 123 testes, sendo 70 estáveis (verdes) e 53 `@known-bug`. A UI tem 36 testes e a API tem 87.

## Como ler os resultados

- **`@known-bug` + `[BUG-XX]` no título:** o teste descreve o comportamento **correto** e **falha de propósito** enquanto o defeito existir. O `BUG-XX` aponta para o item do relatório, e o corpo do teste tem o comentário "Expõe o BUG-XX".
- **`npm run test:stable`** exclui os `@known-bug` e precisa ficar verde. Se falhar, é regressão ou desvio novo, e vira um bug novo no relatório.
- **`npm run test:bugs`** precisa falhar em todos. Se algum `@known-bug` passar, o bug foi corrigido ou o teste ficou fraco. Nos dois casos, investigue o teste.

## Isolamento e estabilidade

- **API:** cada arquivo ou teste usa um `X-Session-Id` próprio, então favoritos e revisões não se misturam.
- **UI:** cada teste abre um contexto de navegador novo, e o app gera um `die_sid` novo para ele. Cada teste começa sem favoritos e sem revisões.
- **Execução serial** (`workers: 1`), porque o app guarda estado em memória.
- **Sem `retry`:** instabilidade foi tratada na causa. `RevisionPage.submit()` espera o histórico ser redesenhado, ou o erro aparecer, antes de qualquer asserção.

## Estrutura

```
RELATORIO-DE-BUGS.md     relatório da Parte 1 (formato [BUG-XX] do PDF)
DIARIO-DE-IA.md          uso de IA
evidencias/              prints dos bugs de tela
playwright.config.ts     projetos "ui" e "api"
tests/
  support/               dados de teste (credenciais, datas, payload válido) e helpers de API
  ui/
    pages.ts             page objects (seletores via data-testid do app)
    catalog.spec.ts      login, busca, ordenação, fluxo feliz
    favorites.spec.ts    favoritos e contador do menu
    manual.spec.ts       especificações do manual x API
    revisions.spec.ts    RN01–RN06 pela tela
  api/
    auth.spec.ts         login e autenticação dos endpoints
    vehicles.spec.ts     contrato, paginação e dados técnicos
    favorites.spec.ts    favoritos
    revisions.rn.spec.ts RN01–RN06 pela API
```

## Cobertura obrigatória do PDF

| Exigência | Teste |
|---|---|
| Fluxo feliz: login → abrir manual → favoritar | `catalog.spec.ts` › "fluxo feliz: login → abrir manual → favoritar" |
| Negativo: login inválido | `catalog.spec.ts` › "negativo: login com e-mail inexistente exibe erro e não entra" |
| Borda: busca sem resultado | `catalog.spec.ts` › "borda: busca sem resultado não lista veículos" |
| RN01–RN06 pela UI e pela API | `revisions.spec.ts` e `revisions.rn.spec.ts` |

## Mapa teste → bug

| Bug | Severidade | Teste(s) que expõem |
|---|---|---|
| BUG-01 login aceita senha errada/ausente | Crítica | `api/auth.spec.ts`, `ui/catalog.spec.ts` |
| BUG-02 data futura aceita (RN02) | Alta | `api/revisions.rn.spec.ts` (POST e PUT), `ui/revisions.spec.ts` |
| BUG-03 paginação pula a primeira página | Média | `api/vehicles.spec.ts` |
| BUG-04 torque da vela do Onix (200 Nm) | Alta | `api/vehicles.spec.ts` |
| BUG-05 veículo inexistente → 200 `{}` | Média | `api/vehicles.spec.ts` |
| BUG-06 favorito duplicado | Média | `api/favorites.spec.ts` |
| BUG-07 favorito com id inexistente/inválido | Média | `api/favorites.spec.ts` |
| BUG-08 `limit` alto → lista vazia | Média | `api/vehicles.spec.ts` |
| BUG-09 data no ano 1000 aceita | Baixa | sem teste: nenhuma RN define data mínima |
| BUG-10 paginação inválida inconsistente | Baixa | `api/vehicles.spec.ts` |
| BUG-11 remover favorito inexistente → 200 | Baixa | `api/favorites.spec.ts` |
| ~~BUG-12~~ | retirado | sem teste: retirado após revisão (ver relatório) |
| BUG-13 ordenação por ano só no 1º clique | Média | `ui/catalog.spec.ts` |
| BUG-14 contador de favoritos não diminui | Média | `ui/favorites.spec.ts` |
| BUG-15 tanque exibido 10x menor | Média | `ui/manual.spec.ts` |
| BUG-16 óleo do Argo com 45 L | Média | `ui/manual.spec.ts`, `api/vehicles.spec.ts` |
| BUG-17 busca diferencia maiúsculas | Alta | `ui/catalog.spec.ts` |
| BUG-18 km fora de 0–999999 (RN01) | Alta | `api/revisions.rn.spec.ts`, `ui/revisions.spec.ts` |
| BUG-19 data inexistente/fora do formato (RN02) | Média | `api/revisions.rn.spec.ts` |
| BUG-20 óleo sem tipo/quantidade (RN04) | Alta | `api/revisions.rn.spec.ts`, `ui/revisions.spec.ts` |
| BUG-21 observações truncadas em 300 (RN05) | Alta | `api/revisions.rn.spec.ts`, `ui/revisions.spec.ts` |
| BUG-22 concluída pode ser editada (RN06) | Alta | `api/revisions.rn.spec.ts`, `ui/revisions.spec.ts` |
| BUG-23 concluída volta a rascunho (RN06) | Alta | `api/revisions.rn.spec.ts`, `ui/revisions.spec.ts` |
| BUG-24 histórico pela ordem de cadastro (RN06) | Média | `api/revisions.rn.spec.ts`, `ui/revisions.spec.ts` |
| BUG-25 API sem autenticação, token fixo | Alta | `api/auth.spec.ts` |
| BUG-26 rota inexistente → 200 com HTML | Baixa | `api/vehicles.spec.ts` |

## Técnicas aplicadas

- **Valores-limite:** km -1/0/1/999998/999999/1000000; óleo 0/0.1/10/10.01/11; observações 299/300/301; data de hoje, ontem e amanhã.
- **Particionamento de equivalência:** tipos válidos e inválidos, datas inexistentes e fora do formato, tipos de dado errados (`true`, `"abc"`, `null`).
- **Transição de estados:** rascunho → editado → concluído (permitido); concluído → editado e concluído → rascunho (proibidos).
- **Contrato e status da API:** formato das respostas, 4xx esperados, autenticação e rotas inexistentes.
- **Comparação tela × API:** o manual e o contador de favoritos são conferidos contra o que a API retorna.
