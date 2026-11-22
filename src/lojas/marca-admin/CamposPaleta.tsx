'use client'

import { useField, useFormFields } from '@payloadcms/ui'
import { useId, useState } from 'react'
import Esqueleto from '@/ui/Esqueleto'

import { carregarLogotipo, idDoLogotipo } from './logotipo'
import { extrairCores, paletas, type CoresDaLoja } from './paleta'
import { obterFontes } from '../fontes'
import styles from './marca-admin.module.css'

function Amostras({ principal, secundaria, fundo }: CoresDaLoja & { fundo?: string }) {
  return (
    <span className={styles.amostras} aria-hidden="true">
      <span style={{ backgroundColor: principal }} />
      <span style={{ backgroundColor: secundaria }} />
      {fundo && <span style={{ backgroundColor: fundo }} />}
    </span>
  )
}

export default function CamposPaleta() {
  const legenda = useId()
  const { value: principal, setValue: definirPrincipal, disabled } = useField<string>({ path: 'cor' })
  const { value: secundaria, setValue: definirSecundaria } = useField<string>({ path: 'corSecundaria' })
  const { value: fonte, setValue: definirFonte } = useField<string>({ path: 'fonteDaLoja' })
  const fotoId = useFormFields(([fields]) => idDoLogotipo(fields.logo?.value))
  const [sugestao, setSugestao] = useState<{ id: number; cores: CoresDaLoja }>()
  const [analisando, setAnalisando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const coresSugeridas = sugestao?.id === fotoId ? sugestao?.cores : undefined

  function aplicar(cores: CoresDaLoja & { fonte?: string }) {
    definirPrincipal(cores.principal)
    definirSecundaria(cores.secundaria)
    if (cores.fonte) definirFonte(cores.fonte)
    setMensagem('Combinação aplicada. Salve a loja para publicar as alterações.')
  }

  async function sugerir() {
    if (!fotoId || analisando) return
    setAnalisando(true)
    setMensagem('')
    try {
      const imagem = await createImageBitmap(await carregarLogotipo(fotoId))
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 32
        canvas.height = 32
        const contexto = canvas.getContext('2d')
        if (!contexto) throw new Error()
        contexto.drawImage(imagem, 0, 0, 32, 32)
        const cores = extrairCores(contexto.getImageData(0, 0, 32, 32).data)
        if (!cores) throw new Error()
        setSugestao({ id: fotoId, cores })
        setMensagem('Sugestão pronta. Se quiser usar essas cores, aplique a paleta sugerida.')
      } finally {
        imagem.close()
      }
    } catch {
      setMensagem('Não foi possível extrair cores do logotipo. Escolha uma paleta ou informe as cores manualmente.')
    } finally {
      setAnalisando(false)
    }
  }

  return (
    <section className={styles.paletas} aria-labelledby={legenda}>
      <h3 id={legenda}>Combinações prontas</h3>
      <p>Escolha uma combinação de cores e fontes. Depois, personalize como quiser.</p>
      <div className={styles.gradePaletas}>
        {paletas.map((paleta) => {
          const selecionada = principal?.toUpperCase() === paleta.principal && secundaria?.toUpperCase() === paleta.secundaria && fonte === paleta.fonte
          return <button key={paleta.nome} type="button" className={styles.botaoPaleta} disabled={disabled} onClick={() => aplicar(paleta)}
            aria-pressed={selecionada}>
            <Amostras {...paleta} />
            <span className={styles.paletaTexto}>
              <strong style={{ fontFamily: obterFontes(paleta.fonte).titulo }}>{paleta.nome}</strong>
              <small>{paleta.descricao}</small>
              {selecionada && <span className={styles.paletaSelecionada}>Selecionada</span>}
            </span>
          </button>
        })}
      </div>
      {fotoId && (
        <div className={styles.acoes}>
          <button type="button" className={styles.botao} disabled={disabled || analisando} onClick={() => void sugerir()}>
            {analisando ? 'Analisando logotipo…' : 'Sugerir cores do logotipo'}
          </button>
          {coresSugeridas && (
            <button type="button" className={styles.botao} disabled={disabled} onClick={() => aplicar(coresSugeridas)}>
              <Amostras {...coresSugeridas} />
              Aplicar cores sugeridas
            </button>
          )}
        </div>
      )}
      <p role="status">{mensagem}</p>
      {analisando && <Esqueleto mensagem="Analisando logotipo…" />}
      <a className={styles.botao} href="#previa-da-vitrine" onClick={() => {
        const previa = document.getElementById('previa-da-vitrine')
        if (previa instanceof HTMLDetailsElement) previa.open = true
      }}>Abrir prévia da loja</a>
    </section>
  )
}
