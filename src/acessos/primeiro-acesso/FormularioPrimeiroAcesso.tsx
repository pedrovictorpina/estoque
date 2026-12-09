'use client'

import { useId, useState, type FormEvent } from 'react'

import styles from './primeiro-acesso.module.css'

const SENHA_MINIMA = 8

/** O cliente cria a própria senha no lugar da senha inicial; segue conectado e volta para onde ia. */
export default function FormularioPrimeiroAcesso({ email, voltar }: { email: string; voltar: string }) {
  const base = useId()
  const [nova, setNova] = useState('')
  const [repetida, setRepetida] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const diferentes = repetida.length > 0 && repetida !== nova

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (nova.length < SENHA_MINIMA) return setErro(`Use pelo menos ${SENHA_MINIMA} caracteres.`)
    if (nova !== repetida) return setErro('As duas senhas precisam ser iguais.')
    setEnviando(true)
    setErro('')
    try {
      const resposta = await fetch('/api/minha-conta', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao: 'primeira-senha', nova }),
      })
      const dados = await resposta.json().catch(() => ({}))
      if (!resposta.ok) throw new Error(dados.error ?? 'Não foi possível criar a senha.')
      // Recarrega por inteiro para o painel ler a conta já sem a senha inicial.
      window.location.assign(voltar)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível criar a senha.')
      setEnviando(false)
    }
  }

  return (
    <section className={`${styles.cartao} vidro`} aria-labelledby={`${base}-titulo`}>
      <span className={styles.icone} aria-hidden="true">
        <svg viewBox="0 0 24 24"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>
      </span>
      <h1 id={`${base}-titulo`}>Crie sua senha</h1>
      <p>Você entrou com a senha inicial que recebeu. Para continuar, escolha uma senha nova, do seu conhecimento. A senha inicial deixa de valer.</p>
      <form className={styles.formulario} onSubmit={salvar} noValidate>
        <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
        <label htmlFor={`${base}-nova`}>Nova senha <small>(mínimo de {SENHA_MINIMA} caracteres)</small></label>
        <input id={`${base}-nova`} type="password" autoComplete="new-password" required minLength={SENHA_MINIMA} maxLength={128}
          value={nova} onChange={(e) => setNova(e.target.value)} autoFocus />
        <label htmlFor={`${base}-repetida`}>Repita a nova senha</label>
        <input id={`${base}-repetida`} type="password" autoComplete="new-password" required maxLength={128}
          value={repetida} onChange={(e) => setRepetida(e.target.value)} aria-invalid={diferentes} aria-describedby={diferentes ? `${base}-diferentes` : undefined} />
        {diferentes && <small id={`${base}-diferentes`} className={styles.aviso}>As senhas ainda não são iguais.</small>}
        {erro && <p className={styles.erro} role="alert">{erro}</p>}
        <button className={styles.primario} type="submit" disabled={enviando}>{enviando ? 'Salvando…' : 'Criar senha e continuar'}</button>
      </form>
      <a className={styles.sair} href="/admin/logout">Sair</a>
    </section>
  )
}
