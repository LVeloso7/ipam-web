import { useCallback, useEffect, useState } from 'react'
import type { EnderecoIp } from './api/tipos'

/*
 * Selo "Descoberto": aparece só no que é novidade para quem está olhando.
 * - Some quando a pessoa abre a ficha do IP.
 * - Some na visita seguinte à sub-rede: o marcador avança para o cadastro mais recente já visto.
 * Tudo fica no navegador: abrir uma ficha é leitura e não deve alterar nada no servidor
 * (um perfil de leitura nem poderia). A pendência "IPs descobertos para revisar" continua
 * listando todos os que ninguém revisou.
 * O marcador usa o criadoEm do servidor, então o relógio do computador não interfere.
 */

const CHAVE = 'ipam-novidades'
const EVENTO = 'ipam-novidades'
const MAXIMO_ABERTOS = 2000
const JANELA_SEM_MARCADOR = 24 * 60 * 60 * 1000

interface Estado {
    marcadores: Record<string, string>
    abertos: string[]
}

// O localStorage pode estar corrompido ou ter sido alterado à mão: valida tudo.
function ler(): Estado {
    try {
        const bruto: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '{}')
        const obj = (bruto && typeof bruto === 'object' ? bruto : {}) as Partial<Record<keyof Estado, unknown>>
        const marcadores: Record<string, string> = {}
        if (obj.marcadores && typeof obj.marcadores === 'object') {
            for (const [chave, valor] of Object.entries(obj.marcadores)) {
                if (typeof valor === 'string') marcadores[chave] = valor
            }
        }
        const abertos = Array.isArray(obj.abertos)
            ? obj.abertos.filter((x): x is string => typeof x === 'string')
            : []
        return { marcadores, abertos }
    } catch {
        return { marcadores: {}, abertos: [] }
    }
}

function gravar(estado: Estado) {
    try {
        localStorage.setItem(CHAVE, JSON.stringify(estado))
    } catch {
        // Sem armazenamento (modo privado restrito): vale só até recarregar a página.
    }
}

// Um IP que expira e é descoberto de novo é outro cadastro: a chave leva a data.
function chaveIp(ip: EnderecoIp): string {
    return `${ip.endereco}|${ip.criadoEm}`
}

export function marcarComoAberto(ip: EnderecoIp) {
    const estado = ler()
    const chave = chaveIp(ip)
    if (estado.abertos.includes(chave)) return
    estado.abertos = [...estado.abertos, chave].slice(-MAXIMO_ABERTOS)
    gravar(estado)
    window.dispatchEvent(new Event(EVENTO))
}

/*
 * subRedeId e ips: só a página da sub-rede passa, e ela avança o marcador daquela sub-rede.
 * Quem só exibe o selo (a busca) chama sem argumentos.
 */
export function useNovidades(subRedeId: number | null = null, ips: EnderecoIp[] | null = null) {
    // Marcadores como estavam ao abrir a página: o que chegar depois continua marcado até a próxima visita.
    const [anteriores] = useState(() => ler().marcadores)
    const [abertos, setAbertos] = useState(() => new Set(ler().abertos))

    // A ficha avisa por evento; o selo some na hora, sem recarregar a lista.
    useEffect(() => {
        const atualizar = () => setAbertos(new Set(ler().abertos))
        window.addEventListener(EVENTO, atualizar)
        return () => window.removeEventListener(EVENTO, atualizar)
    }, [])

    useEffect(() => {
        if (subRedeId === null || !ips || ips.length === 0) return
        const maisRecente = ips.reduce((maior, ip) => {
            const t = Date.parse(ip.criadoEm)
            return Number.isFinite(t) && t > maior ? t : maior
        }, 0)
        if (maisRecente === 0) return
        const estado = ler()
        const chave = String(subRedeId)
        const atual = Date.parse(estado.marcadores[chave] ?? '')
        if (Number.isFinite(atual) && atual >= maisRecente) return
        estado.marcadores[chave] = new Date(maisRecente).toISOString()
        gravar(estado)
    }, [subRedeId, ips])

    const ehNovo = useCallback((ip: EnderecoIp) => {
        if (ip.origem !== 'DESCOBERTO' || abertos.has(chaveIp(ip))) return false
        const criado = Date.parse(ip.criadoEm)
        const marcador = Date.parse(anteriores[String(ip.subRedeId)] ?? '')
        // Sem visita anterior: mostra os descobertos das últimas 24 horas.
        return Number.isFinite(marcador) ? criado > marcador : Date.now() - criado <= JANELA_SEM_MARCADOR
    }, [abertos, anteriores])

    return { ehNovo }
}