import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react'
import { api, definirAoExpirarSessao } from './api/cliente'
import { PaginaLogin } from './paginas/PaginaLogin'

interface ContextoSessao {
  usuario: string
  sair: () => Promise<void>
}

const Contexto = createContext<ContextoSessao | null>(null)

export function useSessao(): ContextoSessao {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useSessao precisa estar dentro de ProvedorSessao')
  return contexto
}

// undefined = verificando; null = sem sessão; texto = usuário logado
export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    definirAoExpirarSessao(() => setUsuario(null))
    api.sessao()
      .then((resposta) => setUsuario(resposta.usuario))
      .catch(() => setUsuario(null))
  }, [])

  const sair = useCallback(async () => {
    try {
      await api.sair()
    } finally {
      setUsuario(null)
    }
  }, [])

  if (usuario === undefined) return null
  if (usuario === null) return <PaginaLogin aoEntrar={setUsuario} />

  return <Contexto.Provider value={{ usuario, sair }}>{children}</Contexto.Provider>
}