# Plano de implementação da loja virtual e do estoque

## Objetivo

Operar várias lojas no mesmo produto, com vitrine, estoque e pedidos por loja. O Dev administra os clientes e suas configurações. Cada Admin gerencia a própria loja.

## Arquitetura

Um aplicativo Next.js serve a vitrine, o painel nativo do Payload e a API. O plugin oficial multi-loja restringe os dados de cada Admin. A vitrine identifica a loja pelo endereço `/loja/[slug]`. O destino é um Web Service no Render com PostgreSQL no Neon.

## Versões da prova

Node 24.22.3, Next.js 16.4.6 e Payload 3.94.0. Os pacotes de ecommerce, multi-loja e PostgreSQL do Payload também usam 3.94.0.

## Especificação de referência

- **Dev da plataforma** cria lojas, cadastra donos, controla vínculos, publica vitrines e altera as configurações de qualquer cliente.
- **Admin da loja** gerencia a aparência, o catálogo, o saldo e os pedidos da própria loja. A API controla a permissão pelo papel e pelo vínculo com a loja.
- **Visitante** vê o catálogo publicado da loja aberta, com nome, logo por URL, cor e tema claro, escuro ou automático. A interface funciona em desktop e no celular.
- **Estoque e pedidos** usam a loja como limite para produtos, variantes, saldos, pedidos e movimentações. Valores monetários são armazenados em centavos.

## Estado em 21/11/2026

A prova está no workspace original. O clone deste repositório entrega este plano. Para retomar a implementação existente em outra máquina, transfira também os arquivos da aplicação e o lockfile por um meio privado. Gere os segredos e carregue os dados fictícios no novo ambiente.

Em 19/11/2026, o PostgreSQL local serviu duas lojas, Ateliê Norte e Casa Sul. Passaram 7 testes de integração, 3 testes no navegador e o build. O Dev cadastrou loja e dono e alterou a cor das duas vitrines pelo painel. A API aceitou ajuste de estoque na própria loja, bloqueou dados de outra loja e impediu que um Admin se promovesse a Dev. Os temas claro e escuro foram conferidos em tela de celular. O logo foi salvo por URL.

Ficam pendentes o ambiente Render/Neon, contas reais, MFA e auditoria do Dev, histórico de estoque, checkout, frete, domínios próprios e armazenamento persistente dos arquivos. Na prova, a separação das lojas é aplicada pelo Payload na API.

## Etapas para retomar

### 1. Rodar a base local

- [ ] Use Node 24.22.3 e o código da prova com seu lockfile. Se tiver apenas o clone do plano, gere a base abaixo a partir da pasta que contém o clone. Ela cria `estoque-base` ao lado do repositório do plano. Use as próximas etapas para reconstruir as customizações. [Template original](https://github.com/payloadcms/payload/tree/v3.94.0/templates/ecommerce)

  ```bash
  npx create-payload-app@3.94.0 -n estoque-base -t ecommerce --db postgres --db-connection-string "postgresql://estoque_poc@127.0.0.1:55487/estoque_demo" --use-npm --no-deps --no-agent --no-git --version 3.94.0 --branch v3.94.0
  ```

  Na base recriada, instale o plugin correspondente à versão do Payload.

  ```bash
  npm install --save-exact @payloadcms/plugin-multi-tenant@3.94.0
  ```

- [ ] Confirme o adaptador PostgreSQL em `src/payload.config.ts`. Para repetir a prova existente, use um PostgreSQL isolado em `127.0.0.1:55487`, com o usuário local `estoque_poc` e os bancos `estoque_demo` e `estoque_test`. Configure `DATABASE_URL`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SERVER_URL` e `ESTOQUE_DEMO_LOCAL` em arquivo de ambiente local.
- [ ] Na aplicação existente, rode `npm ci`, `npm run seed:demo` e `npm run dev -- --hostname 127.0.0.1 --port 3018`. O seed é exclusivo do banco de demonstração. As três rotas devem abrir localmente em `/admin`, `/loja/atelie-norte` e `/loja/casa-sul`.

### 2. Revalidar permissões e identidade da loja

- [ ] Em `src/lojas/config.ts`, confira `tenants` com os campos `nome`, `slug`, `logoUrl`, `cor`, `tema` e `vitrineAtiva`. Em `src/collections/Users/index.ts`, confira os papéis `dev` e `admin`, com vínculos editáveis pelo Dev.
- [ ] Em `src/lojas/vitrine.ts`, filtre por loja ativa e por produtos publicados daquela loja. Em `src/app/(app)/loja/[slug]/page.tsx`, aplique tema e marca da loja com os componentes do template.
- [ ] Rode `npm test` com o Chromium do Playwright disponível. Use os cenários de `tests/int/lojas.int.spec.ts` e `tests/e2e/lojas.e2e.spec.ts`. O Dev deve editar duas lojas, o Admin só acessa a própria e o visitante recebe a vitrine certa. A tentativa de ler ou alterar um produto ou pedido de outra loja deve falhar. Rascunho fica fora da vitrine.

### 3. Completar estoque e pedidos

- [ ] Confirme com o dono da primeira loja em que momento reservar ou baixar estoque e como tratar cancelamento. Use `products`, `variants` e `orders` do Payload como base.
- [ ] Defina o registro por loja para entrada, saída e ajuste. Grave saldo e movimentação na mesma transação, com referência ao produto ou à variante e ao responsável.
- [ ] Teste que dois pedidos simultâneos pelo último item deixam um saldo consistente. Teste que cancelar ou repetir a mesma operação gera uma única devolução.
- [ ] Defina pagamento e entrega com a primeira loja antes de abrir o checkout. Recalcule preço e disponibilidade no servidor. Inclua teste de pedido e pagamento de outra loja.

### 4. Homologar no Render e no Neon

- [ ] Prepare o plano de migração e apresente as alterações de esquema para aprovação antes de executar. Valide em banco de homologação, com dados fictícios.
- [x] Configure um Web Service Node no Render (pronto no `render.yaml`, migração inicial em `src/migrations` e `npm run dev:criar`; falta criar as contas no Render e no Neon). Use `npm ci` e `npm run build` no build e `npm start` na inicialização. Defina `DATABASE_URL`, `PAYLOAD_SECRET` e `NEXT_PUBLIC_SERVER_URL` no serviço. [Render](https://render.com/docs/deploy-nextjs-app) · [Neon](https://neon.com/docs/connect/connect-from-any-app)
- [ ] Antes de aceitar clientes reais, defina autenticação reforçada e auditoria para o Dev, a proteção complementar no banco e o armazenamento de imagens. Reexecute o teste com duas lojas e credenciais de homologação.
