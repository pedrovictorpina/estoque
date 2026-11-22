import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { Payload, PayloadRequest } from 'payload'
import sharp from 'sharp'

import { pastaDasFotos, tiposDeFoto } from '../../lojas/fotos-storage'
import { obterRelatorio } from './dados'
import { formatarDia } from './periodo'

const inteiro = new Intl.NumberFormat('pt-BR')
const entidades = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }
const texto = (valor: string) => valor.replace(/[&<>"']/g, (sinal) => entidades[sinal as keyof typeof entidades])

async function marca(payload: Payload, user: PayloadRequest['user'], lojaId?: number) {
  if (!lojaId) return { cor: '#155e53' }

  const loja = await payload.findByID({
    collection: 'tenants', id: lojaId, user, overrideAccess: false, depth: 0, select: { cor: true, logo: true },
  })
  const cor = /^#[0-9a-f]{6}$/i.test(loja.cor) ? loja.cor : '#155e53'
  if (!loja.logo) return { cor }

  const foto = await payload.findByID({
    collection: 'fotos-produtos', id: typeof loja.logo === 'object' ? loja.logo.id : loja.logo,
    user, overrideAccess: false, disableErrors: true, depth: 0, select: { filename: true, mimeType: true, tenant: true },
  })
  const dono = typeof foto?.tenant === 'object' ? foto.tenant?.id : foto?.tenant
  if (dono !== loja.id || !foto?.filename || basename(foto.filename) !== foto.filename || !foto.mimeType || !tiposDeFoto.includes(foto.mimeType)) return { cor }

  try {
    const dados = await readFile(join(pastaDasFotos(), foto.filename))
    const logo = await sharp(dados).resize(64, 64, { fit: 'contain', background: '#ffffff' }).png().toBuffer()
    return { cor, logo: logo.toString('base64') }
  } catch {
    return { cor }
  }
}

export async function renderizarRelatorioPng(payload: Payload, user: PayloadRequest['user'], dados: Awaited<ReturnType<typeof obterRelatorio>>) {
  const loja = dados.lojas.length === 1 ? dados.lojas[0] : undefined
  const { cor, logo } = await marca(payload, user, loja?.id)
  const nome = loja?.nome ?? (dados.lojas.length ? `${dados.lojas.length} lojas selecionadas` : 'Nenhuma loja selecionada')
  const nomeInteiro = Array.from(nome)
  const exibido = nomeInteiro.length > 48 ? `${nomeInteiro.slice(0, 47).join('')}…` : nome
  const resumo = dados.resumo
  const totais = [
    { rotulo: 'Saldo na abertura', valor: resumo.saldoInicial },
    { rotulo: 'Saldos cadastrados', valor: resumo.saldoCadastrado },
    { rotulo: 'Saldo no fechamento', valor: resumo.saldoFinal },
  ]
  const series = [
    { rotulo: 'Entradas', valor: resumo.entradas, cor: '#28795b' },
    { rotulo: 'Saídas', valor: resumo.saidas, cor: '#a4433b' },
    { rotulo: 'Ajustes líquidos', valor: resumo.ajustes, cor: '#5668b4' },
  ]
  const maior = Math.max(1, ...series.map(({ valor }) => Math.abs(valor)))
  const legenda = dados.coberturaDesde
    ? `Histórico registrado desde ${formatarDia(dados.coberturaDesde)} no escopo selecionado.`
    : 'Nenhuma movimentação registrada no escopo selecionado.'

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="960" height="610" viewBox="0 0 960 610">
    <rect width="960" height="610" fill="#f5f7f7"/>
    <rect width="960" height="10" fill="${cor}"/>
    ${logo ? `<image x="844" y="32" width="64" height="64" xlink:href="data:image/png;base64,${logo}"/>` : ''}
    <g font-family="sans-serif" fill="#182925">
      <text x="48" y="57" font-size="28" font-weight="bold">Relatório de estoque</text>
      <text x="48" y="93" font-size="21">${texto(exibido)}</text>
      <text x="48" y="126" font-size="18">${formatarDia(dados.inicio)} a ${formatarDia(dados.fim)} · Brasília</text>
      ${totais.map(({ rotulo, valor }, indice) => {
        const x = 48 + indice * 296
        return `<rect x="${x}" y="159" width="272" height="98" rx="9" fill="#ffffff"/>
          <text x="${x + 16}" y="190" font-size="16">${rotulo}</text>
          <text x="${x + 16}" y="230" font-size="27" font-weight="bold">${inteiro.format(valor)}</text>`
      }).join('')}
      <text x="48" y="304" font-size="20" font-weight="bold">Movimentações no período</text>
      ${series.map(({ rotulo, valor, cor: corDaSerie }, indice) => {
        const y = 342 + indice * 67
        return `<text x="48" y="${y}" font-size="17">${rotulo}</text>
          <text x="912" y="${y}" font-size="17" text-anchor="end" font-weight="bold">${inteiro.format(valor)}</text>
          <rect x="48" y="${y + 13}" width="864" height="10" rx="5" fill="#e2e9e7"/>
          <rect x="48" y="${y + 13}" width="${Math.abs(valor) / maior * 864}" height="10" rx="5" fill="${corDaSerie}"/>`
      }).join('')}
      <text x="48" y="565" font-size="16" fill="#405451">${texto(legenda)}</text>
    </g>
  </svg>`

  return sharp(Buffer.from(svg)).png().toBuffer()
}
