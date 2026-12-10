# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Plataforma multi-loja (Next.js 16 + Payload CMS 3 + PostgreSQL) com painel administrativo, vitrine pública por loja e controle de estoque. Código, identificadores, mensagens e UI são em português — mantenha esse padrão.

## Comandos

Node `^24.22.3` (ver `.nvmrc`). Banco local via Compose em `127.0.0.1:55487` (`docker compose up -d postgres`). Copie `.env.example` para `.env` e preencha `PAYLOAD_SECRET`, `ESTOQUE_DEMO_PASSWORD` (≥ 8 caracteres) e `ESTOQUE_DEMO_LOCAL=1`.

```powershell
npm run seed:demo                                  # cria lojas/usuários de demonstração (idempotente)
npm run seed:financeiro                            # cliente só do financeiro financeiro@estoque.test (Café Ponto) com 6 meses passados e 18 futuros de lançamentos; recria os lançamentos
npm run dev -- --hostname 127.0.0.1 --port 3018    # porta esperada por NEXT_PUBLIC_SERVER_URL
npm run typecheck
npm test                                           # testes de integração; exige o banco local no ar
npm run generate:types                             # após alterar collections → atualiza src/payload-types.ts
npm run generate:importmap                         # após adicionar/renomear componentes referenciados por caminho no config
npm run estoque:inicializar                        # bancos com produtos antigos: saldo inicial + SKUs ausentes (idempotente)
npx payload migrate:create <nome>                   # após alterar collections: migração para produção (commit junto)
npm run dev:criar -- voce@empresa.com              # cria o Dev num banco novo (produção), com DATABASE_URL e PAYLOAD_SECRET de lá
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
- **Planos** (`src/planos/`): collection `planos` (só Dev) com nome, preço e recursos por módulo (`estoque` 3 planos, `financeiro` 2, criados na primeira leitura por `planosPorId`). Cada loja guarda plano e valor por módulo (`cobrancaEstoque` e os mesmos campos dentro de `financeiro`): tipo do valor `plano`, `personalizado`, `desconto` (%) ou `cortesia`; `valorMensal` resolve o valor e alimenta receita, cartões e pendências. O Dev edita na aba Planos (`?aba=planos`) e no editor das opções do cliente. Os recursos ainda são só descritivos: nada é bloqueado por plano. O select antigo `financeiro.plano` fica oculto até uma migração.
- **Financeiro** (`src/financeiro/`): lançamentos a pagar/receber por loja (`lancamentos-financeiros`), liberados quando o grupo `financeiro` (ativo, prazo) está em dia. O cliente usa o aplicativo em `/admin/financeiro/lojas/:id` (`src/financeiro/app/`, grava pela REST); a collection fica fora do menu. O app tem quatro abas no menu do rodapé (`?aba=` inicio, assistente, planilha, ajustes). As preferências (estilo Padrão/iOS 27, cor de destaque, blocos do Início) ficam no cookie `financeiro-preferencias`, por aparelho. O tema claro/escuro é o do Payload. O assistente (`assistente-servidor.ts` + `api/financeiro/assistente/[loja]`) usa o Claude e precisa de `ANTHROPIC_API_KEY`; sem a chave, a aba mostra "não ativado". Ele só propõe alterações; o cliente confirma e o app grava pela REST com o acesso dele. Em Ajustes, o cliente troca a própria senha (`api/minha-conta`, exige a senha atual) e pede troca de e-mail: o pedido vai para `users.emailSolicitado`, que o Dev vê e confirma nas opções do cliente.
- **Conta do cliente nas opções** (`src/clientes/ContaEAcesso.tsx`): o Dev troca e-mail, define senha ou gera link de redefinição (sem e-mail configurado, o link é copiado e enviado à mão) pela rota `api/contas/[id]` (só Dev, só contas `admin`); suspender/limitar usa o `EditorDeAcesso` existente.
- **Primeiro acesso** (`CompartilharPrimeiroAcesso.tsx` + `src/acessos/primeiro-acesso/`): o Dev cria o login (`POST api/contas`) ou gera uma senha inicial (`acao: 'primeiro-acesso'`); a senha é gerada no servidor, marca `users.trocarSenha` e vira um texto com link, e-mail e senha para compartilhar. Com a marca, `ModeloDoPainel` (servidor) e o provider `ExigirSenhaNova` (telas do Payload) levam o cliente a `/admin/primeiro-acesso`, que cria a senha por `api/minha-conta` (`primeira-senha`), já entra de novo e volta para onde ia. O cliente só desmarca a flag junto com uma senha nova (`senhaPropriaCriada`).
- **Novo cliente** (`/admin/clientes/novo`, `NovoCliente.tsx` + `api/clientes`): o Dev cadastra a empresa, os módulos (loja e estoque, financeiro ou os dois) com plano e valor (`planos/CamposDeCobranca.tsx`, o mesmo do `EditorDeCobranca`) e, com e-mail, o login com senha inicial; tudo numa transação. Atalhos no topo dos módulos, no Início e na busca ⌘K.
- **Navegação**: `admin.components.Nav` aponta para `src/ui/NavegacaoDoPainel.tsx`, que só aparece para o Dev: menu lateral de vidro no computador (recolhível; a escolha fica no cookie `menu-recolhido`) e barra de abas no rodapé no celular (até 768px, com o resto em "Mais"), com a busca ⌘K; o cabeçalho do Payload some nesse caso. O cliente não tem menu: usa o cabeçalho e o `MinhasLojas`. O Início do Dev limpa a loja selecionada do plugin multi-tenant. Páginas próprias têm o link `Voltar` de `GradeDeClientes.tsx`.
- **Telas do Dev por módulo** (`src/clientes/`): `/admin/estoque` e `/admin/financeiro` têm as abas Visão geral (números e "Precisam de atenção") e Clientes (`?aba=clientes`, grade ou lista), montadas com `AbasDoModulo.tsx`; `/admin/<módulo>/clientes/:id` mostra as opções do cliente e o atalho para o painel dele. Rotas com parâmetro ficam em `admin.components.views` com `exact: true`.
- **Rotas**: `src/app/(payload)` é o admin + REST/GraphQL do Payload e as rotas de API próprias (`api/convites`, `api/acessos`, `api/estoque/*`). `src/app/(vitrine)` é a loja pública (`/loja/[slug]`), que lê via `src/lojas/vitrine.ts` e expõe apenas campos públicos de lojas publicadas e produtos `publicado`; fotos e logo são servidos por rotas próprias da loja, conferindo que pertencem ao tenant.
- **Mídia**: fotos/logos gravadas em disco em `PRODUCT_MEDIA_DIR` (padrão `.local/fotos-produtos`); em produção esse diretório precisa ser persistente.
- **Preços** são inteiros em centavos (`precoCentavos`); formatação/parsing em `src/lojas/moeda.ts`.
- **UI do painel**: estilos globais do admin em `src/ui/*.css` (importados em `src/app/(payload)/layout.tsx`), seguindo diretrizes visuais da Apple (claro/escuro); componentes usam CSS Modules.
- **Liquid Glass** (`src/ui/vidro.css` + `LuzDoVidro.tsx`): tokens `--vidro-*`, molas `--mola`/`--suave`, fundo ambiente em `.template-default::before`, classe global `.vidro` e brilho que segue o ponteiro em `[data-luz]`. Keyframes ficam dentro de cada CSS Module. Com "reduzir transparência" (no Windows, Efeitos de transparência desligado) o vidro fica mais opaco; alto contraste e cores forçadas recebem superfícies sólidas; com "reduzir movimento" nada anima.
- **Carregamento em skeleton** (`src/ui/Esqueleto.tsx`): `admin/loading.tsx` escolhe o formato pela rota (início, módulo, lista, app do financeiro) e desenha o menu do Dev quando o `html` tem `data-menu-dev` (marcado pelo `MenuDoPainel`); a vitrine usa o formato `pagina`. O overlay de carregamento e o shimmer do Payload viram skeleton por CSS em `vidro.css`, e a barra de progresso do topo some. Novos carregamentos usam o `Esqueleto`, não spinner nem texto.
- **Início do Dev** (`src/clientes/InicioDoDev.tsx`, dados em `inicio-dados.ts`): resumo do negócio, "Precisam de atenção" dos dois módulos, atividade recente ; a busca rápida ⌘K/Ctrl+K (`BuscaRapida.tsx`) fica no menu. `dadosDoInicio` lê sem filtro de acesso: só depois de `isDev`.
- **Produção** (`render.yaml`, Render + Neon, ver README): localmente o Payload usa push; em produção (`NODE_ENV=production`) o schema vem só de `src/migrations` (`prodMigrations`, aplicadas ao iniciar). Toda mudança de collection precisa de `payload migrate:create`. Fotos no disco do Render (`PRODUCT_MEDIA_DIR=/var/data/fotos-produtos`). Sem `NEXT_PUBLIC_SERVER_URL`, vale `RENDER_EXTERNAL_URL`. O `/admin/create-first-user` é bloqueado (hook `beforeValidate` de users): o primeiro Dev sai de `npm run dev:criar`.
- `src/payload-types.ts` é gerado — não edite à mão.

Roadmap (pedidos, reserva, checkout) em `docs/superpowers/plans/2026-11-21-loja-estoque.md`.
