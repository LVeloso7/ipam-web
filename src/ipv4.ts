// Converte "10.0.5.17" no número 167773457.
export function ipParaNumero(ip: string): number {
  return ip.split('.').reduce((acumulado, octeto) => acumulado * 256 + Number(octeto), 0)
}

// Converte 167773457 em "10.0.5.17".
export function numeroParaIp(numero: number): string {
  return [24, 16, 8, 0].map((deslocamento) => Math.floor(numero / 2 ** deslocamento) % 256).join('.')
}

export interface FaixaIpv4 {
  inicio: number
  fim: number
  prefixo: number
}

// Primeiro e último endereço de um CIDR IPv4; null para IPv6.
export function faixaIpv4(cidr: string): FaixaIpv4 | null {
  if (cidr.includes(':')) return null
  const [rede, mascara] = cidr.split('/')
  const prefixo = Number(mascara)
  const inicio = ipParaNumero(rede)
  return { inicio, fim: inicio + 2 ** (32 - prefixo) - 1, prefixo }
}