import styles from './marca-do-painel.module.css'

export function LogoDoPainel() {
  return <span className={styles.logo}><span className={styles.marca} aria-hidden="true">E</span><span>Estoque</span></span>
}

// O Payload usa este ícone como primeiro item do caminho de navegação, com link para o início do painel.
export function IconeDoPainel() {
  return (
    <span className={styles.inicio}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20h5v-6h4v6h5V9.5" />
      </svg>
      <span className={styles.rotuloInicio}>Início</span>
    </span>
  )
}

const recursosDoPainel = [
  'Estoque com o histórico de cada entrada e saída',
  'Vitrine online com os produtos da loja',
  'Contas a pagar e a receber em dia',
]

/** Painel da marca das telas de acesso: faixa no celular, coluna no computador. A classe global liga o layout de login-painel.css. */
export function PainelDaMarca() {
  return (
    <div className={`${styles.painelDaMarca} painel-de-acesso`}>
      <LogoDoPainel />
      <p className={styles.frase}>Sua loja em ordem, do estoque ao caixa.</p>
      <ul className={styles.recursos}>
        {recursosDoPainel.map((recurso) => <li key={recurso}>{recurso}</li>)}
      </ul>
    </div>
  )
}

export function CabecalhoDoLogin() {
  return (
    <>
      <PainelDaMarca />
      <div className={styles.introducao}><h1>Entrar no painel</h1><p>Use o e-mail e a senha da sua conta.</p></div>
    </>
  )
}
