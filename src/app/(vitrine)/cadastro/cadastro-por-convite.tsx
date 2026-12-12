'use client'

import { useState, useSyncExternalStore, type FormEvent } from 'react'

import Esqueleto from '@/ui/Esqueleto'
import IconeSenha from '@/ui/IconeSenha'

import styles from './cadastro.module.css'

function acompanharConvite(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

function lerCasal() {
  return new URLSearchParams(window.location.search).has('casal')
}

function lerConvite() {
  return new URLSearchParams(window.location.hash.slice(1)).get('token') ?? ''
}

function CampoSenha({ id, rotulo, ajuda }: {
  id: string
  rotulo: string
  ajuda?: string
}) {
  const [visivel, setVisivel] = useState(false)
  const acao = visivel ? 'Ocultar' : 'Mostrar'

  return (
    <div className={styles.campo}>
      <label htmlFor={id}>{rotulo}</label>
      <div className={styles.campoSenha}>
        <input
          id={id}
          name={id}
          type={visivel ? 'text' : 'password'}
          autoComplete="new-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={8}
          maxLength={128}
          aria-describedby={ajuda ? `${id}-ajuda` : undefined}
          required
        />
        <button
          className={styles.alternar}
          type="button"
          aria-label={`${acao} ${rotulo.toLocaleLowerCase('pt-BR')}`}
          aria-controls={id}
          onPointerDown={(event) => {
            if (event.currentTarget.previousElementSibling === document.activeElement) event.preventDefault()
          }}
          onClick={() => setVisivel((anterior) => !anterior)}
        >
          <IconeSenha visivel={visivel} />
        </button>
      </div>
      {ajuda && <small id={`${id}-ajuda`}>{ajuda}</small>}
    </div>
  )
}

const passos = [
  { titulo: 'Crie seu login', texto: 'Seu e-mail e uma senha só sua.' },
  { titulo: 'Aguarde a liberação', texto: 'Quem convidou você escolhe o que vai usar: loja e estoque, financeiro ou os dois.' },
  { titulo: 'Entre no painel', texto: 'Com o mesmo e-mail e a mesma senha.' },
]
const passosDoCasal = [
  { titulo: 'Crie seu login', texto: 'Seu e-mail e uma senha só sua.' },
  { titulo: 'Entre no financeiro', texto: 'No seu celular ou no computador: vocês veem as mesmas contas.' },
]

export default function CadastroPorConvite() {
  const token = useSyncExternalStore(acompanharConvite, lerConvite, () => null)
  const casal = useSyncExternalStore(acompanharConvite, lerCasal, () => false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [criada, setCriada] = useState('')

  async function cadastrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || enviando) return

    const campos = new FormData(event.currentTarget)
    const email = String(campos.get('email')).trim()
    const password = campos.get('password')
    const passwordConfirmation = campos.get('passwordConfirmation')

    setErro('')
    if (password !== passwordConfirmation) {
      setErro('As senhas precisam ser iguais.')
      event.currentTarget.querySelector<HTMLInputElement>('#passwordConfirmation')?.focus()
      return
    }

    setEnviando(true)
    try {
      const resposta = await fetch('/api/convites/resgatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, email, password, passwordConfirmation }),
      })
      if (resposta.status !== 201) {
        const resultado: unknown = await resposta.json().catch(() => null)
        const mensagem = resultado && typeof resultado === 'object' && 'message' in resultado
          ? resultado.message
          : null
        setErro(typeof mensagem === 'string' ? mensagem : 'Não foi possível criar a conta. Tente novamente.')
        return
      }

      setCriada(email)
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    } catch {
      setErro('Não foi possível conectar. Verifique sua conexão e tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  const atual = criada ? 1 : 0
  const etapas = casal ? passosDoCasal : passos

  return (
    <div className={styles.grade}>
      <section className={styles.introducao} aria-labelledby="titulo-cadastro">
        <span className={styles.selo}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" />
          </svg>
          Convite de uso único
        </span>
        <h1 id="titulo-cadastro">{criada ? 'Conta criada' : 'Crie seu acesso'}</h1>
        <p className={styles.lide}>
          {casal
            ? criada ? 'Pronto: você já faz parte do financeiro.' : 'Você foi convidado para dividir o financeiro. Crie seu login: cada um entra pelo próprio celular e vocês veem as mesmas contas.'
            : criada
              ? 'Agora é só aguardar: quem convidou você vai liberar as ferramentas da sua empresa.'
              : 'Você foi convidado para o painel de gestão. Crie seu login agora; o acesso às ferramentas é liberado em seguida por quem convidou você.'}
        </p>
      </section>

      <section className={styles.cartao} aria-label={criada ? 'Conta criada' : 'Dados de acesso'} data-concluido={criada ? '' : undefined}>
        {criada ? (
          <div className={styles.pronto} role="status">
            <svg className={styles.confirmacao} aria-hidden="true" viewBox="0 0 64 64" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="32" cy="32" r="29" />
              <path d="m20 33 8.5 8.5L45 24" />
            </svg>
            <h2>Tudo certo</h2>
            <p>{casal ? 'Entre' : 'Quando o acesso for liberado, entre'} com <strong>{criada}</strong> e a senha que você acabou de criar.</p>
            <a className={styles.primario} href={casal ? '/admin/login?redirect=%2Fadmin' : '/admin/login'}>{casal ? 'Entrar no financeiro' : 'Ir para o login'}</a>
          </div>
        ) : token === null ? (
          <Esqueleto mensagem="Carregando convite…" />
        ) : !token ? (
          <div className={styles.pronto}>
            <h2>Link incompleto</h2>
            <p>Abra o link de convite completo, como você recebeu. Se ele não funcionar, peça um novo a quem convidou você.</p>
          </div>
        ) : (
          <form className={styles.formulario} method="post" onSubmit={cadastrar}>
            <div className={styles.campo}>
              <label htmlFor="email">E-mail</label>
              <input id="email" name="email" type="email" autoComplete="email" inputMode="email" maxLength={254} placeholder="voce@empresa.com" required />
            </div>
            <CampoSenha id="password" rotulo="Senha" ajuda="Use de 8 a 128 caracteres." />
            <CampoSenha id="passwordConfirmation" rotulo="Confirme a senha" />
            {erro && <p className={styles.erro} role="alert">{erro}</p>}
            <button className={styles.primario} type="submit" disabled={enviando}>
              {enviando ? 'Criando seu acesso…' : 'Criar meu acesso'}
            </button>
          </form>
        )}
      </section>

      <ol className={styles.passos} aria-label="Como funciona">
        {etapas.map(({ titulo, texto }, indice) => (
          <li key={titulo} data-estado={indice < atual ? 'feito' : indice === atual ? 'atual' : 'depois'} aria-current={indice === atual ? 'step' : undefined}>
            <span className={styles.marcador} aria-hidden="true">
              {indice < atual
                ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                : indice + 1}
            </span>
            <span><strong>{titulo}</strong>{texto}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
