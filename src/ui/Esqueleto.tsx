import styles from './esqueleto.module.css'

/** Formatos de carregamento. As telas do painel usam o formato da própria página para a troca não "pular". */
export type TipoDeEsqueleto = 'linhas' | 'cartoes' | 'pagina' | 'inicio' | 'modulo' | 'lista' | 'app' | 'planilha' | 'ajustes' | 'conversa'

const Osso = ({ classe = '' }: { classe?: string }) => <span className={`${styles.osso} ${classe}`} />
const repetir = (vezes: number) => Array.from({ length: vezes }, (_, i) => i)

function Linhas({ quantas }: { quantas: number }) {
  return (
    <div className={styles.linhas}>
      {repetir(quantas).map((i) => (
        <div key={i} className={styles.linha}>
          <Osso classe={styles.icone} />
          <div className={styles.textos}><Osso classe={styles.texto} /><Osso classe={styles.textoCurto} /></div>
          <Osso classe={styles.selo} />
        </div>
      ))}
    </div>
  )
}

const Indicadores = ({ quantos }: { quantos: number }) => (
  <div className={styles.indicadores}>
    {repetir(quantos).map((i) => (
      <div key={i} className={styles.cartao}><Osso classe={styles.rotulo} /><Osso classe={styles.numero} /><Osso classe={styles.textoCurto} /></div>
    ))}
  </div>
)

const Titulo = ({ voltar = false }: { voltar?: boolean }) => (
  <div className={styles.titulo}>
    {voltar && <Osso classe={styles.voltar} />}
    <Osso classe={styles.manchete} />
    <Osso classe={styles.subtitulo} />
  </div>
)

function Conteudo({ tipo }: { tipo: TipoDeEsqueleto }) {
  switch (tipo) {
    case 'inicio':
      return (
        <>
          <Titulo />
          <Indicadores quantos={4} />
          <div className={styles.dupla}>{repetir(2).map((i) => <div key={i} className={`${styles.cartao} ${styles.faixa}`}><Osso classe={styles.icone} /><Osso classe={styles.texto} /></div>)}</div>
          <div className={styles.dupla}>{repetir(2).map((i) => <div key={i} className={styles.cartao}><Osso classe={styles.rotulo} /><Linhas quantas={4} /></div>)}</div>
        </>
      )
    case 'modulo':
      return (
        <>
          <Titulo voltar />
          <Osso classe={styles.abas} />
          <Indicadores quantos={4} />
          <div className={styles.cartao}><Osso classe={styles.rotulo} /><Linhas quantas={3} /></div>
        </>
      )
    case 'lista':
      return (
        <>
          <Titulo />
          <Osso classe={styles.busca} />
          <div className={styles.cartao}><Linhas quantas={7} /></div>
        </>
      )
    case 'app':
      return (
        <>
          <Titulo />
          <div className={`${styles.cartao} ${styles.destaque}`}><Osso classe={styles.rotulo} /><Osso classe={styles.numero} /><Osso classe={styles.grafico} /></div>
          <div className={styles.cartao}><Linhas quantas={5} /></div>
        </>
      )
    case 'planilha':
      return (
        <>
          <Titulo />
          <div className={styles.controles}><Osso classe={styles.capsula} /><Osso classe={styles.capsulaLarga} /></div>
          <div className={styles.cartao}><Linhas quantas={4} /></div>
          <div className={styles.cartao}><Linhas quantas={6} /></div>
        </>
      )
    case 'ajustes':
      return (
        <>
          <Titulo />
          {[3, 6, 3].map((quantas, i) => (
            <div key={i} className={`${styles.cartao} ${styles.ajustes}`}>
              {repetir(quantas).map((j) => <div key={j} className={styles.opcao}><Osso classe={styles.texto} /><Osso classe={styles.chave} /></div>)}
            </div>
          ))}
        </>
      )
    case 'conversa':
      return (
        <>
          <Titulo />
          <div className={`${styles.cartao} ${styles.destaque}`}><Osso classe={styles.balao} /><Osso classe={`${styles.balao} ${styles.balaoCurto}`} /></div>
          <Osso classe={styles.busca} />
        </>
      )
    case 'pagina':
    case 'cartoes':
      return (
        <>
          {tipo === 'pagina' && <Titulo />}
          <div className={styles.grade}>
            {repetir(tipo === 'pagina' ? 6 : 3).map((i) => (
              <div key={i} className={styles.cartao}><Osso classe={styles.imagem} /><Osso classe={styles.texto} /><Osso classe={styles.textoCurto} /></div>
            ))}
          </div>
        </>
      )
    default:
      return <Linhas quantas={3} />
  }
}

export default function Esqueleto({ mensagem = 'Carregando…', tipo = 'linhas' }: { mensagem?: string; tipo?: TipoDeEsqueleto }) {
  return (
    <div className={styles.conteudo} role="status" aria-live="polite" aria-busy="true">
      <span className={styles.oculto}>{mensagem}</span>
      <div className={styles.formas} aria-hidden="true"><Conteudo tipo={tipo} /></div>
    </div>
  )
}

/** App financeiro enquanto carrega: o menu dele (lateral no computador, barra no rodapé no celular) e a aba pedida. */
export function EsqueletoDoApp({ tipo, mensagem }: { tipo: TipoDeEsqueleto; mensagem: string }) {
  return (
    <div className={styles.app}>
      <div className={styles.menuDoApp} aria-hidden="true">
        <Osso classe={styles.marca} />
        {repetir(4).map((i) => <Osso key={i} classe={styles.itemDoMenu} />)}
      </div>
      <Esqueleto tipo={tipo} mensagem={mensagem} />
    </div>
  )
}

/** Menu do Dev enquanto a página carrega; só aparece com html[data-menu-dev] (marcado pelo MenuDoPainel). */
export function EsqueletoDoMenu() {
  return (
    <div className={styles.menu} aria-hidden="true">
      <Osso classe={styles.marca} />
      {repetir(4).map((i) => <Osso key={i} classe={styles.itemDoMenu} />)}
      <Osso classe={styles.rotulo} />
      {repetir(2).map((i) => <Osso key={i} classe={styles.itemDoMenu} />)}
    </div>
  )
}
