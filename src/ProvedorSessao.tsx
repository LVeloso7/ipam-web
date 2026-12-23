import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { api, definirAoExpirarSessao, descartarTokenCsrf, definirAoNegarPerfil } from './api/cliente'
import type { Perfil, Usuario } from './api/tipos'
import { PaginaLogin } from './paginas/PaginaLogin'
import { Contexto, type ContextoSessao } from './sessao'

const NIVEL: Record<Perfil, number> = {
  LEITURA: 1,
  OPERACAO: 2,
  ADMINISTRACAO: 3,
}

// undefined = verificando; null = sem sessão; objeto = usuário logado
export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined)
  // Por que a sessão terminou, quando foi o servidor que recusou o acesso.
  const [motivoSaida, setMotivoSaida] = useState<string | null>(null)

  useEffect(() => {
    definirAoExpirarSessao((motivo) => {
      setMotivoSaida(motivo)
      setUsuario(null)
    })
    definirAoNegarPerfil(() => {
      api.sessao().then(setUsuario).catch(() => setUsuario(null))
    })
    api.sessao()
      .then(setUsuario)
      .catch(() => setUsuario(null))
  }, [])

  // Ao voltar para a aba do navegador, confere se o perfil mudou.
  const logado = Boolean(usuario)
  useEffect(() => {
    if (!logado) return
    const atualizar = () => {
      api.sessao().then(setUsuario).catch(() => {
        // Um 401 já leva à tela de login pelo aviso de sessão expirada.
      })
    }
    window.addEventListener('focus', atualizar)
    return () => window.removeEventListener('focus', atualizar)
  }, [logado])

  const entrar = useCallback((logado: Usuario) => {
    // A sessão mudou: um token antigo, se houver, não vale mais.
    descartarTokenCsrf()
    setMotivoSaida(null)
    setUsuario(logado)
  }, [])

  const sair = useCallback(async () => {
    try {
      await api.sair()
    } finally {
      descartarTokenCsrf()
      setMotivoSaida(null)
      setUsuario(null)
    }
  }, [])

  if (usuario === undefined) return null
  if (usuario === null) return <PaginaLogin aoEntrar={entrar} aviso={motivoSaida} />

  const valor: ContextoSessao = {
    usuario: usuario.usuario,
    perfil: usuario.perfil,
    podeOperar: NIVEL[usuario.perfil] >= NIVEL.OPERACAO,
    podeAdministrar: NIVEL[usuario.perfil] >= NIVEL.ADMINISTRACAO,
    sair,
  }

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}