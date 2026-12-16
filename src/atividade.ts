import { useEffect, useState } from 'react'
import type { EnderecoIp } from './api/tipos'

const FORMATO_RELATIVO = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

// "há 35 minutos", "há 2 horas", "ontem". A data completa fica no title da célula.
export function tempoRelativo(iso: string, agora: number): string {
  const segundos = (new Date(iso).getTime() - agora) / 1000
  const absoluto = Math.abs(segundos)
  if (absoluto < 60) return 'agora há pouco'
  if (absoluto < 3600) return FORMATO_RELATIVO.format(Math.round(segundos / 60), 'minute')
  if (absoluto < 86400) return FORMATO_RELATIVO.format(Math.round(segundos / 3600), 'hour')
  return FORMATO_RELATIVO.format(Math.round(segundos / 86400), 'day')
}

// Relógio que avança sozinho, para o tempo relativo não ficar parado na tela.
// Fica num estado (e não em Date.now() direto no render), que o React exige puro.
export function useAgora(intervaloMs: number): number {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const relogio = setInterval(() => setAgora(Date.now()), intervaloMs)
    return () => clearInterval(relogio)
  }, [intervaloMs])
  return agora
}

/*
 * Espelha a regra do backend (TipoPendencia): a coleta procura IPv4 nas faixas
 * privadas. Fora delas, "nunca visto" só diria que o IP não foi procurado.
 */
export function ehEnderecoColetado(endereco: string): boolean {
  const partes = endereco.split('.').map(Number)
  if (partes.length !== 4 || partes.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return false
  }
  const [a, b] = partes
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}

export function subRedeColetada(cidr: string): boolean {
  return ehEnderecoColetado(cidr.split('/')[0])
}

// Gateway (o próprio FortiGate) e reservado não geram tráfego de origem.
export function ehMonitoravel(ip: EnderecoIp): boolean {
  return !ip.gateway && ip.status !== 'RESERVADO' && ehEnderecoColetado(ip.endereco)
}

// "00:11:22:33:44:55 +1": a lista completa vai no title.
export function listaCurta(itens: string[]): string {
  if (itens.length === 0) return '—'
  return itens.length === 1 ? itens[0] : `${itens[0]} +${itens.length - 1}`
}

export function esperar(ms: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, ms))
}
