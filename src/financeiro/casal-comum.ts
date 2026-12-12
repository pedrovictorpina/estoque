// Partes do modo casal que servem no servidor e no navegador (sem importar o Payload).

export type Privacidade = 'tudo' | 'valor'
export type Pessoa = { id: number; nome: string; privacidade: Privacidade }
/** As pessoas do financeiro do casal e quem está olhando (null para o Dev, que não é do casal). */
export type Casal = { eu: number | null; pessoas: Pessoa[] }

export const idDe = (valor: unknown): number | null => {
  const id = typeof valor === 'object' && valor ? (valor as { id?: unknown }).id : valor
  return typeof id === 'number' ? id : null
}

/** Nome que o par vê: o que a pessoa escolheu ou o começo do e-mail. */
export function nomeDaConta({ nome, email }: { nome?: string | null; email?: string | null }) {
  const escolhido = nome?.trim()
  if (escolhido) return escolhido
  const inicio = (email ?? '').split('@')[0].split(/[._-]/)[0]
  return inicio ? inicio.charAt(0).toUpperCase() + inicio.slice(1) : 'Sem nome'
}

export const pessoaDe = (casal: Casal, id: unknown) => casal.pessoas.find((pessoa) => pessoa.id === idDe(id))

/** "Nosso", "Meu" ou o nome do par. */
export function rotuloDoDono(casal: Casal, dono: unknown) {
  const id = idDe(dono)
  if (id === null) return 'Nosso'
  if (id === casal.eu) return 'Meu'
  return pessoaDe(casal, id)?.nome ?? 'Outra conta'
}

export const nomeRelativo = (casal: Casal, id: unknown) => idDe(id) === casal.eu ? 'você' : pessoaDe(casal, id)?.nome ?? 'alguém'

/** Lançamento pessoal do par que chega sem nome (o servidor já trocou a descrição). */
export function privadoPraMim(casal: Casal | null | undefined, dono: unknown) {
  const id = idDe(dono)
  if (!casal || id === null || id === casal.eu || casal.eu === null) return false
  return pessoaDe(casal, id)?.privacidade === 'valor'
}
