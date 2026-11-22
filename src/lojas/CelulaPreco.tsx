import { formatarPreco } from './moeda'

export default function CelulaPreco({ cellData }: { cellData: unknown }) {
  return typeof cellData === 'number' ? formatarPreco(cellData) : '—'
}
