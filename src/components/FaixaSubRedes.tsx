import type { BlocoMapa } from '../api/tipos'
import { textoPercentual } from '../ocupacao'

// /29 e /30 enchem com 6 ou 2 hosts: ficam num cinza neutro, fora da escala de alerta.
function nivel(bloco: BlocoMapa): string {
  if (bloco.prefixo >= 29) return 'pequena'
  if (bloco.percentual >= 95) return 'critico'
  if (bloco.percentual > 85) return 'atencao'
  if (bloco.percentual > 50) return 'normal'
  return 'baixa'
}

interface Props {
  blocos: BlocoMapa[]
  rotulo: string
  alta?: boolean
}

// Um bloco por sub-rede, na largura do tamanho dela: um /23 ocupa o dobro de um /24.
export function FaixaSubRedes({ blocos, rotulo, alta = false }: Props) {
  if (blocos.length === 0) {
    return <span className="faixa-subredes faixa-subredes--vazia">Sem sub-redes IPv4</span>
  }
  return (
    <span className={alta ? 'faixa-subredes faixa-subredes--alta' : 'faixa-subredes'} role="img" aria-label={rotulo}>
      {blocos.map((b) => (
        <span
          key={b.subRedeId}
          className={`faixa-subredes__bloco faixa-subredes__bloco--${nivel(b)}`}
          style={{ flexGrow: 2 ** (32 - b.prefixo) }}
          title={`${b.cidr}: ${textoPercentual(b.percentual, 0)}%`}
        />
      ))}
    </span>
  )
}

export function LegendaFaixa() {
  const itens: [string, string][] = [
    ['baixa', 'até 50%'],
    ['normal', 'até 85%'],
    ['atencao', 'acima de 85%'],
    ['critico', 'cheia'],
    ['pequena', '/29 e /30'],
  ]
  return (
    <ul className="legenda-faixa" aria-label="Legenda das cores">
      {itens.map(([classe, rotulo]) => (
        <li key={classe}>
          <span className={`faixa-subredes__bloco faixa-subredes__bloco--${classe}`} aria-hidden="true" />
          {rotulo}
        </li>
      ))}
    </ul>
  )
}