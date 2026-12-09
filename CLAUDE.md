# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Plataforma multi-loja (Next.js 16 + Payload CMS 3 + PostgreSQL) com painel administrativo, vitrine pública por loja e controle de estoque. Código, identificadores, mensagens e UI são em português — mantenha esse padrão.

## Comandos

Node `^24.22.3` (ver `.nvmrc`). Banco local via Compose em `127.0.0.1:55487` (`docker compose up -d postgres`). Copie `.env.example` para `.env` e preencha `PAYLOAD_SECRET`, `ESTOQUE_DEMO_PASSWORD` (≥ 12 caracteres) e `ESTOQUE_DEMO_LOCAL=1`.

```powershell
npm run seed:demo                                  # cria lojas/usuários de demonstração (idempotente)
npm run seed:financeiro                            # cliente só do financeiro financeiro@estoque.test (Café Ponto) com 6 meses passados e 18 futuros de lançamentos; recria os lançamentos
npm run dev -- --hostname 127.0.0.1 --port 3018    # porta esperada por NEXT_PUBLIC_SERVER_URL
npm run typecheck
npm test                                           # testes de integração; exige o banco local no ar
npm run generate:types                             # após alterar collections → atualiza src/payload-types.ts
npm run generate:importmap                         # após adicionar/renomear componentes referenciados por caminho no config
npm run estoque:inicializar                        # bancos com produtos antigos: saldo inicial + SKUs ausentes (idempotente)
```

Não há lint configurado. Para rodar um teste só: `npx tsx --test --test-force-exit --test-name-pattern "<trecho do nome>" tests/lojas.int.test.ts`.

Os testes (`node:test` via `tsx`) sobem o Payload de verdade contra o banco local e chamam `ensureDemoData` do seed. O seed (`src/scripts/seed-demo.ts`) recusa rodar fora de `ESTOQUE_DEMO_LOCAL=1` + banco `estoque_demo` em localhost:55487 — esse guarda é intencional.

Contas de demonstração: `dev@dev.com` (todas as lojas), `admin.norte@estoque.test` e `admin.sul@estoque.test`, com a senha de `ESTOQUE_DEMO_PASSWORD`.

## Arquitetura

- **`src/payload.config.ts`** é o centro: registra collections, componentes do admin (por string de caminho relativa a `src/`, ex.: `'/estoque/painel/PainelEstoque'`, resolvidos via `src/app/(payload)/admin/importMap.js`), i18n só em `pt` (`src/painel-idioma.ts`) e o `multiTenantPlugin`.
- **Multi-tenant**: a collection `tenants` é a "loja". Usuários têm `role` `dev` (plataforma, acessa todas as lojas — `isDev` em `src/lojas/collections.ts`) ou `admin` (só as lojas vinculadas). O isolamento entre lojas é feito pelo plugin + funções de `access`; os testes de integração verificam exatamente isso, sempre com `overrideAccess: false` e um `user`. Novas regras de acesso devem ganhar teste ali.
- **Controle de acesso por prazo** (`src/acessos/`): contas podem ter acesso limitado/suspenso com data em horário de Brasília; `funcionarioComAcesso` é a checagem usada pelo `access` das collections do painel. Alterações ficam em `historico-acessos`.
- **Convites** (`src/convites/`): Dev gera link de uso único (72h); `/cadastro` resgata e cria usuário + loja. A origem vem de `NEXT_PUBLIC_SERVER_URL`, que também alimenta o `csrf` do Payload.
- **Estoque** (`src/estoque/`): o saldo vive em `products.estoque`, mas toda mudança é auditada em `movimentacoes-estoque` pelos hooks de `movimentacoes.ts` (entrada/saída/ajuste/inicial, transferência de loja, exclusão). Movimentações rodam em transação PostgreSQL com lock (`travarEstoque`) — não altere saldo por fora desse fluxo. O motivo/tipo chegam via `req.context`. Painel de estoque é uma view customizada do admin em `/admin/estoque`; planilhas Excel (`xlsx` via CDN SheetJS) e relatório PNG/Excel ficam em `painel/` e `planilhas/`.
- **Módulos por cliente** (`src/lojas/modulos.ts`): cada loja (tenant) contrata "Loja e estoque" (`usaLoja`, padrão ligado) e/ou Financeiro, na aba "Plano" visível só ao Dev. `acessoDoModulo`/`podeCriarNoModulo`/`exigirModulo` limitam produtos, categorias, imagens, movimentações e lançamentos às lojas com o módulo; vitrine e painel de estoque ignoram lojas sem `usaLoja`.
- **Financeiro** (`src/financeiro/`): lançamentos a pagar/receber por loja (`lancamentos-financeiros`), liberados quando o grupo `financeiro` (ativo, prazo, plano, mensalidade) está em dia. O cliente usa o aplicativo em `/admin/financeiro/lojas/:id` (`src/financeiro/app/`, grava pela REST); a collection fica fora do menu. O app tem quatro abas no menu do rodapé (`?aba=` inicio, assistente, planilha, ajustes). As preferências (estilo Padrão/iOS 27, cor de destaque, blocos do Início) ficam no cookie `financeiro-preferencias`, por aparelho. O tema claro/escuro é o do Payload. O assistente (`assistente-servidor.ts` + `api/financeiro/assistente/[loja]`) usa o Claude e precisa de `ANTHROPIC_API_KEY`; sem a chave, a aba mostra "não ativado". Ele só propõe alterações; o cliente confirma e o app grava pela REST com o acesso dele. Em Ajustes, o cliente troca a própria senha (`api/minha-conta`, exige a senha atual) e pede troca de e-mail: o pedido vai para `users.emailSolicitado`, que o Dev vê e confirma nas opções do cliente.
- **Conta do cliente nas opções** (`src/clientes/ContaEAcesso.tsx`): o Dev troca e-mail, define senha ou gera link de redefinição (sem e-mail configurado, o link é copiado e enviado à mão) pela rota `api/contas/[id]` (só Dev, só contas `admin`); suspender/limitar usa o `EditorDeAcesso` existente.
- **Navegação sem menu lateral**: `admin.components.Nav` aponta para `src/ui/SemMenuLateral.tsx` (vazio). O Início do Dev (`src/clientes/InicioDoDev.tsx`) leva a Estoque e Financeiro e limpa a loja selecionada do plugin multi-tenant; o cliente navega pelo `MinhasLojas`. Páginas próprias têm o link `Voltar` de `GradeDeClientes.tsx`.
- **Telas do Dev por módulo** (`src/clientes/`): `/admin/estoque` e `/admin/financeiro` têm as abas Visão geral (números e "Precisam de atenção") e Clientes (`?aba=clientes`, grade ou lista), montadas com `AbasDoModulo.tsx`; `/admin/<módulo>/clientes/:id` mostra as opções do cliente e o atalho para o painel dele. Rotas com parâmetro ficam em `admin.components.views` com `exact: true`.
- **Rotas**: `src/app/(payload)` é o admin + REST/GraphQL do Payload e as rotas de API próprias (`api/convites`, `api/acessos`, `api/estoque/*`). `src/app/(vitrine)` é a loja pública (`/loja/[slug]`), que lê via `src/lojas/vitrine.ts` e expõe apenas campos públicos de lojas publicadas e produtos `publicado`; fotos e logo são servidos por rotas próprias da loja, conferindo que pertencem ao tenant.
- **Mídia**: fotos/logos gravadas em disco em `PRODUCT_MEDIA_DIR` (padrão `.local/fotos-produtos`); em produção esse diretório precisa ser persistente.
- **Preços** são inteiros em centavos (`precoCentavos`); formatação/parsing em `src/lojas/moeda.ts`.
- **UI do painel**: estilos globais do admin em `src/ui/*.css` (importados em `src/app/(payload)/layout.tsx`), seguindo diretrizes visuais da Apple (claro/escuro); componentes usam CSS Modules.
- `src/payload-types.ts` é gerado — não edite à mão.

Roadmap (pedidos, reserva, checkout) em `docs/superpowers/plans/2026-11-21-loja-estoque.md`.
