// Regras de ocupação usadas em barras, cards e menus.
export type NivelOcupacao = 'normal' | 'atencao' | 'critico'

// Azul até 85%, âmbar acima de 85% (o mesmo corte das pendências), vermelho a partir de 95%.
export function nivelOcupacao(percentual: number): NivelOcupacao {
  if (percentual >= 95) return 'critico'
  if (percentual > 85) return 'atencao'
  return 'normal'
}

export function textoPercentual(percentual: number, casas = 1): string {
  return percentual.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}