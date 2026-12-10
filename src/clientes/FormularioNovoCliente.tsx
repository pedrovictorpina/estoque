'use client'

import Link from 'next/link'
import { useId, useState, type FormEvent } from 'react'

import type { PlanoResumo } from '../planos/cobranca'
import CamposDeCobranca, { cobrancaDoEstado, estadoInicial, pendenciaDaCobranca, type EstadoDaCobranca } from '../planos/CamposDeCobranca'
import proprios from '../planos/planos.module.css'
import styles from './clientes.module.css'
import { MensagemDeAcesso } from './CompartilharPrimeiroAcesso'
import { mensagemDePrimeiroAcesso } from './senha-inicial'

type Modulo = 'estoque' | 'financeiro'
type Props = { origem: Modulo; planosEstoque: PlanoResumo[]; planosFinanceiro: PlanoResumo[]; conta?: { id: number; email: string } }
type Cadastro = { loja: number; nome: string; modulos: Modulo[]; mensagem?: string; liberada?: string }

const modulos: { valor: Modulo; titulo: string; descricao: string }[] = [
  { valor: 'estoque', titulo: 'Loja e estoque', descricao: 'Vitrine, produtos, categorias e controle de estoque.' },
  { valor: 'financeiro', titulo: 'Financeiro', descricao: 'Aplicativo de contas a pagar e a receber.' },
]

/** Cadastro de cliente novo em um passo: empresa, módulos com plano e valor e o login com senha inicial. */
export default function FormularioNovoCliente({ origem, planosEstoque, planosFinanceiro, conta }: Props) {
  const base = useId()
  const [nome, setNome] = useState('')
  const [usa, setUsa] = useState<Record<Modulo, boolean>>({ estoque: origem === 'estoque', financeiro: origem === 'financeiro' })
  const [endereco, setEndereco] = useState('')
  const [ate, setAte] = useState('')
  const [email, setEmail] = useState(conta?.email ?? '')
  const [cobranca, setCobranca] = useState<Record<Modulo, EstadoDaCobranca>>({
    estoque: estadoInicial({ plano: planosEstoque[0]?.id }),
    financeiro: estadoInicial({ plano: planosFinanceiro[0]?.id }),
  })
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [cadastro, setCadastro] = useState<Cadastro>()

  const escolhidos = modulos.filter(({ valor }) => usa[valor]).map(({ valor }) => valor)
  const pendencia = !nome.trim() ? 'Informe o nome da empresa.'
    : !escolhidos.length ? 'Escolha pelo menos um módulo.'
      : escolhidos.map((modulo) => pendenciaDaCobranca(cobranca[modulo])).find(Boolean)

  async function cadastrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (pendencia) return setErro(pendencia)
    setEnviando(true)
    setErro('')
    try {
      const resposta = await fetch('/api/clientes', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome,
          ...(conta ? { conta: conta.id } : { email }),
          estoque: usa.estoque ? { slug: endereco, cobranca: cobrancaDoEstado(cobranca.estoque) } : null,
          financeiro: usa.financeiro ? { ate, cobranca: cobrancaDoEstado(cobranca.financeiro) } : null,
        }),
      })
      const dados = await resposta.json().catch(() => ({}))
      if (!resposta.ok) throw new Error(dados.message ?? 'Não foi possível cadastrar o cliente.')
      // O texto abre o módulo de onde o Dev veio; com os dois, o financeiro tem endereço próprio.
      const modulo = usa[origem] ? origem : escolhidos[0]
      const caminho = modulo === 'financeiro' ? `/admin/financeiro/lojas/${dados.loja}` : '/admin'
      setCadastro({
        loja: dados.loja, nome: dados.nome, modulos: escolhidos, liberada: dados.liberada,
        mensagem: dados.senha && mensagemDePrimeiroAcesso({ loja: dados.nome, modulo, link: `${window.location.origin}${caminho}`, email: dados.email, senha: dados.senha }),
      })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível cadastrar o cliente.')
    } finally {
      setEnviando(false)
    }
  }

  if (cadastro) {
    return (
      <section className={styles.conta} aria-labelledby={`${base}-pronto`}>
        <h2 id={`${base}-pronto`} className={styles.subtitulo}>{cadastro.nome} foi cadastrado</h2>
        {cadastro.liberada
          ? <p className={styles.ajuda}>Acesso liberado: {cadastro.liberada} já pode entrar com a senha que criou no convite.</p>
          : cadastro.mensagem
          ? <MensagemDeAcesso titulo={`Primeiro acesso: ${cadastro.nome}`} mensagem={cadastro.mensagem} />
          : <p className={styles.ajuda}>Sem e-mail, o cliente ainda não tem login. Crie nas opções do cliente, em Primeiro acesso.</p>}
        <div className={styles.acoes}>
          {cadastro.modulos.map((modulo) => (
            <Link key={modulo} className={styles.secundario} href={`/admin/${modulo}/clientes/${cadastro.loja}`}>
              Opções no {modulo === 'estoque' ? 'Estoque' : 'Financeiro'}
            </Link>
          ))}
          <a className={styles.secundario} href={`/admin/clientes/novo?modulo=${origem}`}>Cadastrar outro cliente</a>
        </div>
      </section>
    )
  }

  return (
    <form className={styles.novoCliente} onSubmit={cadastrar} noValidate>
      <section className={styles.conta} aria-labelledby={`${base}-empresa`}>
        <h2 id={`${base}-empresa`} className={styles.subtitulo}>Empresa</h2>
        <div className={proprios.campo}>
          <label htmlFor={`${base}-nome`}>Nome da empresa</label>
          <input id={`${base}-nome`} className={styles.endereco} required maxLength={100} autoComplete="organization" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
        </div>
      </section>

      <section className={styles.conta} role="group" aria-labelledby={`${base}-modulos`}>
        <h2 id={`${base}-modulos`} className={styles.subtitulo}>O que o cliente usa</h2>
        <div className={styles.modulosDoCliente}>
          {modulos.map(({ valor, titulo, descricao }) => (
            <label key={valor} className={styles.moduloDoCliente}>
              <input type="checkbox" checked={usa[valor]} onChange={(e) => setUsa({ ...usa, [valor]: e.target.checked })} />
              <span><strong>{titulo}</strong><small>{descricao}</small></span>
            </label>
          ))}
        </div>
      </section>

      {usa.estoque && (
        <section className={`${styles.conta} ${proprios.editor}`} aria-labelledby={`${base}-estoque`}>
          <h2 id={`${base}-estoque`} className={styles.subtitulo}>Loja e estoque</h2>
          <div className={proprios.cobranca}>
            <div className={proprios.campo} data-inteiro>
              <label htmlFor={`${base}-endereco`}>Endereço da vitrine <small>(opcional)</small></label>
              <input id={`${base}-endereco`} className={styles.endereco} maxLength={80} autoComplete="off" spellCheck={false}
                placeholder="criado a partir do nome" value={endereco}
                onChange={(e) => setEndereco(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-{2,}/g, '-'))} />
              <small className={styles.ajuda}>Final do link /loja/… A vitrine começa desligada; o cliente publica quando estiver pronta.</small>
            </div>
            <CamposDeCobranca id={`${base}-ce`} planos={planosEstoque} estado={cobranca.estoque} aoAlterar={(novo) => setCobranca({ ...cobranca, estoque: novo })} />
          </div>
        </section>
      )}

      {usa.financeiro && (
        <section className={`${styles.conta} ${proprios.editor}`} aria-labelledby={`${base}-financeiro`}>
          <h2 id={`${base}-financeiro`} className={styles.subtitulo}>Financeiro</h2>
          <div className={proprios.cobranca}>
            <div className={proprios.campo} data-inteiro>
              <label htmlFor={`${base}-ate`}>Liberado até <small>(vazio: sem prazo)</small></label>
              <input id={`${base}-ate`} className={styles.endereco} type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
            </div>
            <CamposDeCobranca id={`${base}-cf`} planos={planosFinanceiro} estado={cobranca.financeiro} aoAlterar={(novo) => setCobranca({ ...cobranca, financeiro: novo })} />
          </div>
        </section>
      )}

      <section className={styles.conta} aria-labelledby={`${base}-login`}>
        <h2 id={`${base}-login`} className={styles.subtitulo}>Login do cliente</h2>
        <div className={proprios.campo}>
          <label htmlFor={`${base}-email`}>E-mail {!conta && <small>(opcional)</small>}</label>
          <input id={`${base}-email`} className={styles.endereco} type="email" autoComplete="off" placeholder="cliente@empresa.com" value={email} readOnly={Boolean(conta)} onChange={(e) => setEmail(e.target.value)} />
          <small className={styles.ajuda}>{conta
            ? 'Conta criada pelo convite. Ao cadastrar, ela passa a acessar esta empresa com a senha que o cliente já escolheu.'
            : 'Com e-mail, geramos a senha inicial e a mensagem de primeiro acesso para você enviar. O cliente cria a senha dele ao entrar.'}</small>
        </div>
      </section>

      {erro && <p className={styles.erroDaConta} role="alert">{erro}</p>}
      <div className={styles.acoes}>
        <button className={styles.primario} type="submit" disabled={enviando}>{enviando ? 'Cadastrando…' : 'Cadastrar cliente'}</button>
      </div>
    </form>
  )
}
