# Migração do front para Nuxt + Nuxt UI

Decidido em 10/12/2026: **todo o front** (vitrine, login e cadastro, app do Financeiro, painel do cliente e telas do Dev) passa para um app **Nuxt 4 + Nuxt UI 4**. O **Payload continua como backend** (collections, regras de acesso, hooks de estoque, migrações, rotas próprias em `src/app/(payload)/api`), consumido pela REST. O admin nativo do Payload fica só como bastidor do Dev.

## Arquitetura

```
navegador ──► web (Nuxt, domínio público)
                ├─ páginas Vue/Nuxt UI (SSR)
                └─ routeRules proxy ──► Payload (Next) /api/**, /admin/**, /_next/**,
                                         /loja/:slug/{fotos,logo,fundo}
```

- **Um domínio.** O Nuxt atende tudo e repassa ao Payload pelo servidor (Nitro `routeRules.proxy`). O cookie `payload-token` continua `httpOnly`, mesmo site, sem CORS.
- **CSRF.** O Payload aceita o cookie quando o `Origin` está em `csrf` (de `NEXT_PUBLIC_SERVER_URL`). Esta variável passa a ser o endereço **público do Nuxt**; o proxy preserva o `Origin` do navegador.
- **Leituras no SSR.** O servidor do Nuxt fala direto com o Payload (`NUXT_PAYLOAD_URL`) repassando o cookie do pedido; no navegador, pelo próprio domínio (proxy).
- **Dados que hoje saem da API local em React Server Components** (Início do Dev, painéis, vitrine, opções do cliente) ganham rotas JSON no Payload, em `src/app/(payload)/api/<área>/…`, reaproveitando as funções de dados que já existem e o `contextoDaRota`. Toda rota nova ganha teste de integração (acesso com `overrideAccess: false`).
- **Pasta.** O app novo fica em `web/` (package.json próprio, Node 24). O Payload segue na raiz enquanto as telas React são retiradas fase a fase.
- **Render.** Dois serviços web: `estoque` (Payload, já existe) e `estoque-web` (Nuxt, recebe o domínio). No plano gratuito, os dois dormem: o primeiro acesso pode acordar os dois.

## Visual

O tema do Nuxt UI (`web/app/app.config.ts` + `web/app/assets/css/main.css`) parte da revisão de design:
uma escala de verde só (`primary`), cores de status com 4,5:1 nos dois temas, tipografia de sistema (SF Pro / Segoe UI Variable), raios e espaços do Nuxt UI. Uma marca única (selo "E" + nome) em todas as portas. Claro/escuro pelo `useColorMode`. A vitrine mantém a cor, a fonte e o fundo de cada loja por variáveis CSS.

## Fases

Cada fase termina com as telas antigas removidas do Next, testes passando e o CI verde.

| Fase | Escopo | Rotas JSON novas no Payload | Estado |
|---|---|---|---|
| 0 | `web/` com Nuxt UI, tema, proxy, CI e serviço no Render | — | em andamento |
| 1 | Vitrine: `/`, `/loja/:slug`, `/loja/:slug/produto/:id` | `api/vitrine/lojas`, `api/vitrine/lojas/:slug`, `api/vitrine/lojas/:slug/produtos/:id` | em andamento |
| 2 | Acesso: login, esqueci/redefinir senha, cadastro por convite, primeiro acesso, sessão e "manter conectado" | `users/me` (já existe), `minha-conta`, `convites/resgatar` (já existem) | — |
| 3 | App do Financeiro (Início, Assistente, Planilha, Ajustes; temas, lançamentos, gráficos) | `api/financeiro/lojas/:id` (resumo do mês e previsões) | — |
| 4 | Painel do cliente: Minhas lojas, painel de estoque, movimentações, relatório, planilhas Excel, produtos e fotos, categorias, marca da loja (logo com recorte, cores, fontes, fundo), conta | `api/estoque/painel`, `api/lojas/:id/preparacao` | — |
| 5 | Telas do Dev: Início, módulos, clientes, opções do cliente, novo cliente, planos, convites, contas, histórico de acessos, busca ⌘K | `api/inicio`, `api/clientes/:id`, `api/modulos/:modulo` | — |
| 6 | Limpeza: admin do Payload só para o Dev, retirar componentes React do `importMap`, aviso de versão e skeletons no Nuxt, e2e reescritos contra o Nuxt | — | — |

## Decisões em aberto

- **Tema "Apple" do Financeiro**: a revisão de design mostrou que é quase igual ao Padrão. Na fase 3, ou ganha identidade, ou sai.
- **Admin nativo do Payload para o Dev**: manter em `/admin` como bastidor ou fechar de vez na fase 6.

## Desenvolvimento local

```powershell
npm run dev -- --hostname 127.0.0.1 --port 3018      # Payload (API)
npm --prefix web run dev                             # Nuxt em http://localhost:3000, repassando para 3018
```

Na fase 2 (login pelo Nuxt), `NEXT_PUBLIC_SERVER_URL` do `.env` passa a ser `http://localhost:3000`.
