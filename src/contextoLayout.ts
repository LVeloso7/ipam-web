import { useEffect } from 'react'
import { useOutletContext } from 'react-router'

export interface ContextoLayout {
  definirDominioAtual: (id: number | null) => void
  recarregarDominios: () => void
}

// Páginas fora da rota /dominios/:id (como a da sub-rede) usam isto para
// destacar, nos atalhos, o domínio ao qual pertencem.
export function useDefinirDominioAtual(id: number | null | undefined) {
  const { definirDominioAtual } = useOutletContext<ContextoLayout>()
  useEffect(() => {
    definirDominioAtual(id ?? null)
    return () => definirDominioAtual(null)
  }, [id, definirDominioAtual])
}

export function useRecarregarDominios() {
  return useOutletContext<ContextoLayout>().recarregarDominios
}