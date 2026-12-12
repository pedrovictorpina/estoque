'use client'

import { useTheme, type Theme } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent, type ReactNode } from 'react'

import type { Casal } from '../casal-comum'
import AjustesDoCasal from './AjustesDoCasal'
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

const temas: { id: Preferencias['visual']; nome: string }[] = [
  { id: 'padrao', nome: 'Padrão' },
  { id: 'ios', nome: 'Apple' },
  { id: 'meu-mes', nome: 'Padrão 2' },
]
const modos = [{ id: 'auto', nome: 'Automático' }, { id: 'light', nome: 'Claro' }, { id: 'dark', nome: 'Escuro' }] as const

function Aparencia({ preferencias, salvar }: { preferencias: Preferencias; salvar: (mudanca: Partial<Preferencias>) => void }) {
  const { theme, autoMode, setTheme } = useTheme()
  // O provedor do Payload aceita 'auto', mas sua declaração só lista claro e escuro.
  const aplicarModo = setTheme as (tema: Theme | 'auto') => void
  const modo = autoMode ? 'auto' : theme
  return (
    <section className={styles.grupo} aria-labelledby="ajustes-aparencia">
      <h2 id="ajustes-aparencia">Aparência</h2>
      <div className={styles.cartao}>
        <label className={styles.linha}>
          <span>Tema</span>
          <select className={styles.lista} value={preferencias.visual} onChange={(e) => salvar({ visual: e.target.value as Preferencias['visual'] })}>
            {temas.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </label>
        <div className={styles.linha}>
          <span id="ajustes-modo">Claro ou escuro</span>
          <div className={styles.segmentos} role="radiogroup" aria-labelledby="ajustes-modo">
            {modos.map(({ id, nome }) => (
              <label key={id}>
                <input type="radio" name="modo" checked={modo === id} onChange={() => aplicarModo(id)} />
                <span>{nome}</span>
              </label>
            ))}
          </div>
        </div>
        <div className={`${styles.linha} ${styles.linhaDasCores}`}>
          <span id="ajustes-cor">Cor de destaque</span>
          <div className={styles.cores} role="radiogroup" aria-labelledby="ajustes-cor">
            {acentos.map(({ id, nome }) => (
              <label key={id} className={comuns.acento} data-acento={id} title={nome}>
                <input type="radio" name="acento" checked={preferencias.acento === id} onChange={() => salvar({ acento: id })} aria-label={nome} />
                <span className={styles.amostra} aria-hidden="true" />
              </label>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function BlocosDoInicio({ preferencias, salvar }: { preferencias: Preferencias; salvar: (mudanca: Partial<Preferencias>) => void }) {
  return (
    <section className={styles.grupo} aria-labelledby="ajustes-inicio">
      <h2 id="ajustes-inicio">O que aparece no Início</h2>
      <ul className={styles.cartao} role="list">
        {blocosDoInicio.map(({ id, nome }) => {
          const visivel = !preferencias.ocultos.includes(id)
          return (
            <li key={id}>
              <label className={styles.linha}>
                <span>{nome}</span>
                <input className={styles.chave} type="checkbox" role="switch" checked={visivel}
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

/** Linha que abre um formulário no lugar, como nos Ajustes do iPhone. */
function Expansivel({ titulo, detalhe, children }: { titulo: string; detalhe?: string; children: ReactNode }) {
  return (
    <details className={styles.expansivel}>
      <summary className={styles.linha}>
        <span>{titulo}</span>
        {detalhe && <small>{detalhe}</small>}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
      </summary>
      {children}
    </details>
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
    <form className={styles.formulario} onSubmit={enviar} aria-label="Alterar senha">
      {campo('atual', 'Senha atual', 'current-password')}
      {campo('nova', 'Nova senha', 'new-password')}
      {campo('repetir', 'Repita a nova senha', 'new-password')}
      {estado.erro && <p className={comuns.erro} role="alert">{estado.erro}</p>}
      <p className={styles.nota}>Depois de trocar, você entra de novo com a nova senha.</p>
      <button className={comuns.primario} type="submit" disabled={estado.ocupado}>{estado.ocupado ? 'Trocando…' : 'Trocar senha'}</button>
    </form>
  )
}

function PedirEmail({ pedido }: { pedido?: string | null }) {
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
    <form className={styles.formulario} onSubmit={enviar} aria-label="Trocar e-mail">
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
export default function Ajustes({ inicial, conta, casal }: {
  inicial: Preferencias
  conta: { email: string; emailSolicitado?: string | null } | null
  casal: { loja: number; casal: Casal; convite: { id: number; expiresAt: string } | null } | null
}) {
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
      {casal && <AjustesDoCasal {...casal} />}
      <Aparencia preferencias={preferencias} salvar={salvar} />
      <BlocosDoInicio preferencias={preferencias} salvar={salvar} />
      <section className={styles.grupo} aria-labelledby="ajustes-conta">
        <h2 id="ajustes-conta">Conta</h2>
        <div className={styles.cartao}>
          {conta ? (
            <>
              <Expansivel titulo="E-mail" detalhe={conta.email}><PedirEmail pedido={conta.emailSolicitado} /></Expansivel>
              <Expansivel titulo="Alterar senha"><TrocarSenha /></Expansivel>
            </>
          ) : <p className={`${styles.linha} ${styles.nota}`}>Vendo como o cliente: a conta dele é gerenciada nas opções do cliente.</p>}
          <a className={`${styles.linha} ${styles.sair}`} href="/admin/logout">Sair da conta</a>
        </div>
      </section>
    </div>
  )
}
