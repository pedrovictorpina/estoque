import { cache } from 'react'
import type { Payload, PayloadRequest } from 'payload'

import { imagemDoCliente } from '../lojas/imagem-do-cliente'

const camposDaLoja = { nome: true, slug: true, vitrineAtiva: true, usaLoja: true, financeiro: true, cobrancaEstoque: true, createdAt: true, logo: true, logoUrl: true, cor: true, corSecundaria: true } as const
const camposDaConta = { email: true, emailSolicitado: true, trocarSenha: true, tenants: true, acessoLimitado: true, acessoAte: true, acessoSuspenso: true } as const
const idDoTenant = (tenant: unknown) => (typeof tenant === 'object' && tenant ? (tenant as { id: number }).id : tenant as number | null | undefined)

// Uma leitura por requisição: o menu, o Início e as telas do Dev pedem os mesmos dados. A chave é o `payload`
// (o mesmo objeto em toda a requisição); o `req` muda a cada createLocalReq e não serviria.
const lerLojasEContas = cache(async (payload: Payload) => {
  const [{ docs: lojas }, { docs: contas }] = await Promise.all([
    payload.find({
      collection: 'tenants', depth: 1, pagination: false, sort: 'nome', overrideAccess: true,
      populate: { 'fotos-produtos': { filename: true } }, select: camposDaLoja,
    }),
    payload.find({
      collection: 'users', depth: 0, pagination: false, sort: 'email', overrideAccess: true,
      select: { ...camposDaConta, createdAt: true }, where: { role: { equals: 'admin' } },
    }),
  ])
  return { lojas, contas }
})

/** Lojas com logotipo e a conta de cliente vinculada a cada uma, para as telas do Dev. */
export async function lojasComContas(req: PayloadRequest) {
  const { lojas, contas } = await lerLojasEContas(req.payload)
  // Invertido para a primeira conta (por e-mail) de cada loja ganhar, como no `find` de antes.
  const contaDaLoja = new Map(contas.flatMap((conta) => (conta.tenants ?? []).map(({ tenant }) => [idDoTenant(tenant), conta] as const)).reverse())
  return lojas.map((loja) => ({ loja, imagem: imagemDoCliente(loja), conta: contaDaLoja.get(loja.id) }))
}

/** Só a loja pedida e a conta de cliente dela, nos mesmos campos de `lojasComContas`. */
export async function clienteDaLoja(req: PayloadRequest, id: number) {
  const [loja, { docs: [conta] }] = await Promise.all([
    req.payload.findByID({
      collection: 'tenants', id, depth: 1, overrideAccess: true, req, disableErrors: true,
      populate: { 'fotos-produtos': { filename: true } }, select: camposDaLoja,
    }),
    req.payload.find({
      collection: 'users', depth: 0, limit: 1, pagination: false, sort: 'email', overrideAccess: true, req,
      select: camposDaConta, where: { role: { equals: 'admin' }, 'tenants.tenant': { equals: id } },
    }),
  ])
  return loja ? { loja, imagem: imagemDoCliente(loja), conta } : undefined
}

/** Contas criadas pelo convite que ainda não têm empresa: entram sem ver nada até o Dev liberar em Novo cliente. */
export async function contasAguardando(req: PayloadRequest) {
  const { contas } = await lerLojasEContas(req.payload)
  return contas.filter(({ tenants }) => !tenants?.length)
    .map(({ id, email, createdAt }) => ({ id, email, createdAt }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export const normalizarBusca = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
