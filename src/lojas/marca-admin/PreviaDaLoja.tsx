'use client'

import { useFormFields } from '@payloadcms/ui'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'

import { corDaMarca } from '../../app/(vitrine)/marca'
import '../../app/(vitrine)/vitrine.css'
import { formatarPreco } from '../moeda'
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
  const logoUrl = useFormFields(([campos]) => campos.logoUrl?.value) as string | undefined
  const fotoId = useFormFields(([campos]) => idDoLogotipo(campos.logo?.value))
  const fundoId = useFormFields(([campos]) => idDoLogotipo(campos.imagemDeFundo?.value))
  const details = useRef<HTMLDetailsElement>(null)
  const [visivel, setVisivel] = useState(false)
  const [tema, setTema] = useState<Tema>()
  const [foto, setFoto] = useState<{ id: number; url: string }>()
  const [fundo, setFundo] = useState<{ id: number; url: string }>()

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

  useEffect(() => {
    if (!visivel || !fundoId) return
    const controller = new AbortController()
    let url: string | undefined
    carregarLogotipo(fundoId, controller.signal).then((arquivo) => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(arquivo)
      setFundo({ id: fundoId, url })
    }).catch(() => {})
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [fundoId, visivel])

  const logoExterna = URL.parse(logoUrl ?? '')
  const imagem = foto && foto.id === fotoId ? foto.url
    : logoExterna?.protocol === 'https:' && !logoExterna.username && !logoExterna.password ? logoExterna.href : undefined
  const titulo = nome?.trim() || 'Nome da loja'

  return (
    <details className={styles.abrirPrevia} id="previa-da-vitrine" ref={details}
      onToggle={(event) => setVisivel(event.currentTarget.open)}>
      <summary className={styles.botao}>Prévia da loja</summary>
      <div className={styles.conteudoPrevia}>
        <div className={styles.temaPrevia}>
          <label htmlFor="tema-previa-loja">Tema da prévia</label>
          <SeletorPersonalizado id="tema-previa-loja" rotulo="Tema da prévia" valor={tema ?? ''}
            aoAlterar={(valor) => setTema((valor || undefined) as Tema | undefined)}
            opcoes={[{ valor: '', rotulo: 'Padrão da loja' }, { valor: 'claro', rotulo: 'Claro' }, { valor: 'escuro', rotulo: 'Escuro' }]} />
        </div>
        <div className={`vitrine ${styles.previaVitrine}`} data-tema={tema ?? temaDaLoja ?? 'automatico'} style={corDaMarca(principal, secundaria, fonte)}>
          <div className="vitrine__titulo vitrine__titulo--loja"
            style={fundo && fundo.id === fundoId ? { '--imagem-fachada': `url("${fundo.url}")` } as CSSProperties : undefined}>
            <span className="marca-vitrine" aria-hidden="true">
              {imagem ? <img src={imagem} className="marca-vitrine__logo" alt="" width={48} height={48} referrerPolicy="no-referrer" />
                : Array.from(titulo)[0]?.toLocaleUpperCase('pt-BR')}
            </span>
            <div><h3>{titulo}</h3>{descricao && <p>{descricao}</p>}</div>
          </div>
          <div className="vitrine__produto">
            <h4>Produto de exemplo</h4>
            <div className="vitrine__oferta">
              <span className="vitrine__preco">{formatarPreco(5990)}</span>
              <span className="vitrine__status" data-disponivel="true">Disponível</span>
            </div>
          </div>
        </div>
      </div>
    </details>
  )
}
