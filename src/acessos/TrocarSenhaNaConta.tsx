'use client'

import { useState } from 'react'

import styles from './primeiro-acesso/primeiro-acesso.module.css'

const SENHA_MINIMA = 8

/**
 * Troca de senha do cliente na tela "Conta" do Payload: passa por api/minha-conta, que exige a senha atual.
 * A troca nativa do Payload vai pela REST, que o hook de users recusa para quem não é Dev.
 */
export default function TrocarSenhaNaConta() {
  const [campos, setCampos] = useState({ atual: '', nova: '', repetir: '' })
  const [estado, setEstado] = useState<{ erro?: string; ocupado?: boolean }>({})

  async function enviar() {
    if (!campos.atual) return setEstado({ erro: 'Informe a senha atual.' })
    if (campos.nova.length < SENHA_MINIMA) return setEstado({ erro: `A nova senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` })
    if (campos.nova !== campos.repetir) return setEstado({ erro: 'As duas senhas novas não são iguais.' })
    setEstado({ ocupado: true })
    try {
      const resposta = await fetch('/api/minha-conta', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao: 'senha', atual: campos.atual, nova: campos.nova }),
      })
      const dados = await resposta.json().catch(() => ({})) as { error?: string }
      if (!resposta.ok) throw new Error(dados.error ?? 'Não foi possível trocar a senha.')
      // A troca encerra as sessões: volta ao login apontando para esta tela.
      window.location.assign(`/admin/login?redirect=${encodeURIComponent(window.location.pathname)}`)
    } catch (falha) {
      setEstado({ erro: falha instanceof Error ? falha.message : 'Não foi possível trocar a senha.' })
    }
  }

  const campo = (nome: keyof typeof campos, rotulo: string, autoComplete: string) => (
    <label key={nome}>{rotulo}
      {/* span: o olho do SenhasDoPainel se posiciona pelo pai do campo. */}
      <span><input type="password" autoComplete={autoComplete} value={campos[nome]}
        onChange={(e) => setCampos((atual) => ({ ...atual, [nome]: e.target.value }))}
        // Sem isto o Enter enviaria o form da tela Conta (salva o documento e a senha não muda).
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void enviar() } }} /></span>
    </label>
  )

  return (
    <section aria-labelledby="trocar-senha-titulo" style={{ maxWidth: 440, marginBlock: 24 }}>
      {/* O botão nativo "Alterar senha" grava pela REST e seria recusado; este formulário o substitui. */}
      <style>{'#change-password{display:none}'}</style>
      <h3 id="trocar-senha-titulo">Alterar senha</h3>
      {/* div e não form: a tela "Conta" já é um form do Payload, e form aninhado enviaria o de fora. */}
      <div className={styles.formulario}>
        {campo('atual', 'Senha atual', 'current-password')}
        {campo('nova', 'Nova senha', 'new-password')}
        {campo('repetir', 'Repita a nova senha', 'new-password')}
        {estado.erro && <p className={styles.erro} role="alert">{estado.erro}</p>}
        <button className={styles.primario} type="button" onClick={enviar} disabled={estado.ocupado}>
          {estado.ocupado ? 'Trocando…' : 'Trocar senha'}
        </button>
      </div>
    </section>
  )
}
