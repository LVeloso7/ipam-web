import type { Ocupacao } from '../api/tipos'
import { nivelOcupacao, textoPercentual } from '../ocupacao'

function formatarQuantidade(valor: string): string {
  return BigInt(valor).toLocaleString('pt-BR')
}

interface Props {
  ocupacao: Ocupacao
  detalhada?: boolean
}

export function BarraOcupacao({ ocupacao, detalhada = false }: Props) {
  const { percentual } = ocupacao

  return (
    <div className={detalhada ? 'ocupacao ocupacao--detalhada' : 'ocupacao'}>
      <div
        className="ocupacao__trilho"
        role="meter"
        aria-label="Ocupação da sub-rede"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentual}
      >
        <div
          className={`ocupacao__preenchimento ocupacao__preenchimento--${nivelOcupacao(percentual)}`}
          style={{ width: `${Math.min(percentual, 100)}%` }}
        />
      </div>
      <span className="ocupacao__percentual">{textoPercentual(percentual)}%</span>
      {detalhada && (
        <span className="ocupacao__detalhe">
          {formatarQuantidade(ocupacao.ocupados)} de {formatarQuantidade(ocupacao.total)} endereços
        </span>
      )}
    </div>
  )
}

// Barra fina, sem número ao lado: para listas compactas (menu, painel).
export function MiniBarra({ percentual, rotulo }: { percentual: number; rotulo: string }) {
  return (
    <span className={`mini-barra mini-barra--${nivelOcupacao(percentual)}`} role="img" aria-label={rotulo} title={rotulo}>
      <span style={{ width: `${Math.min(percentual, 100)}%` }} />
    </span>
  )
}