import styles from './marca-do-painel.module.css'

export function LogoDoPainel() {
  return <span className={styles.logo}><span className={styles.marca} aria-hidden="true">E</span><span>Estoque</span></span>
}

export function IconeDoPainel() {
  return <span className={styles.icone} aria-label="Estoque">E</span>
}

export function CabecalhoDoLogin() {
  return <div className={styles.introducao}><h1>Entrar no painel</h1><p>Use seu e-mail e sua senha para acessar sua conta.</p></div>
}
