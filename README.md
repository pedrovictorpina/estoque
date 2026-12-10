# Estoque

Base local para administrar lojas, catálogo e saldo de produtos com Next.js, Payload e PostgreSQL. A demonstração inclui a Ateliê Norte e a Casa Sul, cada uma com vitrine, produtos e administração próprios.

## Rodar o exemplo

Use Node.js 24.22.3 e PostgreSQL. O Compose oferece um banco isolado em `127.0.0.1:55487`. Um PostgreSQL local nessa porta com o banco e usuário definidos em `.env.example` também funciona.

```powershell
docker compose up -d postgres
Copy-Item .env.example .env
npm ci
```

No `.env`, preencha `PAYLOAD_SECRET` com um segredo aleatório, escolha `ESTOQUE_DEMO_PASSWORD` com pelo menos 12 caracteres e defina `ESTOQUE_DEMO_LOCAL=1`. Depois execute:

```powershell
npm run seed:demo
npm run dev -- --hostname 127.0.0.1 --port 3018
```

- [Índice da demonstração](http://localhost:3018/)
- [Ateliê Norte](http://localhost:3018/loja/atelie-norte)
- [Casa Sul](http://localhost:3018/loja/casa-sul)
- [Painel Payload](http://localhost:3018/admin)

Entre no painel com `dev@dev.com` para gerenciar as duas lojas ou com `admin.norte@estoque.test` / `admin.sul@estoque.test` para gerenciar a loja correspondente. As contas de demonstração usam a senha definida no `.env` no primeiro seed. Rode `npm test` com o banco local disponível para verificar permissões e publicação e `npm run typecheck` para verificar os tipos.

No painel Dev, abra **Usuários** e selecione **Gerar convite**. Copie o link e compartilhe com o cliente. Cada link vale por 72 horas e permite um cadastro. O cliente cria só o login (e-mail e senha), sem acesso a nada. A conta aparece no Início do Dev, em **Precisam de atenção**; abra-a para cair em **Novo cliente** já com o e-mail, cadastre a empresa e escolha os módulos (loja e estoque, financeiro ou os dois). O cliente entra com a senha que escolheu.

O endereço do convite vem de `NEXT_PUBLIC_SERVER_URL`. Para compartilhar com clientes externos, use a URL HTTPS da aplicação publicada.

O Dev pode definir e renovar o prazo de uma conta na ficha em **Usuários**. A data vale até o fim do dia no horário de Brasília. O histórico registra o operador, as datas e o motivo informado. A vitrine segue o estado de publicação da loja.

Em **Lojas → Dados da loja** é possível enviar um logotipo quadrado, ajustar as cores e escolher o tema. Abra **Ver prévia da vitrine** para experimentar as cores em claro e escuro antes de salvar. O menu do cliente no painel Dev também abre a prévia. Em **Produtos**, cadastre nome, descrição, preço em reais, saldo e até oito fotos. O ambiente local guarda logo e fotos em `.local/fotos-produtos` (ou na pasta de `PRODUCT_MEDIA_DIR`). Com as variáveis `AWS_*` do bucket do Neon, elas vão para o bucket `fotos-produtos`.

## Publicar no Render com o banco no Neon

O `render.yaml` descreve o serviço no plano gratuito. As fotos e os logos ficam no bucket `fotos-produtos` do Neon, declarado no `neon.ts`, porque o plano gratuito do Render não tem disco. No gratuito, o serviço dorme após 15 minutos sem acesso, e a primeira visita depois disso demora cerca de um minuto.

1. No [Neon](https://console.neon.tech), crie um projeto na região AWS US East (N. Virginia), a mesma do serviço no Render. Ligue o repositório (`neon link`), crie o bucket (`neon deploy --no-env-pull`) e baixe as variáveis para um arquivo à parte: `neon env pull --file .env.neon`.
2. No [Render](https://dashboard.render.com), escolha **New → Blueprint** e selecione este repositório. Em `DATABASE_URL`, cole a conexão com `-pooler` do `.env.neon` (`DATABASE_URL`), usada pelo servidor. Em `DATABASE_URL_DIRETA`, cole a `DATABASE_URL_UNPOOLED` (conexão direta, sem `-pooler`), usada só para migrar no build. Cole também os quatro `AWS_*` do mesmo arquivo. A `ANTHROPIC_API_KEY` é opcional e liga o assistente do financeiro. O `PAYLOAD_SECRET` é gerado pelo Render.
3. Aguarde a primeira publicação. No build, o Render aplica as migrações de `src/migrations` e cria as tabelas no Neon (com os planos sugeridos). Depois disso, cada commit na `main` só é publicado quando o CI do GitHub passa.
4. Crie a sua conta Dev pelo seu computador, apontando para o Neon. O cadastro de primeiro usuário pela web é bloqueado de propósito. No PowerShell, com o `PAYLOAD_SECRET` copiado do Render (Environment do serviço):

   ```powershell
   $env:DATABASE_URL = '<string do Neon>'; $env:PAYLOAD_SECRET = '<PAYLOAD_SECRET do Render>'; npm run dev:criar -- voce@empresa.com
   ```

   O terminal mostra uma senha inicial. Entre em `https://<seu-servico>.onrender.com/admin` e crie a sua senha.

Para abrir o projeto local contra o banco e as fotos de produção, rode `npm run dev:prod` (usa o `.env.neon`, porta 3018). Tudo o que você alterar ali vale para os clientes. Nesse modo o Payload não altera o schema do banco; mudanças de collection chegam a produção só pelas migrações. Os testes e o seed continuam no banco local.

Sem domínio próprio, os links de convite e de primeiro acesso usam o endereço `.onrender.com` do serviço. Com domínio próprio, defina `NEXT_PUBLIC_SERVER_URL=https://seu-dominio` no Render e publique de novo.

Depois de alterar collections, gere a migração com `npx payload migrate:create <nome>` e faça commit dela junto: em produção o banco só muda por migração.

## Estoque, planilhas e relatórios

Em **Estoque**, selecione uma loja ou consulte o consolidado das lojas vinculadas. Entradas, saídas e ajustes registram o responsável e o motivo. O indicador de estoque baixo considera de uma a cinco unidades.

Ao atualizar um banco que já tem produtos, execute `npm run estoque:inicializar` depois de atualizar o esquema. O comando registra os saldos iniciais e preenche códigos SKU ausentes. Pode ser repetido sem duplicar o saldo inicial. O histórico começa na data em que o saldo foi registrado.

Na seção **Planilhas**, baixe o modelo ou exporte o catálogo em Excel. Para importar, escolha uma única loja e revise a prévia antes de confirmar. Ative a opção de alteração de estoque quando a planilha trouxer saldos que devem ser aplicados. Em **Relatório**, escolha mês, semestre, ano ou intervalo e baixe o resumo em PNG ou os detalhes em Excel.

Pedidos, reserva de estoque e checkout fazem parte das próximas etapas no [plano do projeto](docs/superpowers/plans/2026-11-21-loja-estoque.md).

### Planejamento do Meu Mês

Em **Ajustes → Aparência → Estilo**, escolha **Meu Mês** para ver cartões de
saldo informado, contas a pagar e fatura simulada. Os atalhos **Receita** e
**Despesa** abrem o formulário já no tipo correto. **Padrão** e **iOS 27**
continuam disponíveis e quem já escolheu um deles mantém a preferência. O
tema claro, escuro ou automático é independente do estilo.

Em **Financeiro → Abrir aplicativo → Início**, a seção **Se eu gastar isso
hoje?** combina o saldo de agora informado pelo usuário com os vencimentos
ainda em aberto da loja. Mostra o primeiro dia com saldo negativo, o valor
que pode faltar e a previsão de fim do mês. O saldo informado já deve
incluir pagamentos e recebimentos realizados. Receitas atrasadas não
entram até que tenham uma nova data prevista.

Em **Próximas faturas**, informe valor, mês da primeira fatura e parcelas
restantes de cada compra. A projeção mensal é temporária, separada da
Planilha e do saldo, e não importa dados da prévia separada.
