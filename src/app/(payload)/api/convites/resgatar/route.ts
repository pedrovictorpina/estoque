import config from '@payload-config'
import { getPayload } from 'payload'

import { ErroHttp, resposta, responderFalha } from '@/api/erros'
import { redeemInvite } from '@/convites/server'

async function readRegistration(request: Request): Promise<unknown> {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json' || !request.body) {
    throw new ErroHttp(415, 'Envie os dados do cadastro em JSON.')
  }

  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0
  let text = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 4096) {
      await reader.cancel()
      throw new ErroHttp(413, 'Os dados do cadastro excedem o tamanho permitido.')
    }
    text += decoder.decode(value, { stream: true })
  }
  try {
    return JSON.parse(text + decoder.decode())
  } catch {
    throw new ErroHttp(400, 'Envie os dados do cadastro no formato esperado.')
  }
}

export async function POST(request: Request) {
  try {
    const input = await readRegistration(request)
    const payload = await getPayload({ config })
    const { loja } = await redeemInvite(payload, input)
    return resposta(loja === null
      ? { message: 'Sua conta foi criada. O acesso será liberado por quem convidou você.' }
      : { message: 'Sua conta foi criada. Entre com seu e-mail e senha.' }, 201)
  } catch (error) {
    return responderFalha(error, 'api/convites/resgatar')
  }
}
