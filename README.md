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

Entre no painel com `dev@estoque.test` para gerenciar as duas lojas ou com `admin.norte@estoque.test` / `admin.sul@estoque.test` para gerenciar a loja correspondente. As contas de demonstração usam a senha definida no `.env` no primeiro seed. Rode `npm test` com o banco local disponível para verificar permissões e publicação e `npm run typecheck` para verificar os tipos.

No painel Dev, abra **Usuários** e selecione **Gerar convite**. Copie o link e compartilhe com o cliente. Cada link vale por 72 horas e permite um cadastro. O cliente escolhe o nome da loja, e-mail e senha, e pode entrar no painel assim que concluir. A loja fica disponível no painel para configuração antes da publicação da vitrine.

O endereço do convite vem de `NEXT_PUBLIC_SERVER_URL`. Para compartilhar com clientes externos, use a URL HTTPS da aplicação publicada.

O Dev pode definir e renovar o prazo de uma conta na ficha em **Usuários**. A data vale até o fim do dia no horário de Brasília. O histórico registra o operador, as datas e o motivo informado. A vitrine segue o estado de publicação da loja.

Em **Lojas → Dados da loja** é possível enviar um logotipo quadrado, ajustar as cores e escolher o tema. Abra **Ver prévia da vitrine** para experimentar as cores em claro e escuro antes de salvar. O menu do cliente no painel Dev também abre a prévia. Em **Produtos**, cadastre nome, descrição, preço em reais, saldo e até oito fotos. O ambiente local guarda logo e fotos em `.local/fotos-produtos`. Em uma hospedagem, a pasta configurada em `PRODUCT_MEDIA_DIR` precisa sobreviver a reinícios.

## Estoque, planilhas e relatórios

Em **Estoque**, selecione uma loja ou consulte o consolidado das lojas vinculadas. Entradas, saídas e ajustes registram o responsável e o motivo. O indicador de estoque baixo considera de uma a cinco unidades.

Ao atualizar um banco que já tem produtos, execute `npm run estoque:inicializar` depois de atualizar o esquema. O comando registra os saldos iniciais e preenche códigos SKU ausentes. Pode ser repetido sem duplicar o saldo inicial. O histórico começa na data em que o saldo foi registrado.

Na seção **Planilhas**, baixe o modelo ou exporte o catálogo em Excel. Para importar, escolha uma única loja e revise a prévia antes de confirmar. Ative a opção de alteração de estoque quando a planilha trouxer saldos que devem ser aplicados. Em **Relatório**, escolha mês, semestre, ano ou intervalo e baixe o resumo em PNG ou os detalhes em Excel.

Pedidos, reserva de estoque e checkout fazem parte das próximas etapas no [plano do projeto](docs/superpowers/plans/2026-11-21-loja-estoque.md).

## Aparência da vitrine

Em **Lojas → Dados da loja → Aparência da loja**, escolha um dos dez modelos
visuais. O iOS 27 é o padrão e usa a marca da loja. Os demais têm forma e
paleta próprias; ative **Usar minhas cores e fontes no modelo** se quiser
combinar um deles com a sua marca. Todos funcionam em claro, escuro ou
automático. A apresentação dos produtos pode ser editorial, grade ou lista;
uma frase de destaque na capa é opcional.

Abra **Prévia da loja** para experimentar os modelos e conferir o resultado
em tela ampla ou celular, com modo claro ou escuro. A loja pública só recebe
as alterações depois de salvar. Quem visita pode usar o tema da loja ou
preferir o tema do dispositivo, claro ou escuro.

Para atualizar uma instalação já existente fora do modo de desenvolvimento,
aplique [a atualização SQL da vitrine](docs/sql/2026-12-06-modelos-vitrine.sql)
ao PostgreSQL do Estoque antes de ativar a nova versão. Ela acrescenta os
campos sem mudar os produtos, os estoques ou as marcas já cadastradas.
