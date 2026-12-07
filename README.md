# Doutor-IE · Teste técnico de QA (Playwright + TypeScript)

Automação E2E (UI) e de API do sandbox **Doutor-IE**, mais o relatório de bugs.

## Estrutura

```
RELATORIO-DE-BUGS.md          relatório da Parte 1
DIARIO-DE-IA.md               uso de IA
playwright.config.ts          projetos "ui" e "api"
tests/
  support/                    dados de teste e helpers de API
  ui/                         E2E: login, catálogo, favoritos, revisões (+ page objects)
  api/                        contrato de login/veículos/favoritos e RN01–RN06
```

## Pré-requisitos

- Node 18+
- O executável do Doutor-IE **rodando** em `http://localhost:3000` (mantenha a janela aberta)

## Como executar

```bash
npm install
npx playwright install chromium

npm test                # tudo
npm run test:ui         # só UI
npm run test:api        # só API (inclui RN01–RN06)
npm run test:stable     # tudo, exceto os testes que expõem bugs conhecidos
npm run test:bugs       # só os testes marcados @known-bug
npm run report          # abre o relatório HTML
```

Outra URL: `BASE_URL=http://localhost:4000 npm test`.

> **Estado em memória:** reinicie o executável antes de uma rodada completa. Os testes de API
> usam `X-Session-Id` único por teste/arquivo para isolar favoritos e revisões, mas a UI
> (login `qa@doutor-ie.com`) compartilha a sessão do navegador e a contagem de favoritos.

## Como ler os resultados

- **Testes marcados `@known-bug` e com `[BUG-XX]` no título** descrevem o comportamento
  **correto** esperado e **falham de propósito** enquanto o defeito existir. O `BUG-XX`
  do título aponta o item correspondente em `RELATORIO-DE-BUGS.md`.
- Testes de `tests/api/revisions.rn.spec.ts` cobrem **RN01–RN06**. Falhas fora dos
  `@known-bug` são **desvios novos**: devem ser registrados no relatório.
- `npm run test:stable` deve ficar verde quando só existirem os bugs já conhecidos.

## Mapa teste → bug

| Bug | Teste(s) |
|---|---|
| BUG-01 login sem validar senha | `auth.spec.ts`, `catalog.spec.ts` |
| BUG-02 data futura aceita | `revisions.rn.spec.ts` (RN02), `revisions.spec.ts` |
| BUG-03 paginação | `vehicles.spec.ts` |
| BUG-04 torque da vela | `vehicles.spec.ts` |
| BUG-05 veículo inexistente 200 `{}` | `vehicles.spec.ts` |
| BUG-06/07/11 favoritos | `favorites.spec.ts` |
| BUG-08 `limit` alto | `vehicles.spec.ts` |

## Técnicas aplicadas

Valores-limite (km 0/999999/1000000, óleo 0/0.1/10/10.01, notas 299/300/301),
particionamento de equivalência (tipos, datas, tipos de dado inválidos), transição de
estados (rascunho → concluída, concluída bloqueada) e testes de contrato/status.

## Ajuste de seletores

Os seletores da UI ficam em `tests/ui/pages.ts`. Se a tela mudar, ajuste apenas lá.
