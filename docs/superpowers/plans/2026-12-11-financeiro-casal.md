# Financeiro do casal: 2 celulares, 1 financeiro

Status: **planejado, não iniciado** (11/12/2026). Prévia: canvas "Prévia do financeiro no preto", prancha "Modo casal".

## Objetivo

Duas pessoas, cada uma com a própria conta e o próprio celular, usam o mesmo financeiro. Cada lançamento diz de quem é (Nosso, de um ou de outro). O app mostra quem gasta o quê e faz o acerto das contas nossas. Cada pessoa escolhe se o outro vê os seus lançamentos pessoais por inteiro ou só com o valor. A cobrança é uma por casal.

Referência de mercado: eziduo (painel único, Nosso/Meu/nome do par, uma assinatura por casal). Ele não tem acerto nem privacidade por pessoa, e esses são os nossos diferenciais.

## O que já existe e serve

- **Uma empresa (tenant) com várias contas:** `users.tenants` aceita mais de uma conta na mesma loja, e o acesso aos lançamentos já é por loja (`acessoDoModulo('financeiro')`). Hoje o Dev cria o segundo login à mão e os dois veem tudo.
- **Convites** (`src/convites/`): link de uso único com hash, 72 h, revogável. Hoje só o Dev gera, e o resgate cria a conta **sem loja** (`tenants: []`).
- **Lançamentos** (`lancamentos-financeiros`): `tipo`, `descricao`, `valorCentavos`, `vencimento`, `pagoEm`, `observacao`. Não têm dono, nem quem lançou, nem categoria.
- **Plano por loja** (`src/planos/`): a cobrança já é da empresa, não da pessoa, então "uma assinatura por casal" sai de graça.

## Etapas

### 1. Tipo de cliente (Empresa ou Casal)
- Campo `financeiro.perfil` em `tenants` (`empresa` padrão, `casal`), editável pelo Dev nas opções do cliente e no Novo cliente.
- O app lê o perfil para trocar textos ("Pedro e Juliane" no topo em vez do nome da empresa, "Ver contas de dezembro") e esconder o que é só do casal.
- Migração com `payload migrate:create` (padrão `empresa` para quem já existe).

### 2. Dono, quem lançou e quem pagou
- Em `lancamentos-financeiros`:
  - `dono`: relação opcional com `users`, em que vazio quer dizer **Nosso**;
  - `lancadoPor`: preenchido pelo servidor (`req.user`), nunca pelo cliente;
  - `pagoPor`: preenchido ao marcar como pago.
- Validação no `beforeChange`: `dono` e `pagoPor` precisam ser contas vinculadas à mesma loja.
- Lançamentos que já existem ficam como Nosso. A empresa não vê esses campos.
- O formulário ganha "De quem é: Nosso · Meu · Juliane", e a lista ganha a pastilha do dono e o "Pago por".
- Filtro Todos / Nosso / Meu / do outro em Contas.

### 3. Convite feito pelo cliente
- Nova ação em `api/convites` para quem não é Dev: gera um convite **preso à loja** de quem convidou (campo `tenant` no convite), só para loja com perfil casal e no máximo 1 convite aberto e 2 contas por casal.
- O resgate desse convite cria a conta `admin` já com a loja em `tenants`, sem passar pelo Dev. O convite do Dev continua igual.
- Ajustes › Vocês dois: Gerar convite, Copiar link, Compartilhar (Web Share), Cancelar.
- Tela `/cadastro` com o texto do casal ("Pedro convidou você").
- Testes de integração:
  - o convite não serve para outra loja;
  - quem não é dono da loja não gera convite;
  - o limite de contas vale.

### 4. Privacidade
- Campo `privacidadeFinanceiro` em `users` (`tudo` | `valor`), que a própria pessoa troca em Ajustes.
- Hook `afterRead` em `lancamentos-financeiros`: se o lançamento tem dono, o dono não é quem lê e a preferência do dono é `valor`, troca `descricao` por "Gasto pessoal da Juliane" e apaga `observacao`. Os valores ficam, e os totais batem nos dois celulares.
- O mesmo vale para o assistente: ele lê pelo acesso de quem pergunta, então recebe a versão sem nome.
- Teste de integração: o Pedro, com `overrideAccess: false`, não recebe a descrição do lançamento pessoal da Juliane, pela REST, pela API local nem pelo assistente.
- Ponto a decidir: o outro pode **editar** um lançamento pessoal com "só o valor"? Proposta: não pode, e o `update`/`delete` passam a exigir dono = você ou Nosso.

### 5. Início do casal e atividade
- Cartão "Quem gasta em dezembro": barra e totais Nosso / Pedro / Juliane.
- "Atividade de vocês": últimos lançamentos e pagamentos do outro, a partir de `lancadoPor`/`pagoPor` e `updatedAt`, sem collection nova.
- O app busca de novo ao voltar para a aba (`visibilitychange`), então o que o outro lançou aparece sem recarregar. Tempo real fica para depois.
- Aviso "Quando a Juliane lançar algo", só depois de termos notificações.

### 6. Acerto das contas nossas (diferencial)
- Soma o que cada um pagou dos lançamentos Nosso pagos desde o último acerto. A diferença dividida por 2 é quanto um passa para o outro.
- "Marcar como acertado" grava a data do acerto na loja (`financeiro.ultimoAcerto`). Para registrar a transferência, cria dois lançamentos de valor igual (saída de um, entrada do outro) ou só a data. Proposta: só a data.
- Depois: divisão proporcional à renda (percentual por pessoa na loja).

### 7. Categorias (vale para empresa e casal)
- Pré-requisito do "Para onde foi" e dos limites. Campo `categoria` (select por perfil: empresa e casal têm listas próprias) ou collection por loja. Proposta: select fixo agora, collection quando o cliente pedir para criar as próprias.

## Ordem sugerida

1. Etapas 1 e 2.
2. Etapa 3. Com isso o casal já funciona nos dois celulares.
3. Etapa 4, a privacidade, antes de vender para casais.
4. Etapas 5, 6 e 7.

Cada etapa sobe a versão (`minor`) e leva a migração junto.

## Riscos

- **Privacidade só na tela não vale:** precisa ser no servidor (afterRead + testes), senão a REST entrega o nome.
- **Separação do casal:** sair do financeiro precisa de regra.
  - Quem sai perde o acesso, e os lançamentos dele continuam com o nome.
  - Remover alguém fica com o Dev no começo.
- **LGPD:** dados pessoais de duas pessoas na mesma loja. Cada uma aceita os termos ao criar a conta pelo convite.
