'use client'

import { useField, useFormFields } from '@payloadcms/ui'
import { useEffect, useRef, useState } from 'react'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'

import { corDaMarca } from '../../app/(vitrine)/marca'
import '../../app/(vitrine)/vitrine.css'
import '../../app/(vitrine)/modelos.css'
import '../../app/(vitrine)/colecao.css'
import { identidadeDaVitrine, modelosDaVitrine } from '../modelos-vitrine'
import CapaDaVitrine from '../CapaDaVitrine'
import CartaoDaVitrine from '../CartaoDaVitrine'
import { estiloDaVitrine } from '../estilo-vitrine'
import { carregarLogotipo, idDoLogotipo } from './logotipo'
import styles from './marca-admin.module.css'

type Tema = 'claro' | 'escuro' | 'automatico'

export default function PreviaDaLoja() {
  const nome = useFormFields(([campos]) => campos.nome?.value) as string | undefined
  const descricao = useFormFields(([campos]) => campos.descricao?.value) as string | undefined
  const principal = useFormFields(([campos]) => campos.cor?.value) as string | undefined
  const secundaria = useFormFields(([campos]) => campos.corSecundaria?.value) as string | undefined
  const fonte = useFormFields(([campos]) => campos.fonteDaLoja?.value) as string | undefined
  const temaDaLoja = useFormFields(([campos]) => campos.tema?.value) as Tema | undefined
  const { value: modelo, setValue: definirModelo, disabled: modeloDesabilitado } = useField<string>({ path: 'modeloVitrine' })
  const personalizar = useFormFields(([campos]) => campos.usarMarcaNaVitrine?.value)
  const estilo = useFormFields(([campos]) => campos.estiloVitrine?.value)
  const chamada = useFormFields(([campos]) => campos.chamadaVitrine?.value) as string | undefined
  const logoUrl = useFormFields(([campos]) => campos.logoUrl?.value) as string | undefined
  const fotoId = useFormFields(([campos]) => idDoLogotipo(campos.logo?.value))
  const details = useRef<HTMLDetailsElement>(null)
  const [visivel, setVisivel] = useState(false)
  const [tela, setTela] = useState<'celular' | 'ampla'>('ampla')
  const [tema, setTema] = useState<Tema>()
  const [foto, setFoto] = useState<{ id: number; url: string }>()

  useEffect(() => {
    function abrirPeloAtalho() {
      if (location.hash !== '#previa-da-vitrine' || !details.current) return
      details.current.open = true
      details.current.scrollIntoView({ block: 'start' })
    }
    abrirPeloAtalho()
    window.addEventListener('hashchange', abrirPeloAtalho)
    return () => window.removeEventListener('hashchange', abrirPeloAtalho)
  }, [])

  useEffect(() => {
    if (!visivel || !fotoId) return
    const controller = new AbortController()
    let url: string | undefined
    carregarLogotipo(fotoId, controller.signal).then((arquivo) => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(arquivo)
      setFoto({ id: fotoId, url })
    }).catch(() => {})
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [fotoId, visivel])

  const logoExterna = URL.parse(logoUrl ?? '')
  const imagem = foto && foto.id === fotoId ? foto.url
    : logoExterna?.protocol === 'https:' && !logoExterna.username && !logoExterna.password ? logoExterna.href : undefined
  const identidade = identidadeDaVitrine(modelo, personalizar, principal, secundaria, fonte)
  const titulo = nome?.trim() || 'Nome da loja'

  return (
    <details className={styles.abrirPrevia} id="previa-da-vitrine" ref={details}
      onToggle={(event) => setVisivel(event.currentTarget.open)}>
      <summary className={styles.botao}>Prévia da loja</summary>
      <div className={styles.conteudoPrevia}>
        <div className={styles.temaPrevia}>
          <label htmlFor="modelo-previa-loja">Experimentar modelo</label>
          <select id="modelo-previa-loja" value={identidade.modelo} disabled={modeloDesabilitado}
            onChange={(event) => definirModelo(event.currentTarget.value)}>
            {modelosDaVitrine.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
          <small>A vitrine pública só muda ao salvar.</small>
        </div>
        <div className={styles.temaPrevia}>
          <span>Visualizar em</span>
          <button type="button" className={styles.botao} aria-pressed={tela === 'ampla'} onClick={() => setTela('ampla')}>Tela ampla</button>
          <button type="button" className={styles.botao} aria-pressed={tela === 'celular'} onClick={() => setTela('celular')}>Celular</button>
        </div>
        <div className={styles.temaPrevia}>
          <label htmlFor="tema-previa-loja">Tema da prévia</label>
          <SeletorPersonalizado id="tema-previa-loja" rotulo="Tema da prévia" valor={tema ?? ''}
            aoAlterar={(valor) => setTema((valor || undefined) as Tema | undefined)}
            opcoes={[{ valor: '', rotulo: 'Padrão da loja' }, { valor: 'claro', rotulo: 'Claro' }, { valor: 'escuro', rotulo: 'Escuro' }]} />
        </div>
        <div className={`vitrine ${styles.previaVitrine}`} data-tela={tela} data-modelo={identidade.modelo} data-tema={tema ?? temaDaLoja ?? 'automatico'} style={corDaMarca(identidade.cor, identidade.secundaria, identidade.fonte)}>
          <div className="colecao colecao--previa" data-estilo={estiloDaVitrine(estilo)}>
            <CapaDaVitrine previa nome={titulo} descricao={descricao} chamada={chamada} marca={
              <span className="marca-vitrine" aria-hidden="true">
                {imagem ? <img src={imagem} className="marca-vitrine__logo" alt="" width={48} height={48} referrerPolicy="no-referrer" />
                  : Array.from(titulo)[0]?.toLocaleUpperCase('pt-BR')}
              </span>
            } />
            <div className="colecao-grade">
              <CartaoDaVitrine previa nome="Produto de exemplo" descricao="Descrição curta do produto." precoCentavos={5990} disponivel />
              <CartaoDaVitrine previa nome="Outro produto" precoCentavos={8900} disponivel={false} />
            </div>
          </div>
        </div>
      </div>
    </details>
  )
}
