export default function CelulaPublicado({ cellData }: { cellData: unknown }) {
  return cellData === true ? 'Sim' : 'Não'
}
