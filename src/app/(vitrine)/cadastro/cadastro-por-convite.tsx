'use client'

import { useState, useSyncExternalStore, type FormEvent } from 'react'

import Esqueleto from '@/ui/Esqueleto'

import IconeSenha from '@/ui/IconeSenha'

import styles from './cadastro.module.css'

function acompanharConvite(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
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
          minLength={12}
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

export default function CadastroPorConvite() {
  const token = useSyncExternalStore(acompanharConvite, lerConvite, () => null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [concluido, setConcluido] = useState(false)

  async function cadastrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token || enviando) return

    const campos = new FormData(event.currentTarget)
    const storeName = String(campos.get('storeName')).trim()
    const email = String(campos.get('email')).trim()
    const password = campos.get('password')
    const passwordConfirmation = campos.get('passwordConfirmation')

    setErro('')
    if (!storeName) {
      setErro('Informe o nome da loja.')
      event.currentTarget.querySelector<HTMLInputElement>('#storeName')?.focus()
      return
    }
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
        body: JSON.stringify({ token, email, password, passwordConfirmation, storeName }),
      })
      if (resposta.status !== 201) {
        const resultado: unknown = await resposta.json().catch(() => null)
        const mensagem = resultado && typeof resultado === 'object' && 'message' in resultado
          ? resultado.message
          : null
        setErro(typeof mensagem === 'string' ? mensagem : 'Não foi possível concluir o cadastro. Tente novamente.')
        return
      }

      setConcluido(true)
      window.history.replaceState(window.history.state, '', window.location.pathname)
    } catch {
      setErro('Não foi possível conectar. Verifique sua conexão e tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className={styles.cartao} aria-labelledby="titulo-cadastro">
      <header className={styles.introducao}>
        <span className={styles.eyebrow}>{concluido ? 'Tudo pronto' : 'Seu convite'}</span>
        <h1 id="titulo-cadastro">{concluido ? 'Conta criada' : 'Cadastre sua loja'}</h1>
        {concluido ? (
          <p role="status">Sua loja está pronta para configurar. Entre com o e-mail e a senha que você escolheu.</p>
        ) : token === null ? (
          <Esqueleto mensagem="Carregando convite…" />
        ) : token ? (
          <p>Escolha o nome da loja e crie seu acesso ao painel.</p>
        ) : (
          <p>Abra o link de convite completo. Se precisar de outro, peça um novo para quem convidou você.</p>
        )}
      </header>

      {concluido ? (
        <a className={styles.primario} href="/admin/login">Entrar no painel</a>
      ) : token && (
        <form className={styles.formulario} method="post" onSubmit={cadastrar}>
          <div className={styles.formularioTitulo}>
            <h2>Dados de acesso</h2>
            <p>Esses dados serão usados para entrar no painel da sua loja.</p>
          </div>
          <div className={styles.campo}>
            <label htmlFor="storeName">Nome da loja</label>
            <input id="storeName" name="storeName" autoComplete="organization" maxLength={100} required />
          </div>
          <div className={styles.campo}>
            <label htmlFor="email">E-mail</label>
            <input id="email" name="email" type="email" autoComplete="email" maxLength={254} required />
          </div>
          <CampoSenha id="password" rotulo="Senha" ajuda="Use de 12 a 128 caracteres." />
          <CampoSenha id="passwordConfirmation" rotulo="Confirmação da senha" />
          {erro && <p className={styles.erro} role="alert">{erro}</p>}
          <button className={styles.primario} type="submit" disabled={enviando}>
            {enviando ? 'Criando conta…' : 'Criar minha conta'}
          </button>
          {enviando && <Esqueleto mensagem="Criando conta…" />}
        </form>
      )}
    </section>
  )
}
