'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'

import styles from './clientes.module.css'

type Acao = 'email' | 'senha' | 'link-de-senha'
// Sem letras e números parecidos (l, 1, O, 0) para o cliente não errar ao digitar.
const caracteres = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#%*?'

function gerarSenha(tamanho = 14) {
  const sorteio = crypto.getRandomValues(new Uint32Array(tamanho))
  return Array.from(sorteio, (n) => caracteres[n % caracteres.length]).join('')
}

/** Texto pronto para colar no WhatsApp ou no e-mail do cliente. */
function mensagemDaSenha(email: string, senha: string) {
  return [
    'Olá! Sua senha do painel foi redefinida.',
    `E-mail: ${email}`,
    `Nova senha: ${senha}`,
    `Para entrar: ${window.location.origin}/admin`,
    'Depois de entrar, você pode trocar a senha na sua conta.',
  ].join('\n')
}

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    return false
  }
}

/** E-mail e senha da conta do cliente, para o Dev dar suporte sem abrir a ficha do usuário. */
export default function ContaDoCliente({ id, email: emailInicial, emailSolicitado }: { id: number; email: string; emailSolicitado: string | null }) {
  const router = useRouter()
  const base = useId()
  const [email, setEmail] = useState(emailInicial)
  const [pedido, setPedido] = useState(emailSolicitado)
  const [editando, setEditando] = useState<'email' | 'senha' | null>(null)
  const [senha, setSenha] = useState('')
  const [senhaDefinida, setSenhaDefinida] = useState('')
  const [link, setLink] = useState('')
  const [enviando, setEnviando] = useState<Acao | null>(null)
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')

  async function enviar(acao: Acao, valor?: string) {
    setEnviando(acao)
    setErro('')
    setMensagem('')
    try {
      const resposta = await fetch(`/api/contas/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao, valor }),
      })
      const dados = await resposta.json().catch(() => ({}))
      if (!resposta.ok) throw new Error(dados.message ?? 'Não foi possível alterar a conta.')
      return dados as { email?: string; link?: string }
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível alterar a conta.')
      return null
    } finally {
      setEnviando(null)
    }
  }

  async function salvarEmail(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const novo = String(new FormData(evento.currentTarget).get('email') ?? '')
    const dados = await enviar('email', novo)
    if (!dados?.email) return
    setEmail(dados.email)
    setPedido(null)
    setEditando(null)
    setMensagem('E-mail alterado. O cliente passa a entrar com o novo e-mail.')
    router.refresh()
  }

  async function salvarSenha(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!(await enviar('senha', senha))) return
    setSenhaDefinida(senha)
    setSenha('')
    setEditando(null)
  }

  async function novaSenhaEmUmClique() {
    const nova = gerarSenha()
    const salvo = enviar('senha', nova)
    // A cópia é pedida ainda dentro do clique: esperar o servidor antes faria o navegador recusar.
    const texto = salvo.then((dados) => {
      if (!dados) throw new Error('Senha não salva')
      return new Blob([mensagemDaSenha(email, nova)], { type: 'text/plain' })
    })
    const copiado = typeof ClipboardItem === 'undefined' ? Promise.resolve(false)
      : navigator.clipboard.write([new ClipboardItem({ 'text/plain': texto })]).then(() => true, () => false)
    if (!(await salvo)) return
    setSenhaDefinida(nova)
    setEditando(null)
    setMensagem(await copiado || await copiar(mensagemDaSenha(email, nova))
      ? 'Senha nova salva e mensagem copiada. Cole no WhatsApp ou no e-mail do cliente.'
      : 'Senha nova salva. Use “Copiar mensagem” para enviar ao cliente.')
  }

  async function gerarLink() {
    const dados = await enviar('link-de-senha')
    if (dados?.link) setLink(dados.link)
  }

  async function copiarComAviso(texto: string, oQue: string) {
    setMensagem(await copiar(texto) ? `${oQue} copiado.` : 'Selecione o texto e use o comando de copiar do seu dispositivo.')
  }

  return (
    <section className={styles.conta} aria-labelledby={`${base}-titulo`}>
      <h2 id={`${base}-titulo`} className={styles.subtitulo}>Conta do cliente</h2>

      <div className={styles.linhaDaConta}>
        <div>
          <span className={styles.rotulo}>E-mail de acesso</span>
          <strong className={styles.valorDaConta}>{email}</strong>
        </div>
        <div className={styles.acoes}>
          <button className={styles.secundario} type="button" onClick={() => copiarComAviso(email, 'E-mail')}>Copiar</button>
          <button className={styles.secundario} type="button" aria-expanded={editando === 'email'}
            onClick={() => setEditando(editando === 'email' ? null : 'email')}>Alterar e-mail</button>
        </div>
        {pedido && editando !== 'email' && (
          <div className={styles.formularioDaConta} role="status">
            <span>O cliente pediu para trocar o e-mail para <strong>{pedido}</strong>.</span>
            <div className={styles.acoes}>
              <button className={styles.primario} type="button" onClick={() => setEditando('email')}>Revisar e trocar</button>
            </div>
          </div>
        )}
        {editando === 'email' && (
          <form className={styles.formularioDaConta} onSubmit={salvarEmail}>
            <label htmlFor={`${base}-email`}>Novo e-mail</label>
            <input id={`${base}-email`} className={styles.endereco} name="email" type="email" required defaultValue={pedido ?? email} autoComplete="off" />
            <div className={styles.acoes}>
              <button className={styles.primario} type="submit" disabled={enviando === 'email'}>{enviando === 'email' ? 'Salvando…' : 'Salvar e-mail'}</button>
              <button className={styles.secundario} type="button" onClick={() => setEditando(null)}>Cancelar</button>
            </div>
          </form>
        )}
      </div>

      <div className={styles.linhaDaConta} data-empilhada>
        <div>
          <span className={styles.rotulo}>Senha</span>
          <span className={styles.ajuda}>Cliente esqueceu? Gere uma senha nova: ela é salva e a mensagem de acesso já vai copiada para você colar no WhatsApp.</span>
        </div>
        <div className={styles.acoes}>
          <button className={styles.primario} type="button" onClick={novaSenhaEmUmClique} disabled={enviando === 'senha'}>
            {enviando === 'senha' && !editando ? 'Gerando…' : 'Gerar nova senha e copiar'}
          </button>
          <button className={styles.secundario} type="button" aria-expanded={editando === 'senha'}
            onClick={() => { setEditando(editando === 'senha' ? null : 'senha'); setSenha(gerarSenha()) }}>Escolher a senha</button>
          <button className={styles.secundario} type="button" onClick={gerarLink} disabled={enviando === 'link-de-senha'}>
            {enviando === 'link-de-senha' ? 'Gerando…' : 'Gerar link de nova senha'}
          </button>
        </div>
        <p className={styles.notaDaConta}>A senha atual não pode ser exibida: o sistema guarda só uma versão protegida dela.</p>
        {editando === 'senha' && (
          <form className={styles.formularioDaConta} onSubmit={salvarSenha}>
            <label htmlFor={`${base}-senha`}>Nova senha <small>(mínimo de 8 caracteres; já sugerimos uma senha forte)</small></label>
            <div className={styles.campoComBotao}>
              <input id={`${base}-senha`} className={styles.endereco} type="text" required minLength={8} maxLength={128}
                value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" spellCheck={false} />
              <button className={styles.secundario} type="button" onClick={() => setSenha(gerarSenha())}>Gerar outra</button>
            </div>
            <p className={styles.ajuda}>O cliente será desconectado dos aparelhos em que estiver usando o painel.</p>
            <div className={styles.acoes}>
              <button className={styles.primario} type="submit" disabled={enviando === 'senha'}>{enviando === 'senha' ? 'Salvando…' : 'Salvar senha'}</button>
              <button className={styles.secundario} type="button" onClick={() => setEditando(null)}>Cancelar</button>
            </div>
          </form>
        )}
        {senhaDefinida && (
          <div className={styles.resultadoDaConta} role="status">
            <p>Senha alterada. Envie ao cliente agora: ela não aparece de novo depois que você sair desta página.</p>
            <div className={styles.campoComBotao}>
              <input className={styles.endereco} type="text" readOnly value={senhaDefinida} aria-label="Nova senha do cliente" onFocus={(e) => e.currentTarget.select()} />
              <button className={styles.primario} type="button" onClick={() => copiarComAviso(mensagemDaSenha(email, senhaDefinida), 'Mensagem')}>Copiar mensagem</button>
              <button className={styles.secundario} type="button" onClick={() => copiarComAviso(senhaDefinida, 'Senha')}>Copiar só a senha</button>
              <button className={styles.secundario} type="button" onClick={() => setSenhaDefinida('')}>Ocultar</button>
            </div>
          </div>
        )}
        {link && (
          <div className={styles.resultadoDaConta} role="status">
            <p>Envie este link ao cliente. Ele vale por 1 hora e serve para criar uma senha nova.</p>
            <div className={styles.campoComBotao}>
              <input className={styles.endereco} type="text" readOnly value={link} aria-label="Link para criar a senha" onFocus={(e) => e.currentTarget.select()} />
              <button className={styles.secundario} type="button" onClick={() => copiarComAviso(link, 'Link')}>Copiar</button>
            </div>
          </div>
        )}
      </div>

      {erro && <p className={styles.erroDaConta} role="alert">{erro}</p>}
      <p className={styles.estado} role="status">{mensagem}</p>
    </section>
  )
}
