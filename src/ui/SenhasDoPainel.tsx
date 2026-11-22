'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import IconeSenha from './IconeSenha'
import styles from './senhas-do-painel.module.css'

function ControleSenha({ input, host }: { input: HTMLInputElement; host: HTMLElement }) {
  const [visivel, setVisivel] = useState(false)
  const rotulo = input.name === 'confirm-password' ? 'confirmação da senha' : 'senha'

  useEffect(() => {
    host.classList.add(styles.campo)
    return () => {
      host.classList.remove(styles.campo)
      if (input.dataset.senhaVisivel) {
        input.type = 'password'
        delete input.dataset.senhaVisivel
      }
    }
  }, [input, host])

  return (
    <button
      type="button"
      className={styles.controle}
      aria-label={`${visivel ? 'Ocultar' : 'Mostrar'} ${rotulo}`}
      aria-controls={input.id || undefined}
      onPointerDown={(event) => {
        if (document.activeElement === input) event.preventDefault()
      }}
      onClick={() => {
        const mostrar = !visivel
        if (mostrar) input.dataset.senhaVisivel = 'true'
        else delete input.dataset.senhaVisivel
        input.type = mostrar ? 'text' : 'password'
        setVisivel(mostrar)
      }}
    >
      <IconeSenha visivel={visivel} />
    </button>
  )
}

export default function SenhasDoPainel() {
  const [campos, setCampos] = useState<{ input: HTMLInputElement; host: HTMLElement; chave: string }[]>([])

  useEffect(() => {
    const chaves = new WeakMap<HTMLInputElement, string>()
    let proximaChave = 0

    function atualizar() {
      const encontrados = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="password"], input[data-senha-visivel]'))
        .flatMap((input) => {
          if (!input.parentElement || input.disabled || input.readOnly) return []
          const chave = chaves.get(input) ?? String(++proximaChave)
          chaves.set(input, chave)
          return [{ input, host: input.parentElement, chave }]
        })

      setCampos((atuais) => atuais.length === encontrados.length && atuais.every(({ input, host }, index) =>
        input === encontrados[index].input && host === encontrados[index].host) ? atuais : encontrados)
    }

    // shortcut: o Payload não oferece um controle de senha compartilhado para todas as telas, use o slot nativo quando estiver disponível.
    const observer = new MutationObserver(atualizar)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['type', 'disabled', 'readonly'] })
    atualizar()
    return () => observer.disconnect()
  }, [])

  return campos.map(({ input, host, chave }) => createPortal(<ControleSenha input={input} host={host} />, host, chave))
}
