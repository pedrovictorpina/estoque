import type { PayloadRequest } from 'payload'

import { imagemDoCliente } from '../lojas/imagem-do-cliente'

/** Lojas com logotipo e a conta de cliente vinculada a cada uma, para as telas do Dev. */
export async function lojasComContas(req: PayloadRequest) {
  const [{ docs: lojas }, { docs: contas }] = await Promise.all([
    req.payload.find({
      collection: 'tenants', depth: 1, pagination: false, sort: 'nome', overrideAccess: true, req,
      populate: { 'fotos-produtos': { filename: true } },
      select: { nome: true, slug: true, vitrineAtiva: true, usaLoja: true, financeiro: true, cobrancaEstoque: true, createdAt: true, logo: true, logoUrl: true, cor: true, corSecundaria: true },
    }),
    req.payload.find({
      collection: 'users', depth: 0, pagination: false, sort: 'email', overrideAccess: true, req,
      select: { email: true, emailSolicitado: true, trocarSenha: true, tenants: true, acessoLimitado: true, acessoAte: true, acessoSuspenso: true }, where: { role: { equals: 'admin' } },
    }),
  ])
  return lojas.map((loja) => ({
    loja,
    imagem: imagemDoCliente(loja),
    conta: contas.find(({ tenants }) => tenants?.some(({ tenant }) => (typeof tenant === 'object' ? tenant?.id : tenant) === loja.id)),
  }))
}

/** Contas criadas pelo convite que ainda não têm empresa: entram sem ver nada até o Dev liberar em Novo cliente. */
export async function contasAguardando(req: PayloadRequest) {
  const { docs } = await req.payload.find({
    collection: 'users', depth: 0, pagination: false, sort: 'createdAt', overrideAccess: true, req,
    select: { email: true, tenants: true, createdAt: true }, where: { role: { equals: 'admin' } },
  })
  return docs.filter(({ tenants }) => !tenants?.length).map(({ id, email, createdAt }) => ({ id, email, createdAt }))
}

export const normalizarBusca = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
