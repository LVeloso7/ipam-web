import { createContext, useContext } from 'react'
import type { Perfil } from './api/tipos'

export interface ContextoSessao {
  usuario: string
  perfil: Perfil
  podeOperar: boolean
  podeAdministrar: boolean
  sair: () => Promise<void>
}

export const ROTULOS_PERFIL: Record<Perfil, string> = {
  LEITURA: 'Leitura',
  OPERACAO: 'Operação',
  ADMINISTRACAO: 'Administração',
}

export const Contexto = createContext<ContextoSessao | null>(null)

export function useSessao(): ContextoSessao {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useSessao precisa estar dentro de ProvedorSessao')
  return contexto
}