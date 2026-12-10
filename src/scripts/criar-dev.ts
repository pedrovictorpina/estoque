import { getPayload } from 'payload'

import { gerarSenha } from '../clientes/senha-inicial'

/**
 * Cria a conta Dev da plataforma num banco novo (produção), já que o cadastro de primeiro usuário pela web é bloqueado.
 * Uso: DATABASE_URL e PAYLOAD_SECRET do ambiente de produção, e `npm run dev:criar -- voce@empresa.com`.
 * A senha inicial aparece só neste terminal; ao entrar, o painel pede uma senha nova.
 */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase() ?? ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Informe o e-mail do Dev: npm run dev:criar -- voce@empresa.com')
  if (!process.env.DATABASE_URL || !process.env.PAYLOAD_SECRET) throw new Error('Defina DATABASE_URL e PAYLOAD_SECRET do ambiente de produção.')
  // Produção: o schema vem das migrações; fora disso o Payload tentaria o push no banco online.
  Object.assign(process.env, { NODE_ENV: 'production' })

  const { default: config } = await import('../payload.config')
  const payload = await getPayload({ config })
  const { totalDocs } = await payload.count({ collection: 'users', overrideAccess: true, where: { email: { equals: email } } })
  if (totalDocs) throw new Error('Já existe uma conta com este e-mail.')

  const senha = gerarSenha()
  const dev = await payload.create({ collection: 'users', overrideAccess: true, data: { email, password: senha, role: 'dev' } })
  // Criada sem um Dev logado, a conta perde a marca no create; gravada à parte, ela fica.
  await payload.update({ collection: 'users', id: dev.id, overrideAccess: true, data: { trocarSenha: true } })
  console.log(`\nConta Dev criada: ${email}\nSenha inicial: ${senha}\nEntre em /admin e crie a sua senha.\n`)
}

main().then(() => process.exit(0), (erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : erro)
  process.exit(1)
})
