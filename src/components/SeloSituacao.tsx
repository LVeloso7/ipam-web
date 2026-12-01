import type { SituacaoVlan } from '../api/tipos'

const ROTULOS: Record<SituacaoVlan, string> = {
  PADRAO: 'Padrão',
  DIVERGENTE: 'Divergente',
  LOCAL: 'Local',
}

export function SeloSituacao({ situacao }: { situacao: SituacaoVlan }) {
  return <span className={`selo selo--${situacao.toLowerCase()}`}>{ROTULOS[situacao]}</span>
}