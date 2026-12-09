'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useState, type FormEvent } from 'react'

import styles from './clientes.module.css'
import { mensagemDePrimeiroAcesso, type PrimeiroAcesso } from './senha-inicial'

type Props = {
  loja: { id: number; nome: string }
  modulo: PrimeiroAcesso['modulo']
  conta?: { id: number; email: string; trocarSenha?: boolean | null }
}

/**
 * Primeiro acesso do cliente: o Dev cria o login (ou gera uma senha inicial nova) e compartilha o texto com link, e-mail e senha.
 * O cliente é obrigado a criar a própria senha ao entrar (ver /admin/primeiro-acesso).
 */
export default function CompartilharPrimeiroAcesso({ loja, modulo, conta }: Props) {
  const router = useRouter()
  const base = useId()
  const [mensagem, setMensagem] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  async function gerar(pedido: Promise<Response>) {
    setEnviando(true)
    setErro('')
    try {
      const resposta = await pedido
      const dados = await resposta.json().catch(() => ({}))
      if (!resposta.ok) throw new Error(dados.message ?? 'Não foi possível preparar o acesso.')
      const caminho = modulo === 'financeiro' ? `/admin/financeiro/lojas/${loja.id}` : '/admin'
      setMensagem(mensagemDePrimeiroAcesso({ loja: loja.nome, modulo, link: `${window.location.origin}${caminho}`, email: dados.email, senha: dados.senha }))
      router.refresh()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível preparar o acesso.')
    } finally {
      setEnviando(false)
    }
  }

  const json = (corpo: object) => ({ method: 'POST', credentials: 'same-origin' as const, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })

  function criarConta(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const email = String(new FormData(evento.currentTarget).get('email') ?? '')
    void gerar(fetch('/api/contas', json({ email, loja: loja.id })))
  }

  function novaSenhaInicial() {
    if (conta && !conta.trocarSenha && !window.confirm(`A senha que ${conta.email} usa hoje deixa de funcionar. Gerar uma senha inicial nova?`)) return
    if (conta) void gerar(fetch(`/api/contas/${conta.id}`, json({ acao: 'primeiro-acesso' })))
  }

  return (
    <section className={styles.conta} aria-labelledby={`${base}-titulo`}>
      <h2 id={`${base}-titulo`} className={styles.subtitulo}>Primeiro acesso</h2>
      {!conta ? (
        <form className={styles.formularioDaConta} onSubmit={criarConta}>
          <p className={styles.ajuda}>Crie o login do cliente. Geramos uma senha inicial e um texto pronto para enviar; ao entrar, ele cria a senha dele.</p>
          <label htmlFor={`${base}-email`}>E-mail do cliente</label>
          <div className={styles.campoComBotao}>
            <input id={`${base}-email`} className={styles.endereco} name="email" type="email" required autoComplete="off" placeholder="cliente@empresa.com" />
            <button className={styles.primario} type="submit" disabled={enviando}>{enviando ? 'Criando…' : 'Criar login e gerar senha'}</button>
          </div>
        </form>
      ) : (
        <div className={styles.linhaDaConta} data-empilhada>
          <div>
            <span className={styles.rotulo}>{conta.trocarSenha ? 'Aguardando o primeiro acesso' : 'O cliente já tem a senha dele'}</span>
            <span className={styles.ajuda}>
              {conta.trocarSenha
                ? 'O cliente ainda não criou a senha dele. Gere outra senha inicial se ele perdeu a mensagem.'
                : 'Gere uma senha inicial para um novo primeiro acesso: o cliente entra com ela e cria uma senha nova.'}
            </span>
          </div>
          <div className={styles.acoes}>
            <button className={styles.primario} type="button" onClick={novaSenhaInicial} disabled={enviando}>
              {enviando ? 'Gerando…' : 'Gerar senha inicial e mensagem'}
            </button>
          </div>
        </div>
      )}

      {mensagem && <MensagemDeAcesso titulo={`Primeiro acesso: ${loja.nome}`} mensagem={mensagem} aoOcultar={() => setMensagem('')} />}
      {erro && <p className={styles.erroDaConta} role="alert">{erro}</p>}
    </section>
  )
}

/** Texto do primeiro acesso, pronto para compartilhar ou copiar. A senha inicial só aparece aqui, uma vez. */
export function MensagemDeAcesso({ titulo, mensagem, aoOcultar }: { titulo: string; mensagem: string; aoOcultar?: () => void }) {
  const [aviso, setAviso] = useState('')
  const [podeCompartilhar, setPodeCompartilhar] = useState(false)
  useEffect(() => setPodeCompartilhar(typeof navigator.share === 'function'), [])

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensagem)
      setAviso('Mensagem copiada. Cole no WhatsApp ou no e-mail do cliente.')
    } catch {
      setAviso('Selecione o texto e use o comando de copiar do seu dispositivo.')
    }
  }

  async function compartilhar() {
    try {
      await navigator.share({ title: titulo, text: mensagem })
    } catch (falha) {
      // Fechar a folha de compartilhamento não é erro.
      if (!(falha instanceof DOMException && falha.name === 'AbortError')) await copiar()
    }
  }

  return (
    <div className={styles.resultadoDaConta} role="status">
      <p>Envie ao cliente agora: a senha inicial não aparece de novo depois que você sair desta página.</p>
      <textarea className={`${styles.endereco} ${styles.mensagemDoAcesso}`} readOnly value={mensagem} rows={8} aria-label="Mensagem de primeiro acesso" onFocus={(e) => e.currentTarget.select()} />
      <div className={styles.acoes}>
        {podeCompartilhar && <button className={styles.primario} type="button" onClick={compartilhar}>Compartilhar</button>}
        <button className={podeCompartilhar ? styles.secundario : styles.primario} type="button" onClick={copiar}>Copiar mensagem</button>
        {aoOcultar && <button className={styles.secundario} type="button" onClick={aoOcultar}>Ocultar</button>}
      </div>
      {aviso && <p className={styles.ajuda}>{aviso}</p>}
    </div>
  )
}
