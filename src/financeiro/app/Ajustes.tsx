'use client'

import { useTheme, type Theme } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'

import { acentos, blocosDoInicio, cookieDasPreferencias, type Preferencias } from './preferencias'
import comuns from './aplicativo.module.css'
import styles from './ajustes.module.css'

const SENHA_MINIMA = 8

async function enviarConta(corpo: object) {
  const resposta = await fetch('/api/minha-conta', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
  })
  const dados = await resposta.json().catch(() => ({})) as { error?: string; emailSolicitado?: string }
  if (!resposta.ok) throw new Error(dados.error ?? 'Não foi possível concluir. Tente de novo.')
  return dados
}

function Opcoes<T extends string>({ nome, legenda, valor, opcoes, aoMudar }: {
  nome: string
  legenda: string
  valor: T
  opcoes: { id: T; nome: string; detalhe?: string }[]
  aoMudar: (valor: T) => void
}) {
  return (
    <fieldset className={styles.opcoes}>
      <legend>{legenda}</legend>
      {opcoes.map((opcao) => (
        <label key={opcao.id}>
          <input type="radio" name={nome} checked={valor === opcao.id} onChange={() => aoMudar(opcao.id)} />
          <span><strong>{opcao.nome}</strong>{opcao.detalhe && <small>{opcao.detalhe}</small>}</span>
        </label>
      ))}
    </fieldset>
  )
}

function Aparencia({ preferencias, salvar }: { preferencias: Preferencias; salvar: (mudanca: Partial<Preferencias>) => void }) {
  const { theme, autoMode, setTheme } = useTheme()
  // O provedor do Payload aceita 'auto', mas sua declaração só lista claro e escuro.
  const aplicarTema = setTheme as (tema: Theme | 'auto') => void
  return (
    <section className={styles.grupo} aria-labelledby="ajustes-aparencia">
      <h2 id="ajustes-aparencia">Aparência</h2>
      <Opcoes nome="tema" legenda="Tema" valor={autoMode ? 'auto' : theme} aoMudar={aplicarTema} opcoes={[
        { id: 'auto', nome: 'Automático' }, { id: 'light', nome: 'Claro' }, { id: 'dark', nome: 'Escuro' },
      ]} />
      <Opcoes nome="visual" legenda="Estilo" valor={preferencias.visual} aoMudar={(visual) => salvar({ visual })} opcoes={[
        { id: 'padrao', nome: 'Padrão', detalhe: 'Cartões sólidos e menu fixo' },
        { id: 'ios', nome: 'iOS 27', detalhe: 'Vidro translúcido e menu flutuante' },
        { id: 'meu-mes', nome: 'Meu Mês', detalhe: 'Cartões empilhados, atalhos e menu flutuante' },
      ]} />
      <fieldset className={styles.cores}>
        <legend>Cor de destaque</legend>
        {acentos.map(({ id, nome }) => (
          <label key={id} className={comuns.acento} data-acento={id}>
            <input type="radio" name="acento" checked={preferencias.acento === id} onChange={() => salvar({ acento: id })} />
            <span className={styles.amostra} aria-hidden="true" />
            <span>{nome}</span>
          </label>
        ))}
      </fieldset>
    </section>
  )
}

function BlocosDoInicio({ preferencias, salvar }: { preferencias: Preferencias; salvar: (mudanca: Partial<Preferencias>) => void }) {
  return (
    <section className={styles.grupo} aria-labelledby="ajustes-inicio">
      <h2 id="ajustes-inicio">O que aparece no Início</h2>
      <ul className={styles.chaves} role="list">
        {blocosDoInicio.map(({ id, nome }) => {
          const visivel = !preferencias.ocultos.includes(id)
          return (
            <li key={id}>
              <label>
                <span>{nome}</span>
                <input type="checkbox" role="switch" checked={visivel}
                  onChange={() => salvar({ ocultos: visivel ? [...preferencias.ocultos, id] : preferencias.ocultos.filter((oculto) => oculto !== id) })} />
              </label>
            </li>
          )
        })}
      </ul>
      <p className={styles.nota}>Contas em atraso sempre aparecem. As escolhas valem para este aparelho.</p>
    </section>
  )
}

function TrocarSenha() {
  const router = useRouter()
  const [campos, setCampos] = useState({ atual: '', nova: '', repetir: '' })
  const [estado, setEstado] = useState<{ erro?: string; ocupado?: boolean }>({})
  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (campos.nova.length < SENHA_MINIMA) return setEstado({ erro: `A nova senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` })
    if (campos.nova !== campos.repetir) return setEstado({ erro: 'As duas senhas novas não são iguais.' })
    setEstado({ ocupado: true })
    try {
      await enviarConta({ acao: 'senha', atual: campos.atual, nova: campos.nova })
      // A troca encerra as sessões; volta ao login já apontando para o app.
      router.push(`/admin/login?redirect=${encodeURIComponent(window.location.pathname)}`)
    } catch (falha) {
      setEstado({ erro: falha instanceof Error ? falha.message : 'Não foi possível trocar a senha.' })
    }
  }
  const campo = (nome: keyof typeof campos, rotulo: string, autoComplete: string) => (
    <label>{rotulo}
      <input type="password" required autoComplete={autoComplete} value={campos[nome]} onChange={(e) => setCampos((atual) => ({ ...atual, [nome]: e.target.value }))} />
    </label>
  )
  return (
    <form className={styles.formulario} onSubmit={enviar} aria-labelledby="ajustes-senha">
      <h3 id="ajustes-senha">Alterar senha</h3>
      {campo('atual', 'Senha atual', 'current-password')}
      {campo('nova', 'Nova senha', 'new-password')}
      {campo('repetir', 'Repita a nova senha', 'new-password')}
      {estado.erro && <p className={comuns.erro} role="alert">{estado.erro}</p>}
      <p className={styles.nota}>Depois de trocar, você entra de novo com a nova senha.</p>
      <button className={comuns.primario} type="submit" disabled={estado.ocupado}>{estado.ocupado ? 'Trocando…' : 'Trocar senha'}</button>
    </form>
  )
}

function PedirEmail({ email, pedido }: { email: string; pedido?: string | null }) {
  const [novo, setNovo] = useState('')
  const [solicitado, setSolicitado] = useState(pedido ?? '')
  const [estado, setEstado] = useState<{ erro?: string; ocupado?: boolean }>({})
  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setEstado({ ocupado: true })
    try {
      const resposta = await enviarConta({ acao: 'pedir-email', email: novo })
      setSolicitado(resposta.emailSolicitado ?? novo)
      setNovo('')
      setEstado({})
    } catch (falha) {
      setEstado({ erro: falha instanceof Error ? falha.message : 'Não foi possível enviar o pedido.' })
    }
  }
  return (
    <form className={styles.formulario} onSubmit={enviar} aria-labelledby="ajustes-email">
      <h3 id="ajustes-email">E-mail de acesso</h3>
      <p className={styles.atual}>{email}</p>
      {solicitado && <p className={styles.pendente} role="status">Pedido enviado: trocar para <strong>{solicitado}</strong>. O suporte confirma a troca.</p>}
      <label>Novo e-mail
        <input type="email" required autoComplete="email" value={novo} onChange={(e) => setNovo(e.target.value)} />
      </label>
      {estado.erro && <p className={comuns.erro} role="alert">{estado.erro}</p>}
      <button className={comuns.secundario} type="submit" disabled={estado.ocupado}>{estado.ocupado ? 'Enviando…' : 'Pedir troca de e-mail'}</button>
    </form>
  )
}

/** Aba Ajustes: aparência, blocos do Início e a própria conta. */
export default function Ajustes({ inicial, conta }: { inicial: Preferencias; conta: { email: string; emailSolicitado?: string | null } | null }) {
  const router = useRouter()
  const [preferencias, setPreferencias] = useState(inicial)
  function salvar(mudanca: Partial<Preferencias>) {
    const novas = { ...preferencias, ...mudanca }
    setPreferencias(novas)
    document.cookie = `${cookieDasPreferencias}=${encodeURIComponent(JSON.stringify(novas))}; path=/admin; max-age=31536000; samesite=lax`
    router.refresh()
  }
  return (
    <div className={styles.ajustes}>
      <Aparencia preferencias={preferencias} salvar={salvar} />
      <BlocosDoInicio preferencias={preferencias} salvar={salvar} />
      <section className={styles.grupo} aria-labelledby="ajustes-conta">
        <h2 id="ajustes-conta">Conta</h2>
        {conta ? (
          <div className={styles.conta}>
            <PedirEmail email={conta.email} pedido={conta.emailSolicitado} />
            <TrocarSenha />
          </div>
        ) : <p className={styles.nota}>Vendo como o cliente: a conta dele é gerenciada nas opções do cliente.</p>}
        <a className={styles.sair} href="/admin/logout">Sair da conta</a>
      </section>
    </div>
  )
}
