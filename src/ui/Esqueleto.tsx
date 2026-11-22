import styles from './esqueleto.module.css'

export default function Esqueleto({ mensagem = 'Carregando…', tipo = 'linhas' }: {
  mensagem?: string
  tipo?: 'linhas' | 'cartoes' | 'pagina'
}) {
  return (
    <div className={styles.conteudo} role="status" aria-label={mensagem}>
      <span className={styles.oculto}>{mensagem}</span>
      <div className={styles.barra} aria-hidden="true" />
      <div className={`${styles.grade} ${tipo !== 'linhas' ? styles.cartoes : ''}`} aria-hidden="true">
        {(tipo === 'pagina' ? [1, 2, 3, 4, 5, 6] : [1, 2, 3]).map((item) => (
          <div key={item} className={styles.bloco}>
            {tipo !== 'linhas' && <div className={styles.imagem} />}
            <div className={styles.linha} />
            <div className={styles.curta} />
          </div>
        ))}
      </div>
    </div>
  )
}
